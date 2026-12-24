// Optional independent back views. Keep temporary originals only until the form closes.
const Backs=(()=>{
 let slots=[]
 function clear(){for(const s of slots)s.job?.terminate();slots=[]}
 function view(j){
  const el=$('#reverse'+j),s=slots[j]
  if(!el||!s)return
  el.innerHTML='<div><b>'+(j?'第 2 件背面':'背面照')+'</b> · 选填<small>'+(s.busy?'正在本机处理…':s.hint||'背面朝上平铺，领口朝上')+'</small></div>'+
    (s.src?'<img alt="背面预览" src="'+s.src+'">':'')+'<input type="file" accept="image/*">'+
    '<button type="button" class="secondary small">'+(s.src?'更换':'＋ 添加')+'</button>'+
    (s.src?'<button type="button" class="red small">移除</button>':'')+
    (s.raw?'<button type="button" class="small">用原图</button>':'')
  const input=el.querySelector('input'),buttons=el.querySelectorAll('button')
  buttons[0].onclick=()=>input.click()
  input.onchange=()=>{if(input.files.length)read(input.files[0],j)}
  if(buttons[1])buttons[1].onclick=()=>{s.job?.terminate();slots[j]={};view(j)}
  if(buttons[2])buttons[2].onclick=()=>{s.job?.terminate();slots[j]={src:s.raw,hint:'已保留原图'};view(j)}
 }
 async function read(file,j){
  const url=URL.createObjectURL(file),old=slots[j]
  old.job?.terminate()
  const s=slots[j]={busy:true};view(j)
  function finish(src,hint){
   s.job?.terminate()
   if(s!==slots[j])return
   s.busy=false;s.hint=hint;s.src=src;view(j)
  }
  try{
   const im=await load(url);if(s!==slots[j])return
   const k=Math.min(1,960/Math.max(im.width,im.height)),c=canvas(Math.max(1,Math.round(im.width*k)),Math.max(1,Math.round(im.height*k)))
   c.getContext('2d').drawImage(im,0,0,c.width,c.height)
   s.raw=s.src=c.toDataURL('image/webp',.92);view(j)
   const thumb=canvas(320,320),t=thumb.getContext('2d')
   t.drawImage(c,0,0,320,320)
   const job=s.job=new Worker('./vision.js?v=2')
   const fail=()=>{if(s.busy)finish(s.raw,'自动抠图未完成，已保留原图')}
   job.onerror=fail
   job.onmessage=({data})=>{
    if(!data.alpha)return fail()
    const mask=t.createImageData(320,320)
    data.alpha.forEach((a,i)=>mask.data[4*i+3]=(a-35)*1.5)
    t.putImageData(mask,0,0)
    const ctx=c.getContext('2d')
    ctx.globalCompositeOperation='destination-in';ctx.drawImage(thumb,0,0,c.width,c.height)
    const out=trimAlpha(c)
    if(!out)return fail()
    finish(out.toDataURL('image/webp',.92),'已抠图 · 可旋转查看背面')
   }
   job.postMessage({images:[t.getImageData(0,0,320,320).data]})
   setTimeout(fail,60000)
  }catch{finish(s.raw||old.src,s.raw?'已保留原图':'照片读取失败，请重选')}finally{URL.revokeObjectURL(url)}
 }
 function init(item){
  clear();slots=[{src:item?.back},{}]
  for(let j=0;j<2;j++){
   $(j?'#cat2':'#cat').parentNode.insertAdjacentHTML('afterend','<div id="reverse'+j+'" class="reverse"></div>')
   view(j)
  }
 }
 return {init,clear,src:j=>slots[j]?.src||'',pending:()=>slots.some((s,j)=>s.busy&&(!j||pairMode))}
})()


