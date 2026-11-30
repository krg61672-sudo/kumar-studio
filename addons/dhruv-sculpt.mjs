import * as THREE from 'three';
export function sculptDhruv(outfit=true) {
 const T=THREE, V=(p)=>new T.Vector3(...p), skin=0xd4a793, hair=0x292329, cloth=0x50576a;
 const rig=[],names=[],world=[],surfaces=[];
 function joint(n,p,parent){let b=new T.Bone();b.name=n;b.position.copy(V(p));if(parent){const i=names.indexOf(parent);b.position.sub(world[i]);rig[i].add(b)}rig.push(b);names.push(n);world.push(V(p));return n}
 joint('Root',[0,0,0]);joint('Pelvis',[0,.88,0],'Root');joint('Spine',[0,1.03,0],'Pelvis');joint('Chest',[0,1.25,0],'Spine');joint('Neck',[0,1.42,0],'Chest');joint('Head',[0,1.49,0],'Neck');
 function surface(n,g,c,weights){g.computeVertexNormals();const pos=g.attributes.position,idx=[],w=[];for(let i=0;i<pos.count;i++){let influences=typeof weights==='string'?[[weights,1]]:weights(pos.getX(i),pos.getY(i),pos.getZ(i));for(let j=0;j<4;j++){idx.push(j<influences.length?names.indexOf(influences[j][0]):0);w.push(influences[j]?.[1]||0)}}g.setAttribute('skinIndex',new T.Uint16BufferAttribute(idx,4));g.setAttribute('skinWeight',new T.Float32BufferAttribute(w,4));const m=new T.SkinnedMesh(g,new T.MeshStandardMaterial({color:c,roughness:.8,side:T.DoubleSide}));m.name=n;surfaces.push(m);return m}
 function blend(v,a,b,center,width){let t=T.MathUtils.clamp((v-center)/width+.5,0,1);return [[a,1-t],[b,t]]}
 function oval(n,p,size,c,bone,angle=0){let g=new T.SphereGeometry(1,24,16);g.scale(...size);g.rotateZ(angle);g.translate(...p);return surface(n,g,c,bone)}
 function loft(n,rows,c,bone,horizontal=false,seg=36){let p=[],ix=[];for(const [x,y,z,a,b] of rows)for(let j=0;j<seg;j++){const t=2*Math.PI*j/seg;p.push(x+(horizontal?0:a*Math.cos(t)),y+(horizontal?a*Math.cos(t):0),z+b*Math.sin(t))}for(let k=0;k<rows.length-1;k++)for(let j=0;j<seg;j++){let a=k*seg+j,b=k*seg+(j+1)%seg;ix.push(a,a+seg,b,b,a+seg,b+seg)}for(let j=1;j<seg-1;j++){let a=(rows.length-1)*seg;ix.push(0,j,j+1,a,a+j+1,a+j)}if(horizontal?rows.at(-1)[0]>rows[0][0]:rows.at(-1)[1]<rows[0][1])ix.reverse();let g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(ix);return surface(n,g,c,bone)}
 const spine=(x,y)=>y<1.12?blend(y,'Pelvis','Spine',1.03,.17):blend(y,'Spine','Chest',1.24,.20);
 let body=loft('Dhruv_Body',[[0,.82,0,.092,.078],[0,.90,0,.146,.101],[0,.99,0,.134,.09],[0,1.06,0,.119,.086],[0,1.15,0,.132,.093],[0,1.27,0,.163,.108],[0,1.34,0,.181,.105],[0,1.38,0,.172,.081],[0,1.414,0,.065,.059],[0,1.50,0,.05,.052]],skin,spine);
 loft('Dhruv_Head',[[0,1.475,.022,.029,.047],[0,1.497,.018,.055,.067],[0,1.525,.009,.079,.085],[0,1.555,.003,.086,.091],[0,1.59,0,.094,.096],[0,1.625,-.004,.097,.101],[0,1.661,-.008,.094,.098],[0,1.693,-.012,.078,.086],[0,1.718,-.012,.043,.055],[0,1.725,-.012,.008,.013]],skin,'Head');
 oval('Nose bridge',[0,1.58,.091],[.011,.038,.012],skin,'Head');oval('Nose tip',[0,1.554,.103],[.015,.012,.017],skin,'Head');
 for(const s of [-1,1]){let p=s*.038;oval('Ear '+s,[s*.093,1.565,-.003],[.015,.028,.016],skin,'Head');oval('Ear concha '+s,[s*.104,1.565,.001],[.005,.017,.011],0xaf8075,'Head');oval('Eye '+s,[p,1.598,.086],[.023,.009,.011],0xe6ded3,'Head');oval('Iris '+s,[p,1.598,.096],[.007,.007,.002],0x51392f,'Head');oval('Pupil '+s,[p,1.598,.098],[.0036,.004,.001],0x18161a,'Head');oval('Glint '+s,[p-.002,1.601,.099],[.0018,.0018,.001],0xffffff,'Head');oval('Brow '+s,[p,1.618,.089],[.024,.004,.004],hair,'Head',s*.09);oval('Nostril '+s,[s*.009,1.549,.111],[.0035,.002,.002],0x97695d,'Head')}
 for(const s of [-1,1]){
   for(const upper of [true,false]){
     const rows=Array.from({length:13},(_,i)=>{const u=i/12,h=Math.sin(Math.PI*u);return [s*.038+(u-.5)*.046,1.598+(upper?.007:-.006)*h,.090+.004*h,.0015+.001*h,.002]});
     loft((upper?'Upper':'Lower')+' eyelid '+s,rows,upper?0x896c65:skin,'Head',true,8);
   }
 }
 oval('Upper lip',[0,1.531,.091],[.023,.004,.005],0xb67f77,'Head');oval('Lower lip',[0,1.524,.09],[.022,.005,.007],0xc78d85,'Head');
 // Hair locks taper along curved paths. The front hairline rises towards the centre part.
 for(let i=0;i<48;i++){const t=i*Math.PI*2/48,dx=Math.cos(t),dz=Math.sin(t),front=dz>.45,tip=front?1.615+.055*dz-.095*Math.abs(dx):1.22+.13*Math.abs(dx)+.025*Math.sin(i*3);let rows=[];for(let j=0;j<=12;j++){let u=j/12,arc=Math.sin(Math.min(1,u*2)*Math.PI/2),rad=.104*arc;rows.push([dx*rad+.009*Math.sin(u*5+t)*u+(front?dx*.011*u:dx*.014*Math.sin(u*6+i)*u),1.717+.024*Math.sin(Math.PI*u)-(1.717-tip)*u,-.009+dz*(rad+.004)-(front?0:.077*u*u),.003+.021*Math.sin(Math.PI*u)**.55,.003+.014*Math.sin(Math.PI*u)**.55])}loft('Dhruv_Hair lock '+i,rows,i%4===0?0x393034:hair,'Head',false,12)}
 const crown=new T.SphereGeometry(1,48,24,0,Math.PI*2,0,Math.PI*.52);
 const cp=crown.attributes.position;
 for(let i=0;i<cp.count;i++){const x=cp.getX(i),y=cp.getY(i),z=cp.getZ(i);cp.setXYZ(i,x*.101,1.637+y*.094-.047*Math.max(0,-z),-.009+z*.104);}
 surface('Crown hairline',crown,hair,'Head');
 oval('Tied crown',[0,1.729,-.052],[.045,.045,.052],hair,'Head');oval('Hair tie',[0,1.74,-.057],[.045,.009,.048],0x776656,'Head');
 for(const s of [-1,1]){const L=s===1?'L':'R',k=n=>n+L,x=(v)=>s*v;
 joint(k('Clavicle'),[x(.045),1.36,0],'Chest');joint(k('Shoulder'),[x(.174),1.36,0],k('Clavicle'));joint(k('Elbow'),[x(.395),1.36,0],k('Shoulder'));joint(k('Wrist'),[x(.62),1.36,0],k('Elbow'));
 const aw=(a)=>Math.abs(a)<.28?blend(Math.abs(a),k('Clavicle'),k('Shoulder'),.173,.065):Math.abs(a)<.52?blend(Math.abs(a),k('Shoulder'),k('Elbow'),.395,.064):blend(Math.abs(a),k('Elbow'),k('Wrist'),.62,.04);
 loft('Arm and palm '+L,[[.143,.049,.058],[.18,.062,.064],[.22,.056,.054],[.29,.044,.048],[.37,.036,.039],[.395,.034,.036],[.43,.039,.044],[.49,.035,.042],[.57,.025,.033],[.621,.020,.030],[.645,.021,.039],[.683,.019,.045],[.71,.013,.041]].map(([a,b,c])=>[x(a),1.36,0,b,c]),skin,aw,true);
 for(let f=0;f<5;f++){let thumb=f===4,z=thumb?.035:.03-f*.0195,start=thumb?.647:.701,len=[.084,.09,.084,.065,.061][f],rise=thumb?.05:.005;for(let j=0;j<3;j++)joint(k('Digit'+f+'_'+j),[x(start+len*j/3),1.356,z+rise*j/3],j?k('Digit'+f+'_'+(j-1)):k('Wrist'));loft('Finger '+f+L,Array.from({length:10},(_,j)=>{let u=j/9,r=(.0095-.003*u)*(j===9?.35:1);return[x(start+len*u),1.356-.005*u,z+rise*u,r,r]}),skin,a=>{let u=(Math.abs(a)-start)/len;return u<.5?blend(u,k('Digit'+f+'_0'),k('Digit'+f+'_1'),1/3,.17):blend(u,k('Digit'+f+'_1'),k('Digit'+f+'_2'),2/3,.17)},true,12)}
 joint(k('Hip'),[x(.083),.89,0],'Pelvis');joint(k('Knee'),[x(.102),.47,.011],k('Hip'));joint(k('Ankle'),[x(.115),.081,0],k('Knee'));joint(k('Toe'),[x(.115),.034,.10],k('Ankle'));
 const lw=(a,y)=>y>.65?blend(y,k('Hip'),'Pelvis',.90,.09):y>.22?blend(y,k('Knee'),k('Hip'),.47,.08):blend(y,k('Ankle'),k('Knee'),.082,.045);
 loft('Leg '+L,[[.115,.065,.034,.036],[.115,.13,.032,.035],[.112,.25,.049,.054],[.109,.34,.059,.065],[.104,.43,.047,.049],[.102,.47,.05,.055],[.10,.56,.055,.062],[.092,.69,.071,.077],[.085,.8,.079,.085],[.081,.906,.078,.089]].map(([a,y,b,c])=>[x(a),y,0,b,c]),skin,lw);oval('Foot '+L,[x(.115),.045,.046],[.044,.043,.103],skin,k('Ankle'));
 loft('Dhruv_Shorts '+L,[[x(.088),.705,0,.078,.087],[x(.087),.80,0,.085,.096],[x(.076),.89,0,.084,.106]],0x33343c,lw);
 if(outfit){loft('Trouser '+L,[[x(.114),.14,0,.043,.046],[x(.112),.27,0,.07,.079],[x(.105),.38,0,.08,.085],[x(.098),.58,0,.09,.095],[x(.08),.88,0,.092,.112]],0x393940,lw);oval('Boot '+L,[x(.115),.053,.048],[.049,.053,.11],0x493e3e,k('Ankle'));loft('Puttee '+L,[[x(.115),.068,0,.044,.05],[x(.112),.23,0,.056,.058]],0x544948,lw);loft('Rolled sleeve '+L,[[x(.14),1.36,0,.075,.081],[x(.235),1.36,0,.076,.077],[x(.324),1.36,0,.07,.068]],cloth,aw,true);loft('Wrist binding '+L,[[x(.52),1.36,0,.039,.044],[x(.618),1.36,0,.026,.036]],0x584c48,aw,true)}
 }
 loft('Shorts waistband',[[0,.788,0,.146,.103],[0,.846,0,.158,.115],[0,.913,0,.163,.117],[0,.953,0,.149,.111]],0x363740,'Pelvis');
 if(outfit){for(const m of surfaces){if(m.name.includes('Shorts'))m.visible=false;}loft('Dhruv_Village_Clothes robe',[[0,.62,0,.206,.134],[0,.80,0,.18,.123],[0,.99,0,.143,.104],[0,1.10,0,.14,.102],[0,1.28,0,.176,.12],[0,1.365,0,.19,.116],[0,1.415,0,.07,.068]],cloth,spine);for(let s of [-1,1])loft('Cross collar '+s,[[s*.049,1.412,.049,.015,.012],[s*.029,1.34,.109,.016,.009],[-s*.012,1.27,.123,.017,.008],[-s*.048,1.201,.116,.017,.008]],s===1?0x747786:0x40495d,spine);loft('Woven sash',[[0,.971,0,.148,.111],[0,1.028,0,.145,.111]],0x544541,'Pelvis');loft('Sash tail',[[.081,1.013,.094,.025,.014],[.094,.85,.111,.023,.012],[.102,.68,.121,.022,.009]],0x61504b,'Pelvis')}
 if(outfit){for(let j=0;j<4;j++){loft('Sash winding '+j,[[0,.974+j*.013,0,.15,.115],[0,.984+j*.013,0,.151,.116]],j%2?0x514545:0x655349,'Pelvis');}
 for(let side of [-1,1]){const rows=[[side*.105,.99,.07,.023,.025],[side*.125,.85,.091,.033,.024],[side*.131,.70,.108,.044,.019],[side*.146,.57,.105,.048,.013]];loft('Outer robe panel '+side,rows,0x454e62,'Pelvis');}}
 let group=new T.Group();group.name='Dhruv — Anantdhara';group.add(rig[0]);group.updateMatrixWorld(true);let sk=new T.Skeleton(rig);for(const m of surfaces){group.add(m);m.bind(sk)}
 const clips=[];function clip(name,defs){let tracks=defs.map(([bone,axis,angles])=>{let q=[];for(const a of angles){const e=new T.Euler();e[axis]=a;q.push(...new T.Quaternion().setFromEuler(e).toArray())}return new T.QuaternionKeyframeTrack(bone+'.quaternion',angles.map((_,i)=>i/(angles.length-1)*2),q)});clips.push(new T.AnimationClip(name,2,tracks))}
 clip('Standing',[['Chest','x',[0,.012,0]]]);clip('Head turn',[['Head','y',[0,.5,0,-.5,0]]]);clip('Arm raise',[['ShoulderL','z',[0,.6,0]]]);clip('Hand close',names.filter(n=>n.startsWith('Digit')).map(n=>[n,'z',[0,n.endsWith('L')?-.9:.9,0]]));clip('Walk cycle',[['HipL','x',[.42,-.42,.42]],['HipR','x',[-.42,.42,-.42]],['KneeL','x',[0,.6,0]],['KneeR','x',[.6,0,.6]]]);clip('Body turn',[['Root','y',[0,.8,0]]]);for(const m of surfaces){m.userData.village=/^(Trouser|Boot|Puttee|Rolled sleeve|Wrist binding|Dhruv_Village|Cross collar|Woven sash|Sash tail|Sash winding|Outer robe)/.test(m.name)}
 const blinkTracks=[];
 for(const s of [-1,1]){
 const parts=surfaces.filter(m=>['Eye ','Iris ','Pupil ','Glint '].some(n=>m.name===n+s));
 for(const m of parts){const a=m.geometry.attributes.position.clone();for(let i=0;i<a.count;i++)a.setY(i,1.598+(a.getY(i)-1.598)*.04);m.geometry.morphAttributes.position=[a];m.updateMorphTargets();blinkTracks.push(new T.NumberKeyframeTrack(m.uuid+'.morphTargetInfluences[0]',[0,.85,1,1.15,2],[0,0,1,0,0]))}}
 clips.push(new T.AnimationClip('Blink',2,blinkTracks));group.animations=clips;return group;
}
