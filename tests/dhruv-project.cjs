const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {createRequire}=require('node:module');const {pathToFileURL}=require('node:url');
const root=path.resolve(__dirname,'..'),dependencies=process.env.KUMAR_QA_DEPS||'/tmp/ks-deps';
const req=createRequire(path.join(dependencies,'package.json')),{chromium}=req('playwright-core');
const assets=process.env.KUMAR_QA_ASSETS||'/tmp';
(async()=>{
 const chromiumPath=process.env.KUMAR_QA_CHROMIUM||await(await import(pathToFileURL(req.resolve('@sparticuz/chromium')).href)).default.executablePath();
 const browser=await chromium.launch({executablePath:chromiumPath,headless:true,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  const context=await browser.newContext({acceptDownloads:true}),page=await context.newPage(),errors=[];
  page.on('pageerror',e=>{errors.push(e.message);console.error('PAGE ERROR',e.message);});
  page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.error('CONSOLE ERROR',m.text());}});
  await page.route('https://cdn.jsdelivr.net/npm/**',route=>{
   const name=new URL(route.request().url()).pathname.replace(/^\/npm\/([^@/]+)@[^/]+\//,'$1/');const file=path.join(dependencies,'node_modules',name);
   return fs.existsSync(file)?route.fulfill({path:file,contentType:name.endsWith('.wasm')?'application/wasm':'application/javascript',headers:{'access-control-allow-origin':'*'}}):route.continue();
  });
  await page.route('http://ks.local/**',route=>{
   const name=new URL(route.request().url()).pathname,file=path.join(root,name);if(!fs.existsSync(file))return route.fulfill({status:404,body:''});
   const type=name.endsWith('.html')?'text/html':'application/javascript';
   if(name.endsWith('.html'))return route.fulfill({body:fs.readFileSync(file,'utf8').replace('scene.add(new THREE.HemisphereLight','window.ksTest={scene,camera,renderer,controls,THREE,rig:()=>posed};\nscene.add(new THREE.HemisphereLight'),contentType:type});
   return route.fulfill({path:file,contentType:type});
  });
  await page.route('https://raw.githubusercontent.com/makehumancommunity/**',route=>{
   const file=path.join(assets,'ks-'+new URL(route.request().url()).pathname.split('/').pop());
   return fs.existsSync(file)?route.fulfill({path:file,headers:{'access-control-allow-origin':'*'}}):route.abort();
  });
  await page.route('**/contents/makehuman/data/targets/bodyshapes',route=>route.fulfill({body:'[]',contentType:'application/json',headers:{'access-control-allow-origin':'*'}}));
  const out=process.env.DHRUV_OUTPUT||'/tmp/dhruv';fs.mkdirSync(out,{recursive:true});
  await page.goto('http://ks.local/studio-v5.0.html');
  const wait=async text=>{console.log('wait',text,await page.locator('#myProjectsStatus').innerText());return page.waitForFunction(t=>document.getElementById('myProjectsStatus').textContent.startsWith(t),text,{timeout:60000});};
  await wait('Created');await page.reload();await wait('Recovered');
  await page.locator('#dhBuild').evaluate(el=>el.parentElement.open=true);
  page.once('dialog',d=>d.accept());await page.locator('#dhBuild').click();await wait('Auto-saved');
  const stats=()=>page.evaluate(()=>{const g=ksTest.scene.getObjectByName('Dhruv — Anantdhara'),meshes=g.getObjectsByProperty('isMesh',true);return {bones:g.getObjectsByProperty('isBone',true).length,meshes:meshes.length,vertices:meshes.reduce((n,m)=>n+m.geometry.attributes.position.count,0),clips:g.animations.map(c=>c.name),weights:meshes.every(m=>m.skeleton?.bones.length&&[...m.geometry.attributes.skinWeight.array].every(Number.isFinite))}});
  const initial=await stats();await page.reload();await wait('Recovered');assert.deepEqual(await stats(),initial);
  const folder=page.locator('#dhBuild');await folder.evaluate(el=>el.parentElement.open=true);
  for(const [look,name] of [['Base Body','base'],['Village Outfit','village']]){
   await page.locator('#dhLook').selectOption({label:look});await wait('Auto-saved');
   for(const [view,x,z] of [['front',0,1],['back',0,-1],['left',1,0],['right',-1,0],['three-quarter',.66,.75]]){
    await page.evaluate(([x,z])=>{const {camera,controls}=ksTest;controls.target.set(0,.88,0);camera.position.set(x*3.25,.92,z*3.25);controls.update()},[x,z]);
    await page.locator('canvas').first().screenshot({path:path.join(out,name+'-'+view+'.png')});
   }
   const dl=page.waitForEvent('download');await page.locator('#myProjectBackup').click();const download=await dl;await download.saveAs(path.join(out,name+'.kumar-project.json'));await wait('Backup downloaded');
  }
  const data=JSON.parse(fs.readFileSync(path.join(out,'village.kumar-project.json')));data.project.name+=' Recovery QA';
  await page.locator('#myProjectImport').setInputFiles({name:'recovery.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});await wait('Imported');assert.deepEqual(await stats(),initial);
  const original=data.project.snapshot.roots.find(r=>r.key==='importedPreview').data;
  const recovered=await page.evaluate(()=>KumarProjectBridge.capture().roots.find(r=>r.key==='importedPreview').data);
  assert.deepEqual(recovered.geometries,original.geometries);
  assert.deepEqual(recovered.animations,original.animations);
  assert.deepEqual(recovered.skeletons,original.skeletons);
  for(const name of initial.clips){await page.locator('#dhMotion').evaluate((el,n)=>{el.value=n;el.dispatchEvent(new Event('change'))},name);await page.waitForTimeout(350);await page.locator('#dhRest').evaluate(el=>el.click());}
  assert.deepEqual(errors,[]);console.log(JSON.stringify(initial));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1)});