// The photo defines proportions, not a metric scan. Coordinates in a normalized 170-unit standing pose.
const Avatar=(()=>{
 let pan=0,loading=false,enabled=true,renderer,stage,world,cam,figure,angle=.19,zoom=1,depth=1,waist=1,hair=1,face=true,profile,job,version=0,unavailable=false
 const PI=Math.PI, textures=new Map()
 function stop(){
  job?.terminate();job=null;profile=null;pan=0;waist=depth=zoom=1;angle=.19;hair=1;face=true
 }
 function estimate(p,auto,original,ratio){
  stop()
  const dist=(a,b)=>Math.hypot(p[a].x-p[b].x,p[a].y-p[b].y)
  const segment=(i,j)=>.5*(dist(i,j)+dist(i+1,j+1))
  const trunk=auto.h-auto.y, legs=segment(11,13)+segment(13,15)
  const unit=130/(trunk+legs)
  const s=bound(dist(5,6)*unit*1.21,30,50),hips=bound(dist(11,12)*unit*1.53,26,48)
  const arms=segment(5,7)+segment(7,9)
  const f=profile={s,hips,pelvis:bound(7+legs*unit,80,98),arm:bound(arms*unit,45,63),knee:bound(7+segment(13,15)*unit,41,55),skin:0xf3c4aa}
  const eyes=dist(1,2),cx=(p[1].x+p[2].x)/2,cy=(p[1].y+p[2].y)/2
  if(eyes>5&&Math.abs(p[1].y-p[2].y)<eyes*.44&&[0,1,2].every(i=>p[i].v>.35)&&Math.abs(p[0].x-cx)<eyes*.45){
   const crop=canvas(256,280),ctx=crop.getContext('2d')
   ctx.translate(128,124);ctx.scale(100/eyes,100/eyes)
   ctx.rotate(-Math.atan2(p[1].y-p[2].y,p[1].x-p[2].x));ctx.drawImage(original,300-original.width*ratio/2-cx,450-original.height*ratio/2-cy,original.width*ratio,original.height*ratio)
   let pix=ctx.getImageData(0,0,256,280),tones=[]
   for(let y=0;y<280;y++)for(let x=0;x<256;x++){
    const j=4*(y*256+x),a=pix.data
    if(y>150&&y<182&&Math.abs(x-128)<67&&a[j]>a[j+2]&&a[j]>55)tones.push([a[j],a[j+1],a[j+2]])
    a[j+3]*=bound((1-((x-128)/124)**2-((y-144)/138)**2)*4,0,1)
   }
   ctx.putImageData(pix,0,0)
   if(tones.length>50){
    const rgb=tones.sort((a,b)=>a[0]-b[0])[Math.floor(.65*tones.length)]
    f.skin=(rgb[0]<<16)+(rgb[1]<<8)+rgb[2]
    if(eyes>12&&Math.abs(p[0].x-cx)<eyes*.29&&p[3].v>.28&&p[4].v>.28&&Math.abs((p[3].x+p[4].x)/2-cx)<eyes*.42)f.face=crop
   }
  }
  // Use a front silhouette to refine joint-based widths. Ignore arms and uncertain boundaries.
  if(!enabled)return
  try{
   const sample=canvas(320,320),ctx=sample.getContext('2d')
   ctx.drawImage(fit.person,0,0,320,320)
   const w=job=new Worker('./vision.js?v=2')
   function done(){w.terminate();if(job===w){job=null;if(enabled&&$('#avatarStage'))updateFit()}}
   w.onerror=done
   w.onmessage=({data:d})=>{
    if(job!==w)return
    if(d.alpha){
     function width(t){
      const vals=[]
      for(let y=-3;y<=3;y++){
       const row=Math.round((auto.y+t*trunk)*320/900)+y
       let l=Math.round((auto.x+t*(auto.mid-auto.x))*320/600),r=l
       if(d.alpha[320*row+l]<105)continue
       while(l>0&&d.alpha[320*row+l]>105)l--
       while(r<319&&d.alpha[320*row+r]>105)r++
       vals.push((r-l)*600/320*unit)
      }
      return vals.sort((a,b)=>a-b)[Math.floor(vals.length/2)]
     }
     const belt=width(.67),hip=width(.97),chest=width(.34)
     if(hip>f.hips*.75&&hip<f.hips*1.3)f.hips=hip*.55+f.hips*.45
     if(belt>18&&belt<43)f.belt=bound(belt, .58*f.hips,.97*f.hips)
     if(chest>22&&chest<47)f.chest=chest
     f.refined=!!(f.belt||f.chest)
    }
    done()
   }
   w.postMessage({images:[ctx.getImageData(0,0,320,320).data]})
   setTimeout(()=>{if(job===w)done()},60000)
  }catch{job=null}
 }
 function dimensions(){
  const f=profile||{},k=bound(Math.sqrt(fit.wt/53)*165/fit.ht,.74,1.42)
  const s=bound(fit.shoulder?170*fit.shoulder/fit.ht:f.s||37*(.55+.45*k),29,52)
  const hips=bound(fit.hip?fit.hip*170/fit.ht*.36:f.hips||33*k,24,49)
  return {s,hips,p:f.pelvis||89,knee:f.knee||47,arm:f.arm||54,
   chest:bound(f.chest||s*.81,23,46),belt:bound((f.belt||hips*.73)*waist,17,hips*1.1)}
 }
 function release(){
  version++
  if(!figure)return
  const mats=new Set()
  figure.traverse(o=>{o.geometry?.dispose();if(o.material)mats.add(o.material)})
  mats.forEach(m=>{if(m.userData.private)m.map?.dispose();m.dispose()})
  world.remove(figure);figure=null
 }
 function clean(){
  document.body.classList.remove('largeView')
  release()
  for(const pair of textures.values())pair.forEach(v=>v.map?.dispose())
  textures.clear()
 }
 function light(){
  const T=THREE
  world=new T.Scene()
  cam=new T.OrthographicCamera(-90,90,90,-90,1,1000)
  world.add(new T.HemisphereLight(0xfffafa,0xffdfdb,1.65))
  function key(x,y,z,c,p){const l=new T.DirectionalLight(c,p);l.position.set(x,y,z);world.add(l)}
  key(-65,120,90,0xfff6e9,1.75);key(55,40,-60,0xffefef,2.2);key(100,0,40,0xdadfff,.48)
 }
 function render(){
  if(!figure||!stage?.isConnected)return
  const ratio=stage.clientWidth/Math.max(1,stage.clientHeight)
  const h=(stage.classList.contains("enlarged")?107:94)/zoom
  cam.left=-h*ratio;cam.right=h*ratio;cam.top=h;cam.bottom=-h
  const y=(stage.classList.contains("enlarged")?79:84)+bound((zoom-1)*40+pan,Math.min(0,-90+h),Math.max(0,90-h))
  cam.position.set(0,y+19,350);cam.lookAt(0,y,0);cam.updateProjectionMatrix()
  figure.rotation.y=angle;renderer.render(world,cam)
  const rear=Math.cos(angle)<0, count=fit.layers.filter(l=>!!get(l.id)?.back).length
  const label=$('#sideNote')
  if(label)label.textContent=rear?(fit.layers.length?count===fit.layers.length?'背面照贴图':count?'部分背面为估算':'背面颜色为估算':'背面'):'左右拖动旋转'
 }
 function mount(){
  stage=$('#avatarStage')
  if(!stage)return
  if(!enabled)return
  try{
   if(!renderer){
    renderer=new THREE.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true})
    renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();fallback()})
    light()
   }
   stage.prepend(renderer.domElement)
   let start
   const el=renderer.domElement
   el.onpointerdown=e=>{el.setPointerCapture(e.pointerId);start=[angle,e.clientX,e.clientY,pan]}
   el.onpointermove=e=>{if(start){angle=start[0]+(e.clientX-start[1])*PI*2/stage.clientWidth;pan=bound(start[3]+(e.clientY-start[2])*188/(stage.clientHeight*zoom),-100,50);render()}}
   el.onpointerup=el.onpointercancel=()=>start=null
   resize()
  }catch{fallback()}
 }
 function fallback(){unavailable=true;enabled=false;clean();if($('#avatarStage')){fitting();toast('此设备的 3D 暂不可用，已切换到照片模式')}}
 function resize(){
  if(!enabled||!stage?.isConnected||!renderer)return
  const h=Math.min(1200,Math.max(760,stage.clientHeight*2))
  renderer.setSize(Math.round(h*stage.clientWidth/Math.max(1,stage.clientHeight)),h,false);render()
 }
 window.addEventListener('resize',resize)
 // Fill transparent texture margins with nearby fabric, never copy a front print to an unknown back.
 async function sample(src){
  const img=await load(src),c=canvas(384,512),ctx=c.getContext('2d')
  const source=copyRegion(img)
  const sc=source.getContext('2d')
  if(src===seeds[3].src){sc.clearRect(258,0,108,640);sc.clearRect(0,602,366,38)}
  if(src===seeds[1].src)sc.clearRect(0,411,44,144)
  if(src===seeds[5].src)sc.clearRect(0,0,640,125)
  if(src===seeds[6].src)sc.clearRect(0,0,116,506)
  const crop=trimAlpha(source)||source
  ctx.drawImage(crop,0,0,384,512)
  const pixels=ctx.getImageData(0,0,384,512),a=pixels.data
  let colors=[],valid=[],empty=[]
  const cnt=new Uint32Array(384),rows=new Uint32Array(512)
  for(let y=0;y<512;y++)for(let x=0;x<384;x++){
   if(a[(y*384+x)*4+3]>215){cnt[x]++;rows[y]++}
  }
  function edges(counts,limit){
   const l=counts.findIndex(n=>n>limit)
   let r=counts.length-1
   while(r>l&&counts[r]<=limit)r--
   return l<0?[0,counts.length-1]:[l,r]
  }
  const [left,right]=edges(cnt,88),[top,bottom]=edges(rows,68)
  for(let y=0;y<512;y++){
   let first=-1,last=-1
   for(let x=0;x<384;x++){
    let j=4*(384*y+x)
    if(a[j+3]>215){
     if(first<0)first=j
     last=j
     if(j%196===0)colors.push([a[j],a[j+1],a[j+2]])
    }else empty.push(j)
    a[j+3]=255
   }
   if(first>=0){valid.push(y);for(let j=384*y*4;j<first;j+=4)a.copyWithin(j,first,first+3)}
   else if(valid.length)a.copyWithin(1536*y,1536*(y-1),1536*y)
  }
  for(let y=0;y<valid[0];y++)a.copyWithin(1536*y,1536*valid[0],1536*(valid[0]+1))
  const rgb=colors.sort((a,b)=>a[1]-b[1])[colors.length>>1]||[208,156,150]
  for(const j of empty){a[j]=rgb[0];a[j+1]=rgb[1];a[j+2]=rgb[2]}
  ctx.putImageData(pixels,0,0)
  const original=copyRegion(c)
  if(right-left>12&&bottom-top>12)ctx.drawImage(original,left+2,top+1,right-left-4,bottom-top-2,0,0,384,512)
  const map=new THREE.CanvasTexture(c);map.colorSpace=THREE.SRGBColorSpace
  return {map,color:(rgb[0]<<16)+(rgb[1]<<8)+rgb[2]}
 }
 async function rebuild(){
  if(!enabled||!stage?.isConnected||!renderer)return
  loading=true;const token=++version,cloth=fit.layers.map(l=>get(l.id)).filter(Boolean)
  try{
   for(const i of cloth){
    const old=textures.get(i.id)
    if(old&&old.src===i.src&&old.back===i.back)continue
    const pair=await Promise.all([sample(i.src),i.back?sample(i.back):{}])
    if(token!==version){pair.forEach(v=>v.map?.dispose());return}
    old?.forEach(v=>v.map?.dispose())
    pair.src=i.src;pair.back=i.back;textures.set(i.id,pair)
   }
   if(token!==version)return
   for(const [id,pair] of textures)if(!cloth.some(i=>i.id===id)){pair.forEach(v=>v.map?.dispose());textures.delete(id)}
   release()
   figure=new THREE.Group();world.add(figure)
   build(cloth);loading=false;render()
  }catch(err){console.warn(err.message);fallback()}
 }

 function build(cloth){
  const T=THREE,{s,hips,p,knee,arm,chest,belt}=dimensions()
  const hip=hips/2,mid=belt/2,bust=chest/2,shoulder=s/2,w=p+(137-p)*.31,b=p+(137-p)*.68
  const skinColor=profile?.skin||0xf0bc9d
  function mat(color,map){return new T.MeshStandardMaterial({color:map?0xffffff:color,map:map||null,side:T.DoubleSide,roughness:.82})}
  const skin=mat(skinColor),hairMat=mat(0x472d2d),strand=mat(0x573532),dark=mat(0x382022),rose=mat(0xd76e76),base=mat(0xb2a4b7),white=mat(0xfff6ea)
  function mesh(g,m){const o=new T.Mesh(g,m);figure.add(o);return o}
  function oval(m,x,y,z,a,b,c,tilt=0){
   const o=mesh(new T.SphereGeometry(1,26,18),m)
   o.scale.set(a,b,c);o.position.set(x,y,z);o.rotation.z=tilt;return o
  }
  // Elliptical cross sections along a curved centerline. Each panel has its own UV orientation.
  function shell(m,rings,fold=0,uv=[0,1,0,1],head=false){
   for(let h=0;h<2;h++){
    const vertices=[],coords=[],index=[],n=fold?60:28
    const curve=[1,2,3,4].map(k=>new T.SplineCurve(rings.map(r=>new T.Vector2(r[0],r[k]||0))))
    const steps=(rings.length-1)*3
    for(let j=0;j<=steps;j++){
     const q=curve.map(c=>c.getPoint(j/steps)),y=q[0].x,rx=q[0].y,rz=q[1].y,cx=q[2].y,cz=q[3].y
     const v=(y-rings[0][0])/(rings[rings.length-1][0]-rings[0][0])
     for(let k=0;k<=n;k++){
      const a=PI*(k/n-.5+h),sa=Math.sin(a),ca=Math.cos(a)
      const dr=fold*Math.cos(16*a+.6*v)*Math.pow(Math.max(0,1-v),1.4)
      let x=cx+sa*(rx+dr),z=cz+ca*(rz+dr)
      if(head&&!h)z+=1.55*Math.exp(-x*x/1.1-Math.pow(y-155,2)/5)
      vertices.push(x,y,z)
      coords.push(uv[0]+(uv[1]-uv[0])*(.5+.5*Math.sin(PI*(k/n-.5))),uv[2]+v*(uv[3]-uv[2]))
      const i=j*(n+1)+k
      if(k<n&&j<steps)index.push(i,i+1,i+n+1,i+1,i+n+2,i+n+1)
     }
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));g.setAttribute('uv',new T.Float32BufferAttribute(coords,2));g.setIndex(index);g.computeVertexNormals()
    const normals=g.attributes.normal
    for(let j=0;j<=steps;j++)for(let k of [0,n]){
     const i=j*(n+1)+k;normals.setZ(i,0)
    }
    mesh(g,Array.isArray(m)?m[h]:m)
   }
  }
  function textile(i){
   const [f,r]=textures.get(i.id)
   return [mat(f.color,f.map),mat(f.color,r.map)]
  }
  const by=cat=>cloth.find(i=>i.cat===cat),dress=by(3),bottom=by(2),top=by(0),coat=by(1),shoes=by(4)
  const faceMap=face&&profile?.face
  shell(skin,[[132,6,5],[140,4.2,4.6],[149,4,4]])
  let front=skin
  if(faceMap){
   const c=canvas(256,340),ctx=c.getContext('2d')
   ctx.fillStyle='#'+skinColor.toString(16).padStart(6,'0');ctx.fillRect(0,0,256,340)
   ctx.drawImage(faceMap,0,59,256,265)
   const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace
   front=mat(0xffffff,map);front.userData.private=true
  }
  shell([front,skin],[[146,1,1,0,4],[147,3,4,0,3],[150,5.9,6.3,0,1.6],[155,7.5,8.1,0,.7],[160,7.8,8.25],[165,6,6],[167,.1,.1]],0,[0,1,0,1],true)
  if(!faceMap){
   for(let sign of [-1,1]){
    oval(dark,sign*3.05,156.6,8.31,.58,.93,.31)
    oval(white,sign*3.05-.12,156.94,8.61,.17,.16,.1)
    oval(hairMat,sign*3.15,158.75,7.88,1.4,.2,.26,-sign*.13)
    oval(rose,sign*4.15,154.25,7.58,.88,.35,.14)
   }
   oval(rose,0,151.65,8.91,1.25,.36,.22)
  }
  // Sculpted hair and earrings.
  oval(hairMat,0,160,-2,8.83,9.65,8.94)
  if(hair===1)oval(hairMat,0,143,-7,11,20,5.4)
  if(hair===2)oval(hairMat,0,166,-8,6.4,6.5,6)
  for(const sign of [-1,1]){
   oval(skin,7.5*sign,154.4,0,1.05,2.15,1.2)
   oval(white,7.8*sign,152,1,.66,.75,.66)
   oval(hairMat,sign*4,163,5.4,5.15,2.7,3,-sign*.6)
   if(hair!==2){
    oval(hairMat,sign*7.7,hair?148:155,-2,2.65,hair?15:8,5,-sign*.06)
    oval(strand,sign*7.65,157,3.7,.94,5.9,1.48,sign*.13)
   }
  }
  const legScale=bound(hips/33,.82,1.33),ankle=hip*.53,armX=Math.max(shoulder,hip)+3
  const trousers=bottom&&textile(bottom),feet=shoes?textile(shoes):[base,base]
  const skirt=bottom&&(/裙/.test(bottom.name))
  
  for(const sign of [-1,1]){
   const X=x=>sign*x
   const hand=137-arm
   const elbow=X(armX+1),wrist=X(armX+5)
   shell(skin,[[hand,1.7,2.2,wrist,3],[hand+6,2,2.4,wrist-sign,2],[hand+13,2.8,3,wrist-sign*2,0],[137-arm*.5,3.1,3.4,elbow,-1],[126,3.9,4.1,X(shoulder-1)],[134,4,4.8,X(shoulder-2)],[138,2.7,3,X(shoulder-3)],[139,.2,.2,X(shoulder-4)]])
   oval(skin,wrist,hand-3,3,1.85,4,2.63)
   for(let f=0;f<4;f++)oval(skin,wrist+sign*.15,hand-6.5,1.4+1.1*f,.67,2.8-Math.abs(f-1.5)*.5,.54)
   oval(skin,wrist-sign*1.1,hand-3,5.5,.7,2,.74,.35*sign)
   const x=X(ankle),l=legScale
   if(!trousers||skirt){
    shell(skin,[[4,2.65,3.3,x],[12,2.6,3.2,x],[knee*.68,4.6*l,5.1*l,x,-.7],[knee-4,3.99*l,4.22*l,x],[knee+2,4.3*l,4.8*l,x,1],[p-19,6.8*l,7.25*l,x],[p-6,7.85*l,8.1*l,X(hip*.48)],[p+1,7*l,7*l,X(hip*.46)]])
   }else{
    shell(trousers,[[6,6*l,6*l,x],[9,6.15*l,6*l,x],[knee-3,5.6*l,6*l,x],[knee+4,6*l,6.3*l,x],[p-12,7.9*l,8.8*l,X(hip*.49)],[p-2,8.6*l,9*l,X(hip*.48)]],0,sign>0?[.63,.96,.02,.76]:[.04,.37,.02,.76])
   }
   oval(feet[0],x,4,3,4.15,3.78,8.7).rotation.y=.12*sign
   oval(feet[1],x,3.65,-1.6,4.05,3.3,4.9)
   oval(white,x,1.4,3,4.36,1.3,9).rotation.y=.12*sign
  }
  // A permanent fitted base outfit is used in uncovered areas.
  function bodice(m,extra,dressMode=false){
   const width=extra,frontZ=depth
   const rings=[[w-2,mid+width,7.8*frontZ+width],[w+1,mid+width,7.7*frontZ+width],[b-4,bust*.95+width,9*frontZ+width,0,.5],[b+3,bust+width,10*frontZ+width,0,1],[134,shoulder-1+width,8*frontZ+width],[137,shoulder-2+width,6.8*frontZ+width],[140,7+width,5.6+width],[141,4.2,4.3]]
   shell(m,rings,0,[.21,.79,dressMode ? .68:.14,.995])
  }
  function sleeves(m,long,extra=0){
   for(let sign of [-1,1]){
    const low=long?138-arm:125
    const x=sign*(long?armX+5:shoulder),r=long?4:5.8
    const rings=[[low,r+extra,r+.5+extra,x,long?3:0],[low+2,r+.3+extra,r+.6+extra,x,long?3:0]]
    if(long)rings.push([137-arm*.5,5.3+extra,5.6+extra,sign*(armX+1),-1])
    rings.push([131,6.1+extra,6.5+extra,sign*(shoulder-1)],[136,5.7+extra,6+extra,sign*(shoulder-2)],[139,3.5+extra,4,sign*(shoulder-3)],[140,.4,.4,sign*(shoulder-4)])
    shell(m,rings,0,sign>0?[.826,.91,long?.09:.77,.94]:[.09,.17,long?.09:.77,.94])
   }
  }
  const garment=dress||top,upper=garment?textile(garment):base
  if(!coat)bodice(upper,dress ? .8 : top?2:.2,!!dress)
  if(garment&&!coat)sleeves(upper,!dress&&!/短袖|T恤|背心/.test(garment.name))
  if(dress||skirt){
   const hem=dress?p-36:p-42
   shell(dress?upper:trousers,[[hem,hip+12,21*depth],[hem+5,hip+11.4,20*depth],[p-1,hip+3,12.5*depth],[w-4,mid+2,9*depth],[w+1,mid+.9,8*depth]],1.42,[.03,.97,.02,dress ? .69:.99])
  }else{
   shell(trousers||base,[[p-(bottom?8:13),hip+.7,10*depth],[p,hip+1,10.85*depth],[w-2,mid+1,8.3*depth],[w+1,mid+.25,7.8*depth]],0,[.05,.95,.7,1])
   if(top&&!coat)shell(upper,[[p+1,hip+1.9,11.9*depth],[w,mid+2,7.8*depth+2]],0,[.2,.8,0,.15])
  }
  if(coat){
   const m=textile(coat),long=coat.id==='s1'||/长|大衣|风衣/.test(coat.name)
   bodice(m,3.4);sleeves(m,true,1)
   shell(m,[[long?p-28:p-3,hip+(long?11:5),depth*(long?21:15)],[p+1,hip+5,14.5*depth],[w,mid+3.4,7.8*depth+3.4]],.45,[.19,.81,0,.32])
  }
  if(by(5)){
   const m=textile(by(5)),x=armX+6,y=137-arm-15
   shell(m,[[y,9,3,x,6],[y+1,10,4,x,6],[y+15,9.6,3.6,x,6]],0,[.02,.98,.02,.65])
   const handle=mesh(new T.TorusGeometry(5,.6,8,32,PI),m[0]);handle.position.set(x,y+15,6)
  }
  if(by(6)){const m=textile(by(6));shell(m,[[159,9.7,9.6],[164,9,9],[168,6,7],[170,.1,.1]])}
 }

 function controls(){
  return '<div class="seg views">'+btn('f:volume','3D 人像','',enabled?'on':'')+btn('f:flat','照片叠穿','',enabled?'':'on')+'</div>'+
  (enabled?'<div id="avatarStage"><div id="sideNote"></div><button class="expand" data-act="f:expand">看大图</button><div id="directions">'+btn('f:front','正面')+btn('f:side','侧面')+btn('f:back','背面')+'</div></div>':'')
 }
 function update(){
  if(!enabled||!stage?.isConnected)return
  $('#fitState').textContent=portraitJob||fit.info.startsWith('正在本机')?'正在本机识别照片…':job?'正在本机拟合轮廓…':profile?(profile.refined?'已按关节和轮廓生成':'已按关节比例生成')+' · 侧面厚度为估算':fit.person?'未识别全身，暂用示意人形，请换正面站姿照':'示意人形 · 选正面全身照生成你的模型'
  $('#fitSliders').innerHTML=[['放大','zoom',1,1.85,zoom],['腰宽','waist',.72,1.28,waist],['厚度','depth',.78,1.23,depth]].map(([name,k,min,max,v])=>'<label>'+name+'<input aria-label="'+name+'" type="range" step=".01" min="'+min+'" max="'+max+'" value="'+v+'" data-field="'+k+'"></label>').join('')
  $('#fitSliders').oninput=e=>{
   const v=+e.target.value,k=e.target.dataset.field
   if(k==='zoom'){zoom=v;pan=0;render();return}
   if(k==='waist')waist=v;else depth=v
   rebuild()
  }
  $('.fitActions').innerHTML=btn('f:normal','复位')+btn('f:hair',['短发','长发','盘发'][hair])+(profile?.face?btn('f:mask',face?'隐藏面部':'显示面部'):'')+btn('f:off','脱下')+btn('f:clear','清空')
  rebuild()
 }
 function handle(id){
  switch(id){
   case 'modelFile':confirmModel();return true
   case 'glb':if(!figure||loading){toast('请等人像加载完成');return true}saveFile(glb()).catch(()=>toast('无法保存，请在 Safari 中重试'));return true
   case 'flat':case 'volume':
    if(id==='volume'&&unavailable){toast('当前浏览器未开启 3D，请使用 Safari');return true}
    enabled=id==='volume';clean();fitting();return true
   case 'front':case 'side':case 'back':angle={front:0,side:PI/2,back:PI}[id];render();return true
   case 'hair':hair=(hair+1)%3;break
   case 'mask':face=!face;break
   case 'expand':{const expanded=stage.classList.toggle('enlarged');stage.querySelector('.expand').textContent=expanded?'收起':'看大图';document.body.classList.toggle('largeView',expanded);resize();return true}
   case 'normal':pan=0;waist=depth=zoom=1;angle=.19;break
   default:return false
  }
  update();return true
 }
 // Write the current meshes and baked textures as a self-contained glTF 2.0 file.
 function glb(){
  const doc={asset:{version:'2.0',generator:'Yijian'},scene:0,scenes:[{nodes:[0]}],nodes:[],meshes:[],materials:[],accessors:[],bufferViews:[],buffers:[]}
  const scale=fit.ht/17000,root={name:'Yijian',scale:[scale,scale,scale],children:[]}
  doc.nodes.push(root)
  let offset=0
  const chunks=[],materials=new Map()
  function block(arr){
   const pad=(4-arr.byteLength%4)%4
   chunks.push(arr,new Uint8Array(pad))
   const view={buffer:0,byteOffset:offset,byteLength:arr.byteLength}
   offset+=arr.byteLength+pad
   return doc.bufferViews.push(view)-1
  }
  function accessor(attr,position=false){
   const v=attr.array
   const acc={bufferView:block(v),count:attr.count,componentType:v instanceof Float32Array?5126:v instanceof Uint16Array?5123:5125,type:['','SCALAR','VEC2','VEC3'][attr.itemSize]}
   doc.bufferViews[acc.bufferView].target=attr.itemSize===1?34963:34962; if(position){
    const box=new THREE.Box3().setFromBufferAttribute(attr)
    acc.min=box.min.toArray();acc.max=box.max.toArray()
   }
   return doc.accessors.push(acc)-1
  }
  function material(m){
   if(materials.has(m))return materials.get(m)
   const props={metallicFactor:0,roughnessFactor:.82,baseColorFactor:[...m.color.toArray(),1]}
   if(m.map){
    const img=m.map.image, encoded=atob(img.toDataURL('image/png').split(',')[1])
    doc.images=doc.images||[];doc.textures=doc.textures||[]
    const source=doc.images.push({mimeType:'image/png',bufferView:block(Uint8Array.from(encoded,c=>c.charCodeAt(0)))})-1
    props.baseColorTexture={index:doc.textures.push({source})-1}
   }
   const index=doc.materials.push({doubleSided:true,pbrMetallicRoughness:props})-1
   materials.set(m,index);return index
  }
  for(const obj of figure.children){
   const g=obj.geometry,a=g.attributes,uv=a.uv.clone()
   for(let i=0;i<uv.count;i++)uv.setY(i,1-uv.getY(i))
   const n=a.normal.clone()
   for(let i=0;i<n.count;i++){
    const v=new THREE.Vector3().fromBufferAttribute(n,i)
    if(!v.lengthSq())v.set(0,1,0)
    v.normalize();n.setXYZ(i,v.x,v.y,v.z)
   }
   const attributes={POSITION:accessor(a.position,true),NORMAL:accessor(n),TEXCOORD_0:accessor(uv)}
   const mesh=doc.meshes.push({primitives:[{attributes,indices:accessor(g.index),material:material(obj.material)}]})-1
   obj.updateMatrix()
   root.children.push(doc.nodes.push(obj.matrix.equals(new THREE.Matrix4())?{mesh}:{mesh,matrix:obj.matrix.toArray()})-1)
  }
  doc.buffers.push({byteLength:offset})
  const json=new TextEncoder().encode(JSON.stringify(doc)),length=Math.ceil(json.length/4)*4
  const header=new Uint32Array([0x46546c67,2,28+length+offset,length,0x4e4f534a])
  const bin=new Uint32Array([offset,0x004e4942])
  return new File([header,json,new Uint8Array(length-json.length).fill(32),bin,...chunks],'衣间-我的穿搭.glb',{type:'model/gltf-binary'})
 }
 function confirmModel(){
  if(!figure||loading)return toast('正在准备模型，请稍后再试')
  const faceIncluded=!!(face&&profile?.face)
  modal('导出 3D 模型','<p class="installNote">GLB 文件含当前身形、衣物正背面贴图'+(faceIncluded?'和面部贴图。可先点「隐藏面部」再导出':'，不含面部照片')+'。仅在你点击保存时生成。</p><p class="sub">在 iPhone 上可选择「存储到文件」，用支持 GLB 的三维查看器打开。模型仅供个人非商业使用。</p><div class="pair">'+btn('close','取消')+btn('f:glb','保存 GLB','','primary')+'</div>')
 }


 function snapshot(){
  if(!figure||!renderer||!enabled||loading)return null
  render()
  const c=canvas(renderer.domElement.width,renderer.domElement.height),ctx=c.getContext('2d')
  const g=ctx.createLinearGradient(0,0,0,c.height)
  g.addColorStop(0,'#fff9f4');g.addColorStop(1,'#f5dfdf')
  ctx.fillStyle=g;ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(renderer.domElement,0,0)
  return c
 }
 return {stop,estimate,clean,controls,mount,update,handle,snapshot,get active(){return enabled},get personalized(){return !!profile}}
})()
