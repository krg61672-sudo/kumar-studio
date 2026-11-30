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
  const status=()=>page.locator('#myProjectsStatus').innerText();
  const waitForStoredRoots=keys=>page.waitForFunction(async expected=>{
   const db=await new Promise((resolve,reject)=>{const request=indexedDB.open('kumar-studio-projects-v1');request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);});
   const records=await new Promise((resolve,reject)=>{const request=db.transaction('projects','readonly').objectStore('projects').getAll();request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);});
   const saved=records.find(record=>record.name==='Dhruv — Anantdhara');return !!saved&&expected.every(key=>saved.snapshot.roots.some(root=>root.key===key));
  },keys,{timeout:30000});
  const waitForCameraSaved=()=>page.waitForFunction(async()=>{
   const db=await new Promise((resolve,reject)=>{const request=indexedDB.open('kumar-studio-projects-v1');request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);});
   const records=await new Promise((resolve,reject)=>{const request=db.transaction('projects','readonly').objectStore('projects').getAll();request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);});
   const saved=records.find(record=>record.name==='Dhruv — Anantdhara');return Math.abs(saved?.snapshot?.camera?.position?.[0]||0)>1;
  },null,{timeout:20000});
  await page.goto('http://ks.local/studio-v5.0.html');
  await page.waitForFunction(()=>document.getElementById('myProjectsCurrent')?.textContent.includes('Dhruv — Anantdhara'),null,{timeout:30000});
  assert.equal(await page.locator('#myProjectsCurrent').innerText(),'Dhruv — Anantdhara','first project is created');
  const firstCharacter=await page.evaluate(()=>({parts:KumarShapeBridge.list().length,names:KumarShapeBridge.list().map(x=>x.name)}));
  assert.ok(firstCharacter.parts>=40,'the first project contains a real editable Dhruv character blockout');
  assert.ok(firstCharacter.names.some(n=>/hair cap/i.test(n))&&firstCharacter.names.some(n=>/layered tunic/i.test(n))&&firstCharacter.names.some(n=>/hand finger 1/i.test(n)),'Dhruv has hair, clothing and individual fingers built in Studio');

  // Exercise the visible project actions and destructive confirmation.
  page.once('dialog',dialog=>dialog.accept('Custom Project'));await page.locator('#myProjectNew').click();
  await page.waitForFunction(()=>document.getElementById('myProjectsCurrent').textContent==='Custom Project');
  page.once('dialog',dialog=>dialog.accept());await page.locator('#myProjectSave').click();
  page.once('dialog',dialog=>dialog.accept('Save As Project'));await page.locator('#myProjectSaveAs').click();
  await page.waitForFunction(()=>document.getElementById('myProjectsCurrent').textContent==='Save As Project');
  const overwritePrompt=page.waitForEvent('dialog').then(async dialog=>{await dialog.accept('Custom Project');await(await page.waitForEvent('dialog')).accept();});await page.locator('#myProjectSaveAs').click();await overwritePrompt;
  await page.waitForFunction(()=>document.getElementById('myProjectsCurrent').textContent==='Custom Project');
  page.once('dialog',dialog=>dialog.accept('Renamed Project'));await page.locator('#myProjectRename').click();
  await page.waitForFunction(()=>document.getElementById('myProjectsCurrent').textContent==='Renamed Project');
  page.once('dialog',dialog=>dialog.accept('Duplicate Project'));await page.locator('#myProjectDuplicate').click();
  await page.waitForFunction(()=>document.getElementById('myProjectsCurrent').textContent==='Duplicate Project');
  page.once('dialog',dialog=>dialog.accept());await page.locator('#myProjectDelete').click();
  await page.waitForFunction(()=>![...document.querySelectorAll('.ks-project-row strong')].some(el=>el.textContent==='Duplicate Project'));
  const firstRow=page.locator('.ks-project-row').filter({hasText:'Dhruv — Anantdhara'});await firstRow.getByRole('button',{name:'Open'}).click();
  await page.waitForFunction(()=>document.getElementById('myProjectsCurrent').textContent==='Dhruv — Anantdhara');

  // Actual editable mesh, material and transform data are stored and reopened.
  await page.evaluate(()=>{KumarShapeBridge.add('box');const m=KumarShapeBridge.edit.active();m.position.set(.18,.83,-.12);m.material.color.setHex(0x44aa77);document.dispatchEvent(new Event('ks-modeling-geometry'));});
  const sculptBaseline=await page.evaluate(()=>Array.from(KumarShapeBridge.edit.active().geometry.attributes.position.array));
  await page.locator('#refEditOn').check();await page.locator('#refBrushRadius').evaluate(el=>{el.value='100';el.dispatchEvent(new Event('input',{bubbles:true}));});
  const stroke=await page.evaluate(()=>{const m=KumarShapeBridge.edit.active(),v=new ksTest.THREE.Vector3(0,.02,.175).applyMatrix4(m.matrixWorld).project(ksTest.camera),r=ksTest.renderer.domElement.getBoundingClientRect();return{x:r.left+(v.x+1)*r.width/2,y:r.top+(1-v.y)*r.height/2};});
  await page.mouse.move(stroke.x,stroke.y);await page.mouse.down();await page.mouse.move(stroke.x+32,stroke.y-16,{steps:6});await page.mouse.up();await page.locator('#refEditOn').uncheck();
  const sculptChanged=await page.evaluate(base=>{const now=KumarShapeBridge.edit.active().geometry.attributes.position.array;return now.some((v,i)=>Math.abs(v-base[i])>1e-5);},sculptBaseline);assert.ok(sculptChanged,'actual sculpt brush stroke changed mesh vertices');
  await page.evaluate(()=>{const m=KumarShapeBridge.edit.active(),canvas=document.createElement('canvas');canvas.width=2;canvas.height=2;const ctx=canvas.getContext('2d');ctx.fillStyle='#d04488';ctx.fillRect(0,0,2,2);m.material.map=new ksTest.THREE.CanvasTexture(canvas);m.material.needsUpdate=true;document.dispatchEvent(new Event('ks-modeling-geometry'));});
  await page.waitForFunction(()=>document.getElementById('myProjectsStatus').textContent.startsWith('Auto-saved'),null,{timeout:10000});
  await page.waitForTimeout(1000);
  await page.evaluate(()=>{ksTest.camera.position.set(2,1.3,3.5);ksTest.controls.target.set(.2,.8,0);ksTest.controls.update();document.dispatchEvent(new Event('ks-project-mutated'));});await waitForCameraSaved();page.once('dialog',dialog=>dialog.accept());await page.locator('#myProjectSave').click();await page.waitForFunction(()=>document.getElementById('myProjectsStatus').textContent.startsWith('Saved'),null,{timeout:15000});

  const initialMesh=await page.evaluate(()=>{const m=KumarShapeBridge.edit.active();return{vertices:m.geometry.attributes.position.count,material:m.material.color.getHex(),position:m.position.toArray(),sculpt:Array.from(m.geometry.attributes.position.array),texture:!!m.material.map,textureWidth:m.material.map?.image?.width||0,parts:KumarShapeBridge.list().length,camera:ksTest.camera.position.toArray(),target:ksTest.controls.target.toArray()};});
  assert.ok(initialMesh.vertices>=8,'actual mesh geometry was present before saving');
  await page.reload();
  await page.waitForFunction(()=>document.getElementById('myProjectsStatus').textContent.startsWith('Recovered'),null,{timeout:30000});
  let restored=await page.evaluate(()=>{const m=KumarShapeBridge.edit.active();return{vertices:m.geometry.attributes.position.count,material:m.material.color.getHex(),position:m.position.toArray(),sculpt:Array.from(m.geometry.attributes.position.array),texture:!!m.material.map,textureWidth:m.material.map?.image?.width||0,parts:KumarShapeBridge.list().length,camera:ksTest.camera.position.toArray(),target:ksTest.controls.target.toArray()};});
  assert.deepEqual(restored,initialMesh,'sculpted mesh, material, texture, complete Dhruv hierarchy and camera settings survived a page close/reopen');
  await page.evaluate(()=>{const m=KumarShapeBridge.edit.active();m.position.x=.31;m.material.color.setHex(0x66bb22);document.dispatchEvent(new Event('ks-modeling-geometry'));});
  page.once('dialog',dialog=>dialog.accept());await page.locator('#myProjectSave').click();
  await page.waitForFunction(()=>document.getElementById('myProjectsStatus').textContent.startsWith('Saved'),null,{timeout:15000});
  await page.reload();await page.waitForFunction(()=>document.getElementById('myProjectsStatus').textContent.startsWith('Recovered'),null,{timeout:30000});
  const savedAgain=await page.evaluate(()=>{const m=KumarShapeBridge.edit.active();return{x:m.position.x,color:m.material.color.getHex(),parts:KumarShapeBridge.list().length};});
  assert.deepEqual(savedAgain,{x:.31,color:0x66bb22,parts:initialMesh.parts},'manual Save persists a second edit and restores it after reload');

  // Load official mesh and its real rig, pose it, and persist both skinned geometry and bones.
  await page.locator('#load').evaluate(el=>el.click());
  await page.waitForFunction(()=>document.getElementById('status').textContent==='Human model ready',null,{timeout:30000});
  await waitForStoredRoots(['character']);
  await page.locator('#buildRig').evaluate(el=>el.click());
  await page.waitForFunction(()=>!!window.ksTest.rig()?.isSkinnedMesh,null,{timeout:30000});
  const joint=await page.locator('#joint').evaluate(el=>{const rig=ksTest.rig();const option=[...el.options].find(o=>rig.skeleton.bones[Number(o.value)]&&!/root/i.test(rig.skeleton.bones[Number(o.value)].name));el.value=option.value;el.dispatchEvent(new Event('change',{bubbles:true}));return Number(option.value);});
  await page.locator('#rx').evaluate(el=>{el.value='27';el.dispatchEvent(new Event('input',{bubbles:true}));});
  await waitForStoredRoots(['character','riggedCharacter']);
  await page.waitForFunction(()=>document.getElementById('myProjectsStatus').textContent.startsWith('Auto-saved'),null,{timeout:30000});
  await page.waitForFunction(()=>{const m=KumarShapeBridge.edit.active();return !!m?.material?.map?.image?.width},null,{timeout:10000});
  const rigState=await page.evaluate(index=>({bones:ksTest.rig().skeleton.bones.length,vertices:ksTest.rig().geometry.attributes.position.count,rotation:ksTest.rig().skeleton.bones[index].quaternion.toArray()}),joint);
  assert.ok(rigState.bones>40&&rigState.vertices>10000,'real skinned character mesh and bones loaded');
  await page.waitForTimeout(1600);
  await page.reload();
  await page.waitForFunction(()=>document.getElementById('myProjectsStatus').textContent.startsWith('Recovered'),null,{timeout:30000});
  const rigRestored=await page.evaluate(index=>({bones:ksTest.rig()?.skeleton?.bones?.length,vertices:ksTest.rig()?.geometry?.attributes?.position?.count,rotation:ksTest.rig()?.skeleton?.bones?.[index]?.quaternion.toArray()}),joint);
  assert.equal(rigRestored.bones,rigState.bones,'skeleton restored');assert.equal(rigRestored.vertices,rigState.vertices,'skinned geometry restored');
  assert.ok(rigRestored.rotation.every((v,i)=>Math.abs(v-rigState.rotation[i])<1e-6),'posed bone rotation restored');

  // BVH animation source, sequence metadata, project backup and import recovery.
  await page.locator('#bvhFile').setInputFiles(path.join(assets,'ks-pirouette.bvh'));
  await page.waitForFunction(()=>document.getElementById('bvhStatus').textContent.startsWith('Recording loaded'),null,{timeout:15000});
  await page.locator('#seqSavePose').evaluate(el=>el.click());
  await page.locator('#seqAdd').evaluate(el=>el.click());
  await page.waitForFunction(()=>document.getElementById('myProjectsStatus').textContent.startsWith('Auto-saved'),null,{timeout:30000});
  const downloadPromise=page.waitForEvent('download');await page.locator('#myProjectBackup').click();const download=await downloadPromise;
  await page.waitForFunction(()=>document.getElementById('myProjectsStatus').textContent.startsWith('Backup downloaded'),null,{timeout:30000});
  const backupPath=await download.path(),backup=JSON.parse(fs.readFileSync(backupPath,'utf8'));
  assert.equal(backup.format,'kumar-studio-project');assert.ok(backup.project.snapshot.roots.length>=3,'backup contains scene object data');
  backup.project.name='Dhruv — Anantdhara Recovery';
  await page.locator('#myProjectImport').setInputFiles({name:'studio-recovery.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(backup))});
  await page.waitForFunction(()=>document.getElementById('myProjectsCurrent').textContent.includes('Recovery'),null,{timeout:30000});
  await page.waitForFunction(()=>document.getElementById('bvhStatus').textContent.startsWith('Recording loaded'),null,{timeout:30000});
  const recovery=await page.evaluate(()=>({name:document.getElementById('myProjectsCurrent').textContent,bones:ksTest.rig()?.skeleton?.bones?.length,seqRows:document.getElementById('seqRows').children.length,hasBVH:document.getElementById('bvhStatus').textContent.startsWith('Recording loaded')}));
  assert.equal(recovery.name,'Dhruv — Anantdhara Recovery');assert.equal(recovery.bones,rigState.bones);assert.ok(recovery.seqRows>0&&recovery.hasBVH,'import restores sequence and real BVH animation source');
  assert.deepEqual(errors,[],'no uncaught app errors or Three.js console errors');
  console.log(JSON.stringify({result:'PASS',workflow:'Create Dhruv → Edit → Auto-save → Close → Reopen → Verify → Modify → Save Again → Reopen → Backup → Import → Restore',mesh:{vertexCount:initialMesh.vertices,material:initialMesh.material,position:initialMesh.position,sculptedComponents:initialMesh.sculpt.filter((v,i)=>Math.abs(v-sculptBaseline[i])>1e-5).length,textureWidth:initialMesh.textureWidth,partMeshes:initialMesh.parts},rig:rigState,recovery},null,2));
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exit(1);});
