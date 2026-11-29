const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium, webkit } = require('playwright');

async function routeDependencies(page) {
  const deps = process.env.KUMAR_QA_DEPS;
  if (deps) await page.route('https://cdn.jsdelivr.net/npm/**', route => {
    const match = new URL(route.request().url()).pathname.match(/^\/npm\/(three|three-mesh-bvh|manifold-3d)@[^/]+\/(.+)$/);
    if (!match) return route.continue();
    return route.fulfill({
      path: path.join(deps, match[1], match[2]),
      headers: { 'access-control-allow-origin': '*', 'content-type': match[2].endsWith('.wasm') ? 'application/wasm' : 'text/javascript' }
    });
  });
}

function assertClosedSurface({ positions, indices }) {
  const vertexKey = index => positions.slice(index * 3, index * 3 + 3)
    .map(value => Math.round(value * 1e6)).join(',');
  const edges = new Map();
  for (let offset = 0; offset < indices.length; offset += 3) {
    const triangle = indices.slice(offset, offset + 3).map(vertexKey);
    assert.equal(new Set(triangle).size, 3, 'Distinct triangle corners after welding UV seams');
    for (let side = 0; side < 3; side++) {
      const a = triangle[side], b = triangle[(side + 1) % 3];
      const forward = a < b;
      const key = forward ? a + '|' + b : b + '|' + a;
      const edge = edges.get(key) ?? { count: 0, winding: 0 };
      edge.count++;
      edge.winding += forward ? 1 : -1;
      edges.set(key, edge);
    }
  }
  assert([...edges.values()].every(edge => edge.count === 2 && edge.winding === 0), 'Closed surface with consistently wound edges');
}

async function testResponsiveStrokes(browser, url) {
  for (const [width, height] of [[412, 915], [820, 1180], [915, 412]]) {
    const page = await browser.newPage({ viewport: { width, height }, hasTouch: true, isMobile: true });
    try {
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await routeDependencies(page);
      await page.goto(url, { waitUntil: 'domcontentloaded' });
      await page.waitForFunction(() => window.KumarShapeBridge && document.querySelector('#refEditOn'));
      const fixture = await page.evaluate(async () => {
        const bridge = window.KumarShapeBridge;
        bridge.add('sphere');
        document.querySelector('#refEditOn').click();
        document.querySelector('#refAutoDetail').click();
        document.querySelector('#refBrushMode').value = 'inflate';
        if (!document.querySelector('#ksInspector').classList.contains('collapsed')) {
          document.querySelector('#ksPanelToggle').click();
        }
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        const { canvas, brushAt } = bridge.edit;
        const bounds = canvas.getBoundingClientRect();
        for (let y = bounds.top + 10; y < bounds.bottom - 10; y += 3) {
          for (let x = bounds.left + 10; x < bounds.right - 20; x += 3) {
            if ([0, 4, 8, 12].every(d => document.elementFromPoint(x + d, y) === canvas && brushAt(x + d, y))) {
              return {
                hit: { x, y }, overflow: document.documentElement.scrollWidth - innerWidth,
                before: bridge.edit.active().geometry.index.count / 3
              };
            }
          }
        }
        throw Error('Could not find an unobstructed touch stroke on the sphere');
      });
      const session = await page.context().newCDPSession(page);
      const touch = (type, touchPoints) => session.send('Input.dispatchTouchEvent', { type, touchPoints });
      await touch('touchStart', [fixture.hit]);
      for (let dx = 2; dx <= 12; dx += 2) await touch('touchMove', [{ x: fixture.hit.x + dx, y: fixture.hit.y }]);
      await touch('touchEnd', []);
      const after = await page.evaluate(() => window.KumarShapeBridge.edit.active().geometry.index.count / 3);
      assert(after > fixture.before);
      assert(fixture.overflow <= 0);
      assert.deepEqual(errors, []);
      console.log(JSON.stringify({ width, height, before: fixture.before, after, overflow: fixture.overflow }));
    } finally {
      await page.close();
    }
  }
}

