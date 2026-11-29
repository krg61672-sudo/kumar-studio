const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {createRequire}=require('node:module');
const {pathToFileURL}=require('node:url');
const root=path.resolve(__dirname,'..');
const dependencies=process.env.KUMAR_QA_DEPS||'/tmp/ks-deps';
const requireDependency=createRequire(path.join(dependencies,'package.json'));
const {chromium}=requireDependency('playwright-core');
const assets=process.env.KUMAR_QA_ASSETS||'/tmp';
(async()=>{
 const chromiumPath=process.env.KUMAR_QA_CHROMIUM||
  await (await import(pathToFileURL(requireDependency.resolve('@sparticuz/chromium')).href)).default.executablePath();
 const browser=await chromium.launch({executablePath:chromiumPath,headless:true,
  args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  const page=await browser.newPage({viewport:{width:1480,height:1000}}),errors=[];
  page.on('pageerror',error=>{errors.push(error.message);console.log('PAGE ERROR',error.message);});
  await page.route('https://cdn.jsdelivr.net/npm/**',route=>{
   const name=new URL(route.request().url()).pathname.replace(/^\/npm\/([^@/]+)@[^/]+\//,'$1/');
   const file=path.join(dependencies,'node_modules',name);
   return fs.existsSync(file)?route.fulfill({path:file,contentType:name.endsWith('.wasm')?'application/wasm':
    'application/javascript',headers:{'access-control-allow-origin':'*'}}):route.continue();
  });
  await page.route('http://ks.local/**',route=>{
   const name=new URL(route.request().url()).pathname,file=path.join(root,name);
   if(!fs.existsSync(file))return route.fulfill({status:404,body:''});
   const type=name.endsWith('.html')?'text/html':name.endsWith('.css')?'text/css':'application/javascript';
   if(name.endsWith('.html'))return route.fulfill({body:fs.readFileSync(file,'utf8').replace(
    'scene.add(new THREE.HemisphereLight','window.ksTest={scene,camera,renderer,controls,THREE,rig:()=>posed};\nscene.add(new THREE.HemisphereLight'),contentType:type});
   return route.fulfill({path:file,contentType:type});
  });
  await page.route('https://raw.githubusercontent.com/makehumancommunity/**',route=>{
   const file=path.join(assets,'ks-'+new URL(route.request().url()).pathname.split('/').pop());
   return fs.existsSync(file)?route.fulfill({path:file,headers:{'access-control-allow-origin':'*'}}):route.abort();
  });
  await page.route('**/contents/makehuman/data/targets/bodyshapes',route=>route.fulfill({body:'[]',
   contentType:'application/json',headers:{'access-control-allow-origin':'*'}}));
  await page.goto('http://ks.local/studio-v5.0.html');
  await page.locator('#ksVirtualLauncher').waitFor();
  await page.getByRole('button',{name:'Rigging',exact:true}).click();
  await page.locator('#load').evaluate(button=>button.click());
  await page.waitForFunction(()=>document.getElementById('status').textContent==='Human model ready');
  await page.locator('#buildRig').evaluate(button=>button.onclick());
  await page.waitForFunction(()=>!!window.ksTest?.rig()?.isSkinnedMesh);
  const rigInfo=await page.evaluate(()=>({bones:ksTest.rig().skeleton.bones.length,
   vertices:ksTest.rig().geometry.attributes.position.count,
   names:ksTest.rig().skeleton.bones.map(b=>b.name)}));
  assert.ok(rigInfo.bones>40,JSON.stringify(rigInfo));
  assert.ok(rigInfo.vertices>10000,JSON.stringify(rigInfo));

  // Exercise manual skeleton editing through the actual joint controls.
  const joint=await page.locator('#joint').evaluate(el=>{
   const rig=window.ksTest.rig();
   const option=[...el.options].find(o=>rig.skeleton.bones[Number(o.value)]&&!/root/i.test(rig.skeleton.bones[Number(o.value)].name));
   if(option){el.value=option.value;el.dispatchEvent(new Event('change',{bubbles:true}));}
   return option?Number(option.value):null;
  });
  assert.ok(joint,'rig joint selector has an editable joint');
  const bone=()=>page.evaluate(index=>ksTest.rig().skeleton.bones[index].quaternion.toArray(),joint);
  const neutral=await bone();
  await page.locator('#rx').evaluate(el=>{el.value='24';el.dispatchEvent(new Event('input',{bubbles:true}));});
  const posed=await bone();
  assert.notDeepEqual(posed,neutral,'manual rotation deforms selected rig joint');
  await page.locator('#resetJoint').evaluate(button=>button.click());
  assert.ok((await bone()).every((value,i)=>Math.abs(value-neutral[i])<1e-6),'joint reset restores bind pose');
  await page.locator('#moveX').evaluate(el=>{el.value='.35';el.dispatchEvent(new Event('input',{bubbles:true}));});
  assert.equal(await page.locator('#moveX').inputValue(),'0.35');
  await page.locator('#resetPose').evaluate(button=>button.click());

  // Load the public BVH fixture, scrub and play it on the real skinned mesh.
  await page.locator('#bvhFile').setInputFiles(path.join(assets,'ks-pirouette.bvh'));
  await page.waitForFunction(()=>document.getElementById('bvhStatus').textContent.startsWith('Recording loaded'),null,{timeout:12000});
  const bindPose=await page.evaluate(()=>ksTest.rig().skeleton.bones.flatMap(b=>b.quaternion.toArray()));
  await page.locator('#bvhTime').evaluate(el=>{el.value='360';el.dispatchEvent(new Event('input',{bubbles:true}));});
  const scrubPose=await page.evaluate(()=>ksTest.rig().skeleton.bones.flatMap(b=>b.quaternion.toArray()));
  assert.notDeepEqual(scrubPose,bindPose,'BVH timeline scrub changes the character pose');
  await page.locator('#bvhPlay').evaluate(button=>button.click());
  await page.waitForFunction(()=>Number(document.getElementById('bvhTime').value)>360,{timeout:5000});
  await page.locator('#bvhPause').evaluate(button=>button.click());
  const playingTime=Number(await page.locator('#bvhTime').inputValue());
  assert.ok(playingTime>360,'BVH playback advances the timeline');
  await page.locator('#bvhRestore').evaluate(button=>button.click());
  assert.equal(await page.locator('#bvhTime').inputValue(),'0');
  const restored=await page.evaluate(()=>ksTest.rig().skeleton.bones.flatMap(b=>b.quaternion.toArray()));
  assert.ok(restored.every((value,i)=>Math.abs(value-bindPose[i])<1e-5),'BVH restore returns to bind pose');
  const finite=await page.evaluate(()=>{
   const mesh=ksTest.rig(),v=new ksTest.THREE.Vector3();let invalid=0;
   mesh.updateMatrixWorld(true);mesh.skeleton.update();
   for(let i=0;i<mesh.geometry.attributes.position.count;i++)
    if(!mesh.getVertexPosition(i,v).toArray().every(Number.isFinite))invalid++;
   return {invalid,vertices:mesh.geometry.attributes.position.count};
  });
  assert.equal(finite.invalid,0,JSON.stringify(finite));

  const output=process.env.KUMAR_VISUAL_DIR||'/tmp/ks-natural';fs.mkdirSync(output,{recursive:true});
  for(const [label,id] of [['front','front'],['side','side'],['back','back'],['three-quarter','full']]){
   await page.locator('#'+id).evaluate(button=>button.click());
   await page.screenshot({path:path.join(output,label+'.png')});
  }
  if(errors.length)throw Error(errors.join('; '));
  console.log('Manual rig:',rigInfo.bones,'bones,',rigInfo.vertices,'vertices; joint rotate/reset passed.');
  console.log('Imported BVH scrub, playback, pause, restore and finite skinned geometry passed at',playingTime,'/ 1000 timeline units.');
  console.log('Actual character viewport screenshots saved for front, side, back and three-quarter views.');
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
