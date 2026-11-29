/* Kumar Studio professional modeling shell: non-destructive UI layout.
   Existing rig, sculpt, import/export, blocking and reference handlers remain intact. */
(()=>{'use strict';
function showViewportFailure(event){
 const message=String(event?.message||'').toLowerCase();
 if(!/webgl|error creating .*context/.test(message))return;
 const view=document.getElementById('view');
 if(!view||document.getElementById('ksWebglError'))return;
 const notice=document.createElement('div');
 notice.id='ksWebglError';notice.setAttribute('role','alert');notice.setAttribute('aria-live','assertive');
 notice.textContent='3D viewport unavailable: this browser could not start WebGL. Try a browser or device with WebGL enabled.';
 notice.style.cssText='position:absolute;z-index:20;left:50%;top:50%;transform:translate(-50%,-50%);max-width:min(520px,calc(100% - 32px));padding:16px 20px;border:1px solid #80634c;border-radius:10px;background:#251f20;color:#ffe0be;text-align:center;font:14px/1.5 system-ui,sans-serif;box-shadow:0 8px 30px #0008;pointer-events:none';
 view.append(notice);
 const status=document.getElementById('status');
 if(status){status.textContent='WebGL unavailable — the 3D viewport could not initialize in this browser.';status.setAttribute('role','alert');}
}
window.addEventListener('error',showViewportFailure);
window.addEventListener('unhandledrejection',event=>showViewportFailure({message:event.reason?.message||event.reason}));
if(document.getElementById('ksProShell'))return;
const main=document.querySelector('body>main'),aside=main?.querySelector(':scope>aside'),view=document.getElementById('view');
if(!main||!aside||!view)return;
document.body.classList.add('ks-pro');
const header=document.querySelector('body>header');
header.innerHTML='<span class="ks-logo">♛</span><span class="ks-brand">Kumar Studio<small>V6.0</small></span><nav id="ksProTabs" aria-label="Workspaces"></nav><div class="ks-header-actions"><button id="ksUndo" title="Undo last vertex edit">↶</button><button id="ksExportQuick" title="Export project">▣</button><button id="ksPanelToggle" title="Toggle properties">☷</button></div>';
header.id='ksProShell';
const tabs=document.getElementById('ksProTabs');
const modes=[['Project','Files & Export'],['Character','Character'],['Modeling','Character'],['Sculpt','Character'],['Rigging','Rig & Pose'],['Animation','Rig & Pose'],['Scene','Scene & Camera'],['Files','Files & Export']];
let mode='Modeling';
const left=document.createElement('nav');left.id='ksProTools';left.setAttribute('aria-label','Modeling tools');
const inspector=document.createElement('section');inspector.id='ksInspector';
const insHeader=document.createElement('div');insHeader.className='ks-panel-head';insHeader.innerHTML='<strong id="ksInspectorTitle">MODELING PROPERTIES</strong><button id="ksCollapseProps" title="Collapse properties">◀</button>';
inspector.append(insHeader,aside);
main.insertBefore(left,view);main.append(inspector);
const footer=document.createElement('section');footer.id='ksProTimeline';footer.innerHTML='<div class="ks-timeline-title"><span>◆ ANIMATION TIMELINE</span><button id="ksTimelineToggle" title="Show or hide timeline">⌄</button></div><div id="ksTimelineBody"></div>';document.body.append(footer);
const block=document.getElementById('blockingStudio');if(block){block.open=true;document.getElementById('ksTimelineBody').append(block);}
const nav=document.getElementById('ksWorkflowNav');if(nav)nav.hidden=true;
const ref=document.getElementById('referenceModeling');if(ref){ref.open=true;aside.prepend(ref);}
const libraryPanel=document.getElementById('characterWorkspace');if(libraryPanel)libraryPanel.open=false;
const button=(label,title,action)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.title=title;b.setAttribute('aria-label',title);b.onclick=action;return b;};
function showTransform(mode, fallback){
 const selection=document.getElementById('ksComponentMode');
 const gizmo=document.getElementById('ksGizmoMode');
 if(document.body.dataset.ksMode!=='Modeling'||!selection||!gizmo){
  document.getElementById(fallback)?.scrollIntoView({block:'center'});
  return;
 }
 if(['off','knife','retopo'].includes(selection.value)){
  selection.value='object';
  selection.dispatchEvent(new Event('change'));
 }
 gizmo.value=mode;
 gizmo.dispatchEvent(new Event('change'));
}
const tools=[
 ['↖','Select',()=>document.getElementById('refBlocks')?.focus()],
 ['✥','Move',()=>showTransform('translate','ref_px')],
 ['⟳','Rotate',()=>showTransform('rotate','ref_ry')],
 ['⤢','Scale',()=>showTransform('scale','ref_sx')],
 ['⬡','Add mesh',()=>document.querySelector('[data-shape="box"]')?.click()],
 ['◌','Sculpt / vertex edit',()=>{
  const control=document.getElementById('refEditOn');
  if(control){control.checked=!control.checked;control.dispatchEvent(new Event('change'));}
 }],
 ['◈','Add sphere',()=>document.querySelector('[data-shape="sphere"]')?.click()],
 ['◫','Add cylinder',()=>document.querySelector('[data-shape="cylinder"]')?.click()],
 ['◐','Smooth selected mesh',()=>document.getElementById('refSmooth')?.click()],
 ['⇄','Mirror selected mesh',()=>{
  const mirror=document.getElementById('ksMirrorWeld');
  if(document.body.dataset.ksMode==='Modeling'&&mirror){
   mirror.closest('details').open=true;
   mirror.scrollIntoView({block:'center'});
   return;
  }
  const option=document.getElementById('refMirror');
  if(option)option.checked=!option.checked;
 }]
];
const toolLabels=['Select','Move','Rotate','Scale','Mesh','Edit','Sphere','Cylinder','Smooth','Mirror'];
// Group tools by purpose without changing their existing actions.
const toolGroups=[['TRANSFORM',0,4],['CREATE',4,5],['EDIT',5,6],['SHAPES',6,8],['FINISH',8,10]];
const groupByIndex=new Map(toolGroups.map(([label,start])=>[start,label]));
tools.forEach(([glyph,title,action],i)=>{if(groupByIndex.has(i)){const label=document.createElement('div');label.className='ks-tool-section';label.textContent=groupByIndex.get(i);left.append(label);}const b=button(glyph,title,()=>{left.querySelectorAll('button').forEach(x=>x.classList.remove('selected'));b.classList.add('selected');action();});b.innerHTML='<span class="ks-tool-glyph">'+glyph+'</span><span class="ks-tool-label">'+toolLabels[i]+'</span>';if(i===0)b.classList.add('selected');left.append(b);});
// Search across the existing properties without hiding or deleting any tools.
const search=document.createElement('input');search.id='ksToolSearch';search.type='search';search.placeholder='Find a tool…';search.setAttribute('aria-label','Search properties and tools');
const searchHelp=document.createElement('div');searchHelp.id='ksSearchHelp';searchHelp.textContent='Search tools by name';
inspector.insertBefore(search,aside);inspector.insertBefore(searchHelp,aside);
const detailSearchState=new WeakMap();
search.addEventListener('input',()=>{
 const q=search.value.trim().toLowerCase();let matches=0;
 for(const detail of aside.querySelectorAll('details')){
  if(!detailSearchState.has(detail))detailSearchState.set(detail,detail.open);
  const match=!q||detail.textContent.toLowerCase().includes(q);
  detail.hidden=!match;
  if(q&&match){detail.open=true;matches++;}
  else if(!q){detail.open=detailSearchState.get(detail);}
 }
 for(const el of left.querySelectorAll('button')){
  el.hidden=!!q&&!el.textContent.toLowerCase().includes(q)&&!el.title.toLowerCase().includes(q);
  if(q&&!el.hidden)matches++;
 }
 searchHelp.textContent=q?(matches+' matching tool groups'):'Search tools by name';
});
// Beginner / Pro only changes presentation; all underlying tools stay intact.
const layoutSwitch=button('Pro','Switch between beginner and professional tool layouts',()=>{
 const pro=document.body.dataset.ksLayout!=='pro';
 document.body.dataset.ksLayout=pro?'pro':'beginner';
 layoutSwitch.textContent=pro?'Pro':'Beginner';
 layoutSwitch.setAttribute('aria-pressed',String(pro));
 try{localStorage.setItem('ks-ui-layout',pro?'pro':'beginner');}catch{}
});
layoutSwitch.id='ksLayoutSwitch';
const headerActions=document.querySelector('.ks-header-actions');
headerActions?.prepend(layoutSwitch);
let initialLayout='beginner';
try{initialLayout=localStorage.getItem('ks-ui-layout')||'beginner';}catch{}
document.body.dataset.ksLayout=initialLayout==='pro'?'pro':'beginner';
layoutSwitch.textContent=document.body.dataset.ksLayout==='pro'?'Pro':'Beginner';
layoutSwitch.setAttribute('aria-pressed',String(document.body.dataset.ksLayout==='pro'));
const viewBar=document.createElement('div');viewBar.id='ksViewBar';viewBar.innerHTML='<div class="ks-view-modes"><button data-view="front">Front</button><button data-view="side">Side</button><button data-view="back">Back</button><button data-view="full">Full</button></div><span>◫ 3D VIEWPORT</span>';view.append(viewBar);
viewBar.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>document.getElementById(b.dataset.view)?.click());
function choose(name){
 mode=name;document.body.dataset.ksMode=name;if(search.value){search.value='';search.dispatchEvent(new Event('input'));}tabs.querySelectorAll('button').forEach(b=>b.classList.toggle('active',b.dataset.mode===name));
 const target=modes.find(x=>x[0]===name)?.[1];
 const navBtn=[...(nav?.querySelectorAll('button')||[])].find(b=>b.textContent.trim()===target);
 navBtn?.click();
 const char=name==='Character'||name==='Modeling'||name==='Sculpt';
 if(ref){ref.hidden=!char;if(name==='Modeling'){ref.open=true;aside.prepend(ref);}setTimeout(()=>{ref.hidden=!char;if(name==='Modeling')aside.prepend(ref);},0);}
 if(libraryPanel){libraryPanel.hidden=name!=='Character';libraryPanel.open=false;}
 if(name==='Modeling'&&!ref){document.getElementById('ksInspectorTitle').textContent='MODELING TOOLS UNAVAILABLE';}
 const modelingOnly=name==='Modeling';
 left.hidden=!modelingOnly&&!['Sculpt','Character'].includes(name);
 document.getElementById('ksInspectorTitle').textContent=name.toUpperCase()+' PROPERTIES';
 const blockPanel=document.getElementById('blockingStudio');
 if(blockPanel)blockPanel.hidden=!['Rigging','Animation'].includes(name);
 const body=document.getElementById('ksTimelineBody');body.classList.toggle('compact',name!=='Animation');
 window.KumarWorkspaceVisibility?.(name);
 window.dispatchEvent(new Event('resize'));
}
modes.forEach(([name])=>{const b=button(name,name,()=>choose(name));b.dataset.mode=name;tabs.append(b);});
document.getElementById('ksCollapseProps').onclick=()=>{inspector.classList.toggle('collapsed');window.dispatchEvent(new Event('resize'));};
document.getElementById('ksPanelToggle').onclick=()=>document.getElementById('ksCollapseProps').click();
document.getElementById('ksTimelineToggle').onclick=()=>{footer.classList.toggle('collapsed');window.dispatchEvent(new Event('resize'));};
document.getElementById('ksUndo').onclick=()=>document.getElementById('refUndoVertex')?.click();
document.getElementById('ksExportQuick').onclick=()=>document.getElementById('refExport')?.click();
const css=document.createElement('style');css.id='ksProCss';css.textContent=`
html,body{height:100%;overflow:hidden}body.ks-pro{background:#11141a;color:#d9dee6;font:13px system-ui,-apple-system,Arial,sans-serif;display:flex;flex-direction:column}
body.ks-pro>header{flex:0 0 60px;height:60px;background:#171a20;border-bottom:1px solid #383c46;display:flex;align-items:center;gap:16px;padding:0 14px;color:#f2f2f2;font-size:13px}
.ks-logo{font-size:32px;color:#e9a63e;font-weight:900}.ks-brand{display:flex;flex-direction:column;min-width:145px;letter-spacing:.05em}.ks-brand small{color:#e9a63e;font-size:11px}
#ksProTabs{display:flex;align-items:stretch;gap:3px;flex:1;overflow-x:auto;scrollbar-width:none;height:100%}
#ksProTabs button{flex:0 0 auto;width:auto!important;min-width:82px;margin:7px 0!important;padding:0 12px!important;background:transparent;border:1px solid transparent;border-radius:8px;color:#c2c8d3;font-size:13px;min-height:44px}
#ksProTabs button.active{background:#49351e;border-color:#c38a37;color:#ffe0a3}
.ks-header-actions{display:flex;gap:5px}.ks-header-actions button{width:40px!important;min-width:40px!important;height:40px!important;padding:0!important;margin:0!important;border-radius:9px;background:#222832}
body.ks-pro>main{height:auto!important;flex:1;min-height:0;display:flex;background:#11151d;overflow:hidden}
#ksProTools{width:79px;flex:0 0 79px;background:#1a1d23;border-right:1px solid #3c414b;display:flex;flex-direction:column;align-items:stretch;gap:3px;padding:8px 6px;overflow-y:auto}
#ksProTools[hidden]{display:none!important}
#ksProTools button{width:100%!important;min-height:55px!important;margin:0!important;padding:4px!important;background:transparent;border:1px solid transparent;border-radius:9px;color:#cbd0d9;display:flex;flex-direction:column;justify-content:center;align-items:center;gap:2px}
#ksProTools button.selected{background:#4c351b;border-color:#d99c3e;color:#fff1d1}
.ks-tool-glyph{font-size:22px;line-height:1.1}.ks-tool-label{font-size:10px}
body.ks-pro #view{flex:1;min-width:0;background:#1c2029;position:relative;overflow:hidden}
#ksViewBar{position:absolute;left:10px;top:8px;right:10px;z-index:6;display:flex;justify-content:space-between;align-items:center;pointer-events:none;color:#a5aab6;font-size:11px}
#ksViewBar .ks-view-modes{display:flex;gap:4px;pointer-events:auto;background:#1b2029d9;padding:4px;border:1px solid #3d444e;border-radius:10px}
#ksViewBar button{width:auto!important;min-width:52px!important;min-height:40px!important;margin:0!important;padding:6px!important;background:#282e38;border:1px solid #444d59;border-radius:7px;font-size:12px}
#ksViewBar button:first-child{border-color:#d79a3b;color:#ffdca2}
/* Always-visible, touch-friendly camera lock over the actual viewport. */
#ksViewBar #ksCameraLockButton{pointer-events:auto;min-width:124px!important;min-height:44px!important;padding:6px 10px!important;background:#303544;color:#f8f5ff;border:2px solid #a78bd9;border-radius:9px;font-weight:700;white-space:nowrap}
#ksViewBar #ksCameraLockButton[aria-pressed=true]{background:#644799;color:#fff;border-color:#d6b6ff}
#ksViewBar .ks-view-modes button{font-weight:600}
#ksProTools button:focus-visible,#ksViewBar button:focus-visible{outline:3px solid #e5b568;outline-offset:1px}
#ksProTools button{touch-action:manipulation}

#ksInspector{width:320px;flex:0 0 320px;min-width:0;display:flex;flex-direction:column;background:#1b1e25;border-left:1px solid #3d434d;transition:width .2s,flex-basis .2s}
#ksInspector.collapsed{width:0;flex-basis:0;border:0;overflow:hidden}
.ks-panel-head{height:44px;flex:0 0 44px;display:flex;justify-content:space-between;align-items:center;padding:0 10px;border-bottom:1px solid #353b44;color:#e5b568;letter-spacing:.05em;font-size:11px}
.ks-panel-head button{width:32px!important;min-width:32px!important;min-height:32px!important;padding:0!important;margin:0!important}
body.ks-pro main>section#ksInspector>aside{width:100%!important;max-width:none!important;flex:1;min-height:0;overflow-y:auto;padding:10px!important;background:transparent;border:0!important}
#ksInspector aside>h3{display:none}
#ksInspector aside details{background:#242832!important;border:1px solid #3a404b!important;border-radius:9px!important;margin:7px 0!important;padding:0 10px 10px!important}
#ksInspector aside summary{color:#d9ac67!important}
#ksInspector aside button{background:#303844;border:1px solid #4b5564;border-radius:8px;min-height:44px}
#ksInspector aside button:hover{background:#465163}
#ksInspector aside input[type=range]{accent-color:#dca34b}
#ksWorkflowNav{display:none!important}
body.ks-pro #ksTouchToolbar,body.ks-pro #ksTouchHint{display:none!important}
body.ks-pro #referenceModeling{order:-100!important}
body.ks-pro #characterWorkspace[hidden],body.ks-pro #referenceModeling[hidden]{display:none!important}
body.ks-pro #ksTouchToolbar,body.ks-pro #ksTouchHint{visibility:hidden!important;pointer-events:none!important}
#ksProTimeline{flex:0 0 92px;min-height:0;background:#1b1e25;border-top:1px solid #3a4049;padding:4px 12px;overflow:auto}
#ksProTimeline.collapsed{flex-basis:28px}
.ks-timeline-title{display:flex;justify-content:space-between;align-items:center;color:#e1b16a;font-size:11px;letter-spacing:.08em;height:24px}
.ks-timeline-title button{width:30px!important;min-width:30px!important;height:24px!important;min-height:24px!important;margin:0!important;padding:0!important}
#ksProTimeline.collapsed #ksTimelineBody{display:none}
#ksTimelineBody #blockingStudio{margin:0!important;border:0!important;background:transparent!important;padding:0!important}
#ksTimelineBody #blockingStudio>summary{display:none}
#ksTimelineBody #blockingStudio>p,#ksTimelineBody #blockingStudio>label,#ksTimelineBody #blockingStudio>#blkFrame,#ksTimelineBody #blockingStudio>.blkRow,#ksTimelineBody #blockingStudio>#blkKeys{display:none}
#ksTimelineBody:not(.compact){min-height:110px}
#ksTimelineBody:not(.compact) #blockingStudio>.blkRow,#ksTimelineBody:not(.compact) #blockingStudio>#blkFrame,#ksTimelineBody:not(.compact) #blockingStudio>#blkKeys{display:flex}
#ksTimelineBody:not(.compact) #blockingStudio>label{display:block}
#ksProTimeline:has(#ksTimelineBody:not(.compact)){flex-basis:240px}
body.ks-pro #ksTouchToolbar{top:58px!important;left:8px!important;right:auto!important;bottom:auto!important}
body.ks-pro #info{display:none}
@media(max-width:1000px){#ksInspector{width:275px;flex-basis:275px}#ksProTools{width:60px;flex-basis:60px}.ks-tool-label{font-size:9px}.ks-brand{min-width:105px;font-size:11px}#ksProTabs button{min-width:70px;padding:0 8px!important}}
@media(max-width:700px){body.ks-pro>header{gap:5px;padding:0 6px;height:54px;flex-basis:54px}.ks-logo{font-size:22px}.ks-brand{min-width:75px;font-size:9px}#ksProTabs button{min-width:63px;font-size:11px;padding:0 5px!important}.ks-header-actions button{width:32px!important;min-width:32px!important}#ksInspector{width:42vw;flex-basis:42vw}#ksProTools{width:47px;flex-basis:47px;padding:5px 2px}.ks-tool-glyph{font-size:19px}.ks-tool-label{font-size:8px}#ksProTools button{min-height:49px!important}#ksViewBar{right:auto}#ksViewBar>span{display:none}#ksViewBar button{min-width:42px!important;font-size:10px}body.ks-pro #ksTouchToolbar{top:58px!important}}
`;document.head.append(css);