(async () => {
  const useWebKit = process.env.KUMAR_QA_BROWSER === 'webkit';
  const browser = useWebKit ? await webkit.launch() : await chromium.launch({
    executablePath: process.env.KUMAR_QA_CHROMIUM || undefined,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
  });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, ignoreHTTPSErrors: true });
    await routeDependencies(page);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('requestfailed', request => console.log(request.url(), request.failure().errorText));
    const url = process.env.KUMAR_QA_URL || 'http://127.0.0.1:8765/studio-v5.0.html';
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.KumarShapeBridge && document.querySelector('#refEditOn'), null, { timeout: 60000 });
    if (process.env.KUMAR_QA_LIVE_ONLY) {
      console.log('Live Studio initialized', await page.locator('#ksOpenSubdiv').count(), errors);
      return;
    }
    const panel = page.locator('#ksOpenSubdiv');
    await page.evaluate(async () => {
      const { DataTexture } = await import('https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js');
      const bridge = window.KumarShapeBridge;
      bridge.add('sphere');
      const sphere = bridge.edit.active();
      const texture = new DataTexture(new Uint8Array([
        245, 175, 65, 255, 43, 99, 160, 255,
        43, 99, 160, 255, 245, 175, 65, 255
      ]), 2, 2);
      texture.needsUpdate = true;
      sphere.material.map = texture;
      window.sourceGeometry = sphere.geometry;
    });
    await panel.locator('summary').click();
    await panel.locator('select').selectOption('2');
    const worker = page.waitForEvent('worker');
    const started = Date.now();
    await panel.getByRole('button', { name: 'Preview', exact: true }).click();
    assert.match((await worker).url(), /\/subdivision\/worker\.mjs$/);
    await panel.getByRole('status').filter({ hasText: /^Preview:/ }).waitFor();
    const previewMs = Date.now() - started;
    assert(await page.evaluate(() => {
      const { edit } = window.KumarShapeBridge;
      const { ghost } = edit.subdivisionPreview;
      const { position, uv } = ghost.geometry.attributes;
      const seen = new Map();
      let seam = false;
      for (let i = 0; i < position.count; i++) {
        const point = [position.getX(i), position.getY(i), position.getZ(i)].join(',');
        const u = uv.getX(i);
        if (seen.has(point) && Math.abs(seen.get(point) - u) > 0.5) seam = true;
        seen.set(point, u);
      }
      return edit.active().geometry === window.sourceGeometry &&
        ghost.material.map === edit.active().material.map && ghost.geometry.index &&
        uv.count === position.count && seam;
    }));
    if (process.env.KUMAR_QA_SCREENSHOT) await page.screenshot({ path: process.env.KUMAR_QA_SCREENSHOT });
    await panel.getByRole('button', { name: 'Cancel preview' }).click();
    assert(await page.evaluate(() => window.KumarShapeBridge.edit.active().visible));
    assert(await page.evaluate(async () => {
      const { edit } = window.KumarShapeBridge;
      const pending = edit.openSubdivide(2, true);
      edit.cancelSubdivisionPreview();
      try { await pending; } catch (error) { return error.name === 'AbortError' && !edit.subdivisionPreview && edit.active().visible; }
      return false;
    }));

    await panel.getByRole('button', { name: 'Preview', exact: true }).click();
    await panel.getByRole('status').filter({ hasText: /^Preview:/ }).waitFor();
    assert(await page.evaluate(() => {
      const bridge = window.KumarShapeBridge;
      bridge.remove();
      bridge.undo();
      return bridge.edit.active().visible && !bridge.edit.subdivisionPreview;
    }));
    await panel.getByRole('button', { name: 'Apply subdivision' }).click();
    await panel.getByRole('status').filter({ hasText: /^Applied:/ }).waitFor();
    assert(await page.evaluate(() => {
      const bridge = window.KumarShapeBridge;
      const count = () => bridge.edit.active().geometry.attributes.position.count;
      const after = count();
      bridge.undo();
      const before = count();
      bridge.redo();
      return after > before && count() === after;
    }));
    const pathStart = await page.evaluate(() => {
      const bridge = window.KumarShapeBridge;
      bridge.undo();
      document.querySelector('#refEditOn').click();
      document.querySelector('#refAutoDetail').click();
      document.querySelector('#refBrushMode').value = 'inflate';
      const { canvas, brushAt } = bridge.edit;
      const bounds = canvas.getBoundingClientRect();
      for (let y = bounds.top + 20; y < bounds.bottom - 20; y += 4) {
        for (let x = bounds.left + 20; x < bounds.right - 20; x += 4) {
          if ([0, 5, 10, 15].every(offset => document.elementFromPoint(x + offset, y) === canvas && brushAt(x + offset, y))) return { x, y };
        }
      }
      throw Error('Could not find an unobstructed sculpt stroke on the sphere');
    });
    const getGeometry = () => page.evaluate(() => {
      const geometry = window.KumarShapeBridge.edit.active().geometry;
      return { positions: Array.from(geometry.attributes.position.array), indices: Array.from(geometry.index.array) };
    });
    const beforeStroke = await getGeometry();
    const triangleCounts = {};
    for (const [name, mode, size, collapse] of [
      ['brush', 'brush', 20, false],
      ['constant', 'constant', 20, false],
      ['relative', 'relative', 3, false],
      ['collapse', 'constant', 100, true]
    ]) {
      await page.evaluate(({ mode, size }) => {
        document.querySelector('#refDetailMode').value = mode;
        document.querySelector('#refDetailSize').value = String(size);
      }, { mode, size });
      await page.mouse.move(pathStart.x, pathStart.y);
      await page.mouse.down();
      await page.mouse.move(pathStart.x + 15, pathStart.y, { steps: 6 });
      await page.mouse.up();
      const afterStroke = await getGeometry();
      assert(collapse ? afterStroke.indices.length < beforeStroke.indices.length : afterStroke.indices.length > beforeStroke.indices.length,
        name + ' pointer stroke should change the sphere density');
      assert(afterStroke.positions.every(Number.isFinite));
      assertClosedSurface(afterStroke);
      if (name === 'brush') await page.evaluate(async () => {
        const { edit } = window.KumarShapeBridge;
        await edit.openSubdivide(1, true);
        if (!edit.subdivisionPreview) throw Error('An unmasked sculpt should allow subdivision preview');
        edit.cancelSubdivisionPreview();
      });
      await page.evaluate(() => window.KumarShapeBridge.undo());
      assert.deepEqual(await getGeometry(), beforeStroke);
      await page.evaluate(() => window.KumarShapeBridge.redo());
      assert.deepEqual(await getGeometry(), afterStroke);
      triangleCounts[name] = afterStroke.indices.length / 3;
      await page.evaluate(() => window.KumarShapeBridge.undo());
    }
    assert(new Set(Object.values(triangleCounts)).size > 1);
    await page.evaluate(() => { document.querySelector('#refBrushMode').value = 'mask'; });
    await page.mouse.move(pathStart.x, pathStart.y);
    await page.mouse.down();
    await page.mouse.move(pathStart.x + 15, pathStart.y, { steps: 6 });
    await page.mouse.up();
    assert(await page.evaluate(async () => {
      const { edit } = window.KumarShapeBridge;
      const geometry = edit.active().geometry;
      if (!geometry.userData.sculptMask?.some(value => value > 0)) return false;
      try { await edit.openSubdivide(1, true); } catch (error) {
        return error.message.includes('Protected mesh') && edit.active().geometry === geometry;
      }
      return false;
    }));
    const polygonCounts = await page.evaluate(async () => {
      const bridge = window.KumarShapeBridge, edit = bridge.edit;
      const count = () => new Set(edit.active().geometry.userData.polygons).size;
      bridge.add('box');
      await edit.openSubdivide(1);
      const cube = count();
      const cubeGeometry = edit.active().geometry;
      const corner = Math.fround(0.175 * 5 / 9);
      const catmullClarkCorner = Array.from(cubeGeometry.attributes.position.array)
        .some(position => Math.abs(Math.abs(position) - corner) < 1e-6);
      await edit.openSubdivide(1);
      const secondLevel = count();
      const { BufferGeometry, Float32BufferAttribute } = await import('https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js');
      const pentagon = new BufferGeometry();
      pentagon.setAttribute('position', new Float32BufferAttribute([
        0, 1, 0, -1, 0, 0, -0.5, -1, 0, 0.5, -1, 0, 1, 0, 0
      ], 3));
      pentagon.setIndex([0, 1, 2, 0, 2, 3, 0, 3, 4]);
      pentagon.userData.polygons = [0, 0, 0];
      bridge.add('box');
      edit.active().geometry.dispose();
      edit.active().geometry = pentagon;
      await edit.openSubdivide(1);
      return { cube, secondLevel, pentagon: count(), catmullClarkCorner };
    });
    assert.deepEqual(polygonCounts, { cube: 24, secondLevel: 96, pentagon: 5, catmullClarkCorner: true });
    const dense = await page.evaluate(async () => {
      const bridge = window.KumarShapeBridge;
      bridge.add('sphere');
      const started = performance.now();
      await bridge.edit.openSubdivide(3, true);
      const triangles = bridge.edit.subdivisionPreview.ghost.geometry.index.count / 3;
      const ms = Math.round(performance.now() - started);
      bridge.edit.cancelSubdivisionPreview();
      return { triangles, ms };
    });
    assert.equal(dense.triangles, 69120);
    assert.deepEqual(errors, []);
    if (!useWebKit) await testResponsiveStrokes(browser, url);
    console.log(JSON.stringify({ engine: useWebKit ? 'WebKit' : 'Chromium', browser: browser.version(), previewMs, dense, polygonCounts, trianglesBefore: beforeStroke.indices.length / 3, triangleCounts, pageErrors: errors.length }));
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
