const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {createRequire}=require('node:module');
const {pathToFileURL}=require('node:url');
const root=path.resolve(__dirname,'..');
const dependencies=process.env.KUMAR_QA_DEPS||'/tmp/ks-deps';
const requireDependency=createRequire(path.join(dependencies,'package.json'));
const {chromium}=requireDependency('playwright-core');
const device=process.argv[2]||'desktop';
const sizes={phone:[412,915],tablet:[820,1180],landscape:[915,412],desktop:[1480,1000]};
(async()=>{
 const chromiumPath=process.env.KUMAR_QA_CHROMIUM||
  await (await import(pathToFileURL(requireDependency.resolve('@sparticuz/chromium')).href)).default.executablePath();
 const browser=await chromium.launch({executablePath:chromiumPath,headless:true,
  args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  const [width,height]=sizes[device];
  const touch=device!=='desktop';
  const page=await browser.newPage({viewport:{width,height},hasTouch:true,isMobile:touch});
  const errors=[];page.on('pageerror',e=>{errors.push(e.message);console.error('PAGE ERROR',e.message);});
  await page.route('https://cdn.jsdelivr.net/npm/**',route=>{
   const name=new URL(route.request().url()).pathname.replace(/^\/npm\/([^@/]+)@[^/]+\//,'$1/');
   const file=path.join(dependencies,'node_modules',name);
   return fs.existsSync(file)?route.fulfill({path:file,contentType:name.endsWith('.wasm')?'application/wasm':'application/javascript',headers:{'access-control-allow-origin':'*'}}):route.continue();
  });
  await page.route('http://ks.local/**',route=>{
   const name=new URL(route.request().url()).pathname,file=path.join(root,name);
   if(!fs.existsSync(file))return route.fulfill({status:404,body:''});
   const type=name.endsWith('.html')?'text/html':name.endsWith('.css')?'text/css':'application/javascript';
   if(name.endsWith('.html'))return route.fulfill({body:fs.readFileSync(file,'utf8').replace(
    'scene.add(new THREE.HemisphereLight','window.ksTest={scene,camera,renderer,controls,THREE};\nscene.add(new THREE.HemisphereLight'),contentType:type});
   return route.fulfill({path:file,contentType:type});
  });
  await page.route('**/contents/makehuman/data/targets/bodyshapes',route=>route.fulfill({body:'[]',contentType:'application/json',headers:{'access-control-allow-origin':'*'}}));
  await page.goto('http://ks.local/studio-v5.0.html');
  const id=s=>page.locator('#'+s), status=()=>id('ksComponentStatus').innerText();
  await id('ksModelingTools').waitFor({timeout:30000});
  const layout=await page.evaluate(()=>Object.fromEntries(['ksProTools','view','ksInspector'].map(id=>{
   const {left,right,top,bottom}=document.getElementById(id).getBoundingClientRect();return [id,{left,right,top,bottom}];
  })));
  assert.ok(layout.ksProTools.right<=layout.view.left+1&&layout.view.right<=layout.ksInspector.left+1,
   `touch workspace columns do not overlap: ${JSON.stringify(layout)}`);
  await page.locator('[data-mode="Modeling"]').click();
  await page.locator('[data-shape="sphere"]').click();
  const baseSphere=await page.evaluate(()=>{const m=KumarShapeBridge.edit.active();return (m.geometry.index?.count??m.geometry.attributes.position.count)/3;});
  assert.ok(baseSphere>=700,'the test sphere has a real dense triangle mesh');
  await id('ksModelingTools').getByRole('button',{name:/Subdivide triangles/}).click();
  await id('front').evaluate(el=>el.click());
  await page.waitForFunction(()=>KumarShapeBridge.edit.active()?.isMesh);
  const canvas=page.locator('#view canvas').first(), bounds=await canvas.boundingBox();assert.ok(bounds);
  const client=await page.context().newCDPSession(page);
  const touchEvent=async(type,points)=>client.send('Input.dispatchTouchEvent',{type,touchPoints:points.map(([x,y],i)=>({x,y,id:i+1}))});
  const project=xyz=>page.evaluate(xyz=>{
   const {camera,renderer,THREE}=ksTest,m=KumarShapeBridge.edit.active();m.updateMatrixWorld(true);
   const p=m.localToWorld(new THREE.Vector3(...xyz)).project(camera),r=renderer.domElement.getBoundingClientRect();
   return [r.left+(1+p.x)*r.width/2,r.top+(1-p.y)*r.height/2];
  },xyz);
  const tap=async([x,y])=>{await touchEvent('touchStart',[[x,y]]);await touchEvent('touchEnd',[]);await page.waitForTimeout(30);};
  const drag=async(start,end)=>{await touchEvent('touchStart',[start]);await touchEvent('touchMove',[end]);await touchEvent('touchEnd',[]);await page.waitForTimeout(50);};
  const look=async mode=>id('ksComponentMode').selectOption(mode);
  const geometry=()=>page.evaluate(()=>{
   const m=KumarShapeBridge.edit.active(),a=m.geometry.attributes.position;
   return {positions:Array.from(a.array),count:a.count,triangles:(m.geometry.index?.count??a.count)/3,
    object:m.position.toArray(),rotation:m.rotation.toArray(),scale:m.scale.toArray()};
  });
  const markerCount=()=>page.evaluate(()=>ksTest.scene.getObjectByName('KumarSelectionMarkers')?.children.length||0);
  const camera=()=>page.evaluate(()=>[...ksTest.camera.position.toArray(),...ksTest.controls.target.toArray()]);
  const checkNoVirtualControls=async()=>{
   const result=await page.evaluate(()=>({
    joysticks:document.querySelectorAll('[id*=joystick i], [class*=joystick i], [aria-label*=joystick i]').length,
    virtualMouse:document.querySelectorAll('[id*=virtualmouse i], [id*=virtual-mouse i], [class*=virtualmouse i], [class*=virtual-mouse i]').length,
    mountedJoystickApi:typeof window.KumarVirtualControls!=='undefined'||typeof window.KumarJoystick!=='undefined',
    cameraButton:!!document.getElementById('ksCameraLockButton')
   }));
   assert.equal(result.joysticks,0,JSON.stringify(result));assert.equal(result.virtualMouse,0,JSON.stringify(result));
   assert.equal(result.mountedJoystickApi,false,JSON.stringify(result));assert.equal(result.cameraButton,true,JSON.stringify(result));
  };
  await checkNoVirtualControls();

  let previousComponent;
  for(const [mode,label,point] of [
   ['vertex','Vertex',[.055,.09,.168]],['edge','Edge',[.075,.045,.168]],
   ['face','Triangle',[.02,.03,.168]],['polygon','Polygon',[.02,.03,.168]]
  ]){
   await look(mode);
   if(previousComponent)assert.ok((await markerCount())+(await page.locator('#view svg line').count())>0,`${mode} tool switch retains the existing ${previousComponent} selection`);
   await tap(await project(point));
   assert.match(await status(),new RegExp(label+' selected','i'),`${mode} pick`);
   const before=await camera(), p=await project(point);
   await drag(p,[p[0]+24,p[1]+6]);
   if(mode==='edge')assert.ok(await page.locator('#view svg line').count()>0,'edge overlay survives one-finger drag/release');
   else assert.ok(await markerCount()>0,`${mode} selection visualization survives one-finger drag/release`);
   assert.deepEqual(await camera(),before,`${mode} one-finger edit must not orbit`);
   if(mode==='edge'){
    const line=page.locator('#view svg line').first();
    assert.ok(await line.count(),'selected edge highlight is visible');
    assert.equal(await line.getAttribute('stroke-width'),'2','edge highlight remains thin and screen-space consistent');
   }
   previousComponent=label;
  }

  // Component Move, Rotate and Scale must keep the same selection attached to the new geometry.
  await look('edge');await tap(await project([.075,.045,.168]));
  for(const [transform,button] of [['translate','X +'],['rotate','Y +'],['scale','Z +']]){
   await id('ksGizmoMode').selectOption(transform);
   const before=await geometry();
   await id('ksComponentMoves').getByRole('button',{name:button,exact:true}).click();
   const after=await geometry();
   assert.notDeepEqual(after.positions,before.positions,`${transform} modifies selected mesh geometry`);
   assert.ok(await page.locator('#view svg line').count(),`${transform} keeps edge overlay visible`);
  }

  // Recheck component picking on a Cube after editing the subdivided Sphere.
  await page.locator('[data-shape="box"]').click();
  assert.equal((await geometry()).triangles,12,'the Cube test uses actual primitive geometry');
  for(const [mode,label,point] of [
   ['vertex','Vertex',[.055,.05,.15]],['edge','Edge',[.07,.02,.15]],
   ['face','Triangle',[0,.02,.15]],['polygon','Polygon',[0,.02,.15]]
  ]){
   await look(mode);await tap(await project(point));
   assert.match(await status(),new RegExp(label+' selected','i'),`Cube ${mode} pick`);
  }
  const cubeCamera=await camera(),cubePoint=await project([0,.02,.15]);
  await drag(cubePoint,[cubePoint[0]+18,cubePoint[1]+4]);
  assert.deepEqual(await camera(),cubeCamera,'Cube one-finger move does not orbit');
  assert.ok(await markerCount()>0,'Cube polygon selection remains visible after drag');

  // Two-finger drag rotates; changing the spread of a pinch changes camera distance.
  await page.locator('[data-shape="sphere"]').click();
  await look('object');const objectPoint=await project([.14,-.08,.08]);
  await id('refBlocks').selectOption('');
  await tap(objectPoint);assert.match(await status(),/Object selected/i);
  await look('polygon');await tap(await project([0,.02,.18]));assert.match(await status(),/Polygon selected/i);
  const objectSelection=await id('refBlocks').inputValue();
  const center=[bounds.x+bounds.width*.55,bounds.y+bounds.height*.48];
  const before=await camera();
  const cameraLock=id('ksCameraLockButton');
  await cameraLock.click();
  assert.equal(await cameraLock.getAttribute('aria-pressed'),'true','camera lock turns on');
  await touchEvent('touchStart',[[center[0]-45,center[1]],[center[0]+45,center[1]]]);
  await touchEvent('touchMove',[[center[0]-70,center[1]+17],[center[0]+70,center[1]+17]]);
  await touchEvent('touchEnd',[]);
  assert.deepEqual(await camera(),before,'camera lock blocks two-finger navigation');
  assert.match(await status(),/Polygon selected/i,'locked camera gesture keeps component selection');
  await cameraLock.click();
  assert.equal(await cameraLock.getAttribute('aria-pressed'),'false','camera unlock turns off');
  await touchEvent('touchStart',[[center[0]-45,center[1]],[center[0]+45,center[1]]]);
  await touchEvent('touchMove',[[center[0]-70,center[1]+17],[center[0]+70,center[1]+17]]);
  await touchEvent('touchEnd',[]);
  const after=await camera();
  assert.notDeepEqual(after,before,'two-finger drag rotates the viewport');
  assert.match(await status(),/Polygon selected/i,'camera motion keeps polygon selection');
  assert.equal(await id('refBlocks').inputValue(),objectSelection,'camera motion keeps object selection');
  const distanceFromTarget=state=>Math.hypot(state[0]-state[3],state[1]-state[4],state[2]-state[5]);
  assert.ok(Math.abs(distanceFromTarget(before)-distanceFromTarget(after))>1e-4,'pinch changes camera zoom');

  await page.locator('[data-mode="Animation"]').click();
  await page.waitForFunction(()=>document.body.dataset.ksMode==='Animation');
  await page.evaluate(()=>new Promise(requestAnimationFrame));
  assert.equal(await page.evaluate(()=>document.body.dataset.ksMode),'Animation','Animation workspace switch completes');
  const animationCamera=await camera();
  const animationBounds=await canvas.boundingBox();
  const animationCenter=[animationBounds.x+animationBounds.width/2,animationBounds.y+animationBounds.height/2];
  await touchEvent('touchStart',[[animationCenter[0]-45,animationCenter[1]],[animationCenter[0]+45,animationCenter[1]]]);
  await touchEvent('touchMove',[[animationCenter[0]-62,animationCenter[1]+15],[animationCenter[0]+62,animationCenter[1]+15]]);
  await touchEvent('touchEnd',[]);
  const animationAfter=await camera();
  assert.notDeepEqual(animationAfter,animationCamera,`two-finger camera navigation remains active after workspace change: ${JSON.stringify(await page.evaluate(()=>({mode:document.body.dataset.ksMode,sculpt:document.getElementById('refEditOn').checked,enabled:ksTest.controls.enabled,lock:document.getElementById('ksCameraLockButton').getAttribute('aria-pressed'),rect:document.querySelector('#view canvas').getBoundingClientRect().toJSON(),viewport:[innerWidth,innerHeight]})))}`);
  await page.locator('[data-mode="Modeling"]').click();
  await id('ksModelingTools').waitFor({state:'attached'});
  assert.ok(await markerCount()>0,'component selection is restored on returning to Modeling');

  // Sculpt through actual touch pointer strokes on the sphere; each brush must alter geometry.
  const shapes=await page.evaluate(()=>KumarShapeBridge.list());
  const sphereIndex=shapes.findLastIndex(shape=>shape.type==='SphereGeometry');
  assert.ok(sphereIndex>=0,'a real Sphere remains available for sculpting');
  await id('refBlocks').selectOption(String(sphereIndex));
  assert.equal(await page.evaluate(()=>KumarShapeBridge.edit.active()?.geometry.type),'SphereGeometry','the sculpt pass explicitly selects the Sphere after camera/object selection checks');
  await id('refBrushRadius').evaluate(el=>{el.value='55';el.dispatchEvent(new Event('input',{bubbles:true}));});
  await id('refBrushStrength').evaluate(el=>{el.value='70';el.dispatchEvent(new Event('input',{bubbles:true}));});
  const brushModes=['grab','smooth','clay','draw','crease','inflate','deflate','flatten','pinch'];
  for(const brush of brushModes){
   await id('refBrushMode').selectOption(brush);
   if(!(await id('refEditOn').isChecked()))await id('refEditOn').check();
   const start=await project([0,.02,.18]),beforeMesh=await geometry(),beforeCamera=await camera();
   await drag(start,[start[0]+13,start[1]+3]);
   const afterMesh=await geometry();
   assert.notDeepEqual(afterMesh.positions,beforeMesh.positions,`${brush} changes actual sphere geometry; mesh=${await page.evaluate(()=>KumarShapeBridge.edit.active()?.geometry.type)} status=${await id('refEditStatus').innerText()}`);
   assert.deepEqual(await camera(),beforeCamera,`${brush} stroke must not move camera`);
   if(await id('refEditOn').isChecked())await id('refEditOn').uncheck();
  }
  // Undo and redo the final sculpt stroke through the real Studio history bridge.
  const finalStroke=await geometry();
  await page.evaluate(()=>KumarShapeBridge.undo());const undone=await geometry();
  assert.notDeepEqual(undone.positions,finalStroke.positions,'Undo restores the previous mesh');
  await page.evaluate(()=>KumarShapeBridge.redo());assert.deepEqual((await geometry()).positions,finalStroke.positions,'Redo reapplies the stroke');
  const geometryFinite=await page.evaluate(()=>Array.from(KumarShapeBridge.edit.active().geometry.attributes.position.array).every(Number.isFinite));

  // Existing pre-production autosave must survive a real browser reload.
  await page.locator('#preproductionDepartment').evaluate(el=>{el.open=true;});
  await id('ppAddShot').waitFor({state:'attached'});
  await page.locator('#ppTitle').evaluate(el=>{el.value='Finger QA recovery';el.dispatchEvent(new Event('change',{bubbles:true}));});
  await page.locator('#ppScene').evaluate(el=>{el.value='Touch recovery scene';});
  await page.locator('#ppAction').evaluate(el=>{el.value='Saved and restored';});
  await id('ppAddShot').evaluate(el=>el.click());
  assert.match(await id('ppStatus').innerText(),/Saved locally/i,'project autosave reports completion');
  await page.reload();
  await id('ksModelingTools').waitFor({timeout:30000});
  assert.equal(await id('ppTitle').inputValue(),'Finger QA recovery','project title recovers after browser reload');
  assert.match(await id('ppShots').innerText(),/Touch recovery scene.*Saved and restored/s,'saved project shot recovers after browser reload');

  await checkNoVirtualControls();
  const result=await page.evaluate(()=>({canvasTouchAction:getComputedStyle(document.querySelector('#view canvas')).touchAction,
   virtualControlStyles:!!document.querySelector('link[href*="virtual-controls"],style#ksVirtualStyles'),touchHint:document.getElementById('ksTouchHint')?.textContent}));
  assert.equal(result.canvasTouchAction,'none');assert.equal(result.virtualControlStyles,false);assert.equal(geometryFinite,true);
  assert.equal(result.touchHint,'One finger: select / edit • Two fingers: orbit • Pinch: zoom');
  if(errors.length)throw Error(errors.join('; '));
  console.log(`${device}: Sphere/Cube selection retention, one-finger touch, Move/Rotate/Scale, locked/unlocked two-finger orbit/pinch, 9 sculpt brushes, Undo/Redo, project recovery and no virtual mouse/joystick passed.`);
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