const dock=document.createElement('div');dock.id='ksPrimitiveDock';
[['＋','Box','box'],['○','Sphere','sphere'],['▱','Cylinder','cylinder'],['⬭','Capsule','capsule']].forEach(([icon,label,shape])=>dock.append(button(icon+' '+label,'Add '+label,()=>document.querySelector('[data-shape="'+shape+'"]')?.click())));
dock.append(button('Human','Create organic human starter',()=>document.getElementById('refOrganicHuman')?.click()),button('Smooth','Smooth selected mesh',()=>document.getElementById('refSmooth')?.click()));
view.append(dock);
const scenePanel=document.createElement('section');scenePanel.id='ksSceneTree';scenePanel.innerHTML='<strong>◈ Scene / Objects</strong><div id="ksSceneRows"></div>';inspector.insertBefore(scenePanel,aside);
function refreshScene(){const select=document.getElementById('refBlocks'),rows=document.getElementById('ksSceneRows');if(!select||!rows)return;const signature=JSON.stringify([select.value,...Array.from(select.options,o=>[o.value,o.textContent])]);if(rows.dataset.signature===signature)return;rows.dataset.signature=signature;rows.replaceChildren();Array.from(select.options).filter(o=>o.value!=='').forEach(o=>{const b=button('◇ '+o.textContent,'Select '+o.textContent,()=>{select.value=o.value;select.dispatchEvent(new Event('change',{bubbles:true}));refreshScene();});b.classList.toggle('active',o.value===select.value);rows.append(b);});if(!rows.children.length)rows.textContent='No modeling objects — add a shape or human starter.';}
const sceneObserver=new MutationObserver(refreshScene);const objectSelect=document.getElementById('refBlocks');if(objectSelect){sceneObserver.observe(objectSelect,{childList:true,subtree:true,characterData:true});objectSelect.addEventListener('change',refreshScene);}refreshScene();
const theme=document.createElement('style');theme.textContent=`
body.ks-pro{background:#101217}body.ks-pro>header{background:#15171e;gap:10px}.ks-brand{flex-direction:row;align-items:center;gap:5px;letter-spacing:0;font-size:16px;white-space:nowrap}.ks-logo{color:#ffc34d}#ksProTabs button.active,#ksProTools button.selected{background:#51388f;border-color:#7957c5;color:white}#ksProTools{width:142px;flex-basis:142px;background:#181b23}#ksProTools button{flex-direction:row;justify-content:flex-start;gap:12px;min-height:42px!important;padding:7px 12px!important}.ks-tool-label{font-size:12px}.ks-tool-glyph{width:24px;text-align:center}#ksInspector{background:#151820}#ksInspector aside details{background:#20232c!important}#ksInspector aside summary,.ks-panel-head,.ks-timeline-title{color:#e1e2eb!important}#ksInspector aside input[type=range]{accent-color:#9470e8}#ksViewBar button:first-child{border-color:#7957c5;color:#e2d4ff}#ksPrimitiveDock{position:absolute;bottom:8px;left:8px;right:8px;display:flex;gap:5px;overflow-x:auto;background:#191c25ee;border:1px solid #393d49;border-radius:8px;padding:5px;z-index:7}#ksPrimitiveDock button{width:auto;flex:0 0 auto;margin:0;min-height:36px;background:#262a35;border-color:#424653;font-size:12px}#ksSceneTree{padding:10px;border-bottom:1px solid #393d49;max-height:30%;overflow:auto;font-size:12px}#ksSceneRows{margin-top:6px;color:#a9afbf}#ksSceneRows button{display:block;text-align:left;margin:2px 0;padding:5px 8px;background:transparent;border:0;color:#e0e2ea}#ksSceneRows button.active{background:#493478}#ksProTimeline{background:#171a22}body.ks-pro:not([data-ks-mode="Modeling"]) #ksPrimitiveDock{display:none}body.ks-pro:not([data-ks-mode="Modeling"]) #ksSceneTree{display:none}@media(max-width:1000px){#ksProTools{width:70px;flex-basis:70px}#ksProTools button{flex-direction:column;gap:2px;padding:4px!important}.ks-tool-label{font-size:10px}}@media(max-width:700px){#ksProTools{width:48px;flex-basis:48px}.ks-tool-label{font-size:8px}.ks-brand{font-size:11px;flex-direction:column;gap:0}#ksPrimitiveDock button{font-size:10px;min-height:32px}}
`;document.head.append(theme);

// Compact tablet layout; capture lives in the inspector, never over the mesh dock.
const compactStyle=document.createElement('style');
compactStyle.textContent=`
body.ks-pro #ksInspector{width:clamp(190px,23vw,260px);flex-basis:clamp(190px,23vw,260px);position:relative;transition:none}
body.ks-pro #ksInspector.collapsed{width:0!important;flex-basis:0!important}
body.ks-pro #ksInspector>aside{box-sizing:border-box;min-width:0!important;overflow-x:hidden!important;overscroll-behavior:contain;padding:6px!important;font-size:12px}
#ksInspector aside details{min-width:0!important;padding:0 6px 6px!important;margin:4px 0!important}
#ksInspector aside summary{padding:7px 0!important;font-size:12px;overflow-wrap:anywhere}
#ksInspector aside label,#ksInspector aside p{font-size:12px;overflow-wrap:anywhere;margin:5px 0}
#ksInspector aside input,#ksInspector aside select,#ksInspector aside button{box-sizing:border-box;max-width:100%!important;min-width:0!important;font-size:12px}
#ksInspector aside button,#ksInspector aside select{min-height:36px!important;padding:6px!important;margin:3px 0!important}
#ksInspector aside input[type=file]{width:100%;color:#d9dee6}
#ksInspector aside input[type=file]::file-selector-button{background:#303844;color:#eee;border:1px solid #525969;border-radius:5px;padding:5px}
#ksInspector #ks-render-tools{position:static!important;width:auto!important;max-height:none!important;overflow:visible!important;z-index:auto!important;font:inherit!important}
#ksInspector #ks-render-tools summary{color:#e1e2eb!important}
#ksSceneTree{padding:6px;font-size:11px;overflow-x:hidden}
#ksPrimitiveDock{max-width:calc(100% - 16px);box-sizing:border-box;touch-action:pan-x}
#ksInspectorResize{position:absolute;left:0;top:44px;bottom:0;width:8px;cursor:ew-resize;touch-action:none;z-index:12;background:transparent}
#ksInspectorResize:hover{background:#9470e8}
#ksInspector.collapsed #ksInspectorResize{display:none}
@media(max-width:700px){body.ks-pro #ksInspector{width:34vw;flex-basis:34vw}#ksInspector aside button,#ksInspector aside select{min-height:34px!important}}
`;
document.head.append(compactStyle);
const clarityStyle=document.createElement('style');clarityStyle.id='ksClarityCss';clarityStyle.textContent=`
/* Tablet-first workspace: tools remain visible and identifiable. */
#ksLayoutSwitch{min-width:68px!important;width:auto!important;padding:0 7px!important;font-size:11px!important;background:#3d3158!important;border:1px solid #a48bc9!important}
body[data-ks-layout=beginner] #ksProTools .ks-tool-section{display:none}
body[data-ks-layout=beginner] #ksProTools button:nth-of-type(n+9){display:none!important}
body[data-ks-layout=beginner] #ksProTools button.selected{display:flex!important}

#ksProTools{scrollbar-width:thin;gap:2px!important;padding-top:4px!important}
#ksProTools .ks-tool-section{width:100%;font-size:9px;font-weight:800;letter-spacing:.08em;color:#c6a4ef;padding:10px 2px 4px;border-top:1px solid #383347;text-align:center;flex:0 0 auto}
#ksProTools .ks-tool-section:first-child{border:0;padding-top:3px}
#ksProTools button{border:1px solid #383c49!important;min-height:49px!important;background:#242832!important}
#ksProTools button.selected{background:#63469c!important;border-color:#bb9cf5!important;color:white!important}
#ksProTools button[hidden]{display:none!important}
#ksToolSearch{flex:0 0 auto;display:block;width:calc(100% - 16px);margin:9px 8px 3px;padding:10px 9px;background:#11151d;border:1px solid #8b70b6;border-radius:8px;color:white;font:13px system-ui;outline-offset:2px}
#ksSearchHelp{flex:0 0 auto;padding:0 10px 6px;color:#aeb6c5;font:11px system-ui}
#ksInspector aside details[hidden]{display:none!important}
#ksInspector aside summary{cursor:pointer;min-height:26px}
#ksInspector aside details[open]{border-color:#6f5b95!important}
#ksViewBar{align-items:flex-start!important}
#ksViewBar>span{display:none}
#ksViewBar #ksCameraLockButton{margin-left:auto!important;flex:0 0 auto!important;box-shadow:0 2px 10px #0008}
#ksViewBar .ks-view-modes{flex-wrap:wrap;max-width:calc(100% - 138px)}
#ksPrimitiveDock{box-shadow:0 4px 12px #0007}
#ksProTimeline{border-top:2px solid #615078}
@media(max-width:1000px){#ksProTools{width:76px!important;flex-basis:76px!important}.ks-tool-label{font-size:10px!important}#ksProTools .ks-tool-section{font-size:8px}}
@media(max-width:700px){#ksProTools{width:58px!important;flex-basis:58px!important}.ks-tool-label{font-size:9px!important}#ksViewBar #ksCameraLockButton{min-width:100px!important;font-size:11px!important}}
`;document.head.append(clarityStyle);
// Professional graphite / violet theme: presentation only, no modeling logic changed.
const professionalTheme=document.createElement('style');
professionalTheme.id='ksProfessionalTheme';
professionalTheme.textContent=`
body.ks-pro{--ks-bg:#0c1017;--ks-panel:#161b25;--ks-panel-raised:#202735;--ks-border:#353e50;--ks-text:#e7edf7;--ks-muted:#a7b3c7;--ks-accent:#a78bfa;--ks-accent-deep:#503c87;background:var(--ks-bg)!important;color:var(--ks-text)!important}
body.ks-pro>header{background:linear-gradient(110deg,#161b28,#10151f)!important;border-bottom:1px solid #3e4559!important;box-shadow:0 3px 16px #05080e99;gap:10px!important}
body.ks-pro .ks-logo{color:#b9a3ff!important;font-size:25px!important}
body.ks-pro .ks-brand{letter-spacing:.015em!important;font-weight:750!important}
body.ks-pro .ks-brand small{color:#a5b2c7!important;letter-spacing:.12em}
body.ks-pro #ksProTabs{gap:4px}
body.ks-pro #ksProTabs button{color:#b6c1d3!important;font-weight:650!important;border-radius:9px!important}
body.ks-pro #ksProTabs button.active{background:#34284e!important;border-color:#8f70d7!important;color:#f1eaff!important;box-shadow:inset 0 -2px #c4aaff}
body.ks-pro .ks-header-actions button{background:#252d3c!important;color:#e2e7f2!important;border:1px solid #455068!important;border-radius:9px!important}
body.ks-pro .ks-header-actions button:active,body.ks-pro #ksProTools button:active{transform:scale(.97)}
body.ks-pro>main{background:#0d1119!important}
body.ks-pro #ksProTools{background:#161b25!important;border-right:1px solid var(--ks-border)!important}
body.ks-pro #ksProTools .ks-tool-section{color:#a8a2c7!important;border-top-color:#343c4c!important}
body.ks-pro #ksProTools button{background:#202735!important;border:1px solid #333e50!important;color:#d2dbe9!important;border-radius:11px!important;transition:background .12s,border-color .12s}
body.ks-pro #ksProTools button.selected{background:#47366c!important;border-color:#bb9df8!important;color:#fff!important;box-shadow:inset 3px 0 #d1baff}
body.ks-pro #ksProTools .ks-tool-glyph{font-weight:700}
body.ks-pro #view{background:radial-gradient(ellipse at center,#222b3a,#111721)!important}
body.ks-pro #ksViewBar .ks-view-modes{background:#141b28e8!important;border-color:#465069!important;box-shadow:0 5px 15px #05070e80}
body.ks-pro #ksViewBar .ks-view-modes button{background:#273143!important;color:#dce4f3!important;border-color:#46526b!important;border-radius:8px!important}
body.ks-pro #ksViewBar #ksCameraLockButton{border-color:#b39af0!important;background:#30264d!important;color:#f4eeff!important;box-shadow:0 4px 16px #080b14a8}
body.ks-pro #ksViewBar #ksCameraLockButton[aria-pressed=true]{background:#694aa4!important;border-color:#d5c0ff!important}
body.ks-pro #ksInspector{background:var(--ks-panel)!important;border-left:1px solid var(--ks-border)!important}
body.ks-pro .ks-panel-head{background:#1c2330!important;border-bottom:1px solid #3d475a!important;color:#cdbaff!important;font-weight:800!important}
body.ks-pro #ksToolSearch{background:#0e1420!important;color:#f0f3fb!important;border:1px solid #68738f!important;border-radius:10px!important}
body.ks-pro #ksToolSearch:focus{border-color:#b9a0ff!important;outline:2px solid #8d6fd844}
body.ks-pro #ksSearchHelp{color:#9daac0!important}
body.ks-pro #ksInspector aside details{background:#202735!important;border:1px solid #3b465b!important;border-radius:11px!important;box-shadow:0 2px 5px #090d143d}
body.ks-pro #ksInspector aside details[open]{border-color:#76619f!important}
body.ks-pro #ksInspector aside summary{color:#e0d2ff!important;font-weight:700!important}
body.ks-pro #ksInspector aside button{background:#303b50!important;border:1px solid #4a5870!important;color:#f0f3fa!important;border-radius:8px!important}
body.ks-pro #ksInspector aside button:active{background:#584781!important}
body.ks-pro #ksInspector aside input,body.ks-pro #ksInspector aside select{accent-color:#a88bf4;color-scheme:dark}
body.ks-pro #ksInspector aside input[type=text],body.ks-pro #ksInspector aside input[type=number],body.ks-pro #ksInspector aside select{background:#141b28!important;border:1px solid #4c5972!important;color:#eaf0fb!important;border-radius:7px!important;padding:6px!important}
body.ks-pro #ksProTimeline{background:#161b25!important;border-top:2px solid #66558e!important}
body.ks-pro .ks-timeline-title{color:#d4c3f7!important;font-weight:800!important}
body.ks-pro button:focus-visible,body.ks-pro input:focus-visible,body.ks-pro select:focus-visible{outline:2px solid #d3baff!important;outline-offset:2px}
@media(max-width:1000px){body.ks-pro>header{gap:6px!important}body.ks-pro #ksProTabs button{min-width:66px!important;font-size:11px!important}body.ks-pro .ks-brand{min-width:90px!important}}
@media(max-width:700px){body.ks-pro #ksViewBar .ks-view-modes button{min-width:40px!important;min-height:36px!important}body.ks-pro #ksToolSearch{padding:8px!important}}
`;
document.head.append(professionalTheme);
// Compact inspector: give the actual 3D canvas priority on iPad landscape.
const narrowInspector=document.createElement('style');
narrowInspector.id='ksNarrowInspector';
narrowInspector.textContent=`
body.ks-pro #ksInspector{width:clamp(168px,19vw,230px)!important;flex-basis:clamp(168px,19vw,230px)!important;max-width:32vw!important}
body.ks-pro #ksInspector.collapsed{width:0!important;flex-basis:0!important}
body.ks-pro #ksInspector>aside{padding:5px!important}
body.ks-pro #ksInspector aside details{padding:0 5px 5px!important}
body.ks-pro #ksInspector aside label,body.ks-pro #ksInspector aside p{font-size:11px!important;line-height:1.35}
body.ks-pro #ksInspector aside summary{font-size:11px!important;line-height:1.35}
body.ks-pro #ksToolSearch{padding:7px!important;margin:6px 5px 2px!important;width:calc(100% - 10px)!important;font-size:12px!important}
body.ks-pro #ksSearchHelp{font-size:10px!important;padding:0 7px 4px!important}
body.ks-pro .ks-panel-head{padding:0 6px!important;font-size:10px!important;letter-spacing:0!important}
body.ks-pro #ksProTools{width:56px!important;flex-basis:56px!important}
body.ks-pro #ksProTools button{min-height:43px!important}
body.ks-pro .ks-tool-glyph{font-size:18px!important}
body.ks-pro .ks-tool-label{font-size:9px!important}
@media(max-width:900px){body.ks-pro #ksInspector{width:clamp(156px,21vw,192px)!important;flex-basis:clamp(156px,21vw,192px)!important}body.ks-pro #ksProTools{width:48px!important;flex-basis:48px!important}}
@media(max-width:600px){body.ks-pro #ksInspector{width:clamp(138px,29vw,168px)!important;flex-basis:clamp(138px,29vw,168px)!important}body.ks-pro #ksProTools{width:44px!important;flex-basis:44px!important}}
`;
document.head.append(narrowInspector);
// Keep every left toolbar label centered and fully readable on touch tablets.
const leftToolbarFix=document.createElement('style');
leftToolbarFix.id='ksLeftToolbarFix';
leftToolbarFix.textContent=`
body.ks-pro #ksProTools{box-sizing:border-box!important;width:68px!important;min-width:68px!important;flex:0 0 68px!important;padding:6px 4px!important;overflow-x:hidden!important;overflow-y:auto!important;align-items:stretch!important}
body.ks-pro #ksProTools button{box-sizing:border-box!important;display:flex!important;flex-direction:column!important;align-items:center!important;justify-content:center!important;gap:3px!important;width:100%!important;min-width:0!important;max-width:100%!important;min-height:51px!important;padding:5px 2px!important;flex:0 0 auto!important;overflow:hidden!important;text-align:center!important}
body.ks-pro #ksProTools button[hidden]{display:none!important}
body.ks-pro #ksProTools .ks-tool-glyph{display:block!important;font-size:20px!important;line-height:23px!important;flex:0 0 auto!important}
body.ks-pro #ksProTools .ks-tool-label{display:block!important;width:100%!important;max-width:100%!important;font-size:10px!important;line-height:12px!important;text-align:center!important;white-space:normal!important;overflow-wrap:anywhere!important}
body.ks-pro #ksProTools .ks-tool-section{width:100%!important;min-width:0!important;overflow-wrap:anywhere!important;text-align:center!important;font-size:8px!important;padding:7px 0 3px!important}
@media(max-width:700px){body.ks-pro #ksProTools{width:60px!important;min-width:60px!important;flex-basis:60px!important}body.ks-pro #ksProTools .ks-tool-label{font-size:9px!important}}
`;
document.head.append(leftToolbarFix);
const compactCameraStyle=document.createElement('style');
compactCameraStyle.id='ksCompactCameraLock';
compactCameraStyle.textContent=`
body.ks-pro #ksViewBar #ksCameraLockButton{box-sizing:border-box!important;min-width:66px!important;width:auto!important;max-width:80px!important;min-height:32px!important;height:34px!important;padding:4px 7px!important;font-size:11px!important;line-height:1!important;border-radius:7px!important;flex:0 0 auto!important}
body.ks-pro #ksViewBar .ks-view-modes{max-width:calc(100% - 90px)!important}
`;
document.head.append(compactCameraStyle);
const resizeGrip=document.createElement('div');resizeGrip.id='ksInspectorResize';resizeGrip.title='Drag to resize properties';inspector.append(resizeGrip);
let resizeStart=null;
resizeGrip.addEventListener('pointerdown',e=>{resizeStart={x:e.clientX,w:inspector.getBoundingClientRect().width};resizeGrip.setPointerCapture(e.pointerId);e.preventDefault();});
resizeGrip.addEventListener('pointermove',e=>{if(!resizeStart)return;const w=Math.max(160,Math.min(main.clientWidth*.48,resizeStart.w+resizeStart.x-e.clientX));inspector.style.setProperty('width',w+'px','important');inspector.style.setProperty('flex-basis',w+'px','important');window.dispatchEvent(new Event('resize'));});
for(const event of ['pointerup','pointercancel','lostpointercapture'])resizeGrip.addEventListener(event,()=>{resizeStart=null;});
function relocateCapture(){const capture=document.getElementById('ks-render-tools');if(capture&&capture.parentElement!==aside)aside.append(capture);}
relocateCapture();new MutationObserver(relocateCapture).observe(view,{childList:true});
choose('Modeling');
window.addEventListener('load',()=>window.KumarWorkspaceVisibility?.(mode));
setTimeout(()=>window.dispatchEvent(new Event('resize')),150);
})();