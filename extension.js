// Hinged doors reveal a non-interactive copy of the current wardrobe.
function welcome(){
 const gate=document.createElement('div')
 gate.id='welcome'
 const bow='<svg class="bow" viewBox="0 0 132 85" fill="#e68399" stroke="#be607b" stroke-width="1.2" stroke-linejoin="round"><path d="M65 29Q58 60 29 65L43 70 46 82Q65 66 66 35Q72 68 93 81L94 68 108 61Q83 59 69 29Z"/><path d="M64 26Q12 -11 9 12Q-6 66 61 35M69 26Q122 -11 123 12Q139 66 70 35"/><path fill="#b54d69" d="M61 31Q9 16 10 37Q16 54 61 31M71 31Q122 14 123 37Q114 52 71 31"/><path fill="none" stroke="#ffc6cf" stroke-width="4" d="M10 23Q12 -7 50 19M81 19Q123 -7 121 23"/><rect x="55" y="19" width="22" height="23" rx="8" fill="#fdaabb"/></svg>'
 const leaf=side=>'<div class="wing '+side+'"><i class="inlay"></i><i class="inlay basepanel"></i><span class="handle"></span>'+(side==='left'?'<i class="pendant"><img alt="" src="cat.svg"></i>':'')+'</div>'
 gate.innerHTML='<button type="button" id="unlock" aria-label="打开衣橱"><span class="brand">衣 间</span><span class="byline">MY LITTLE CLOSET</span><div class="cabinet"><i class="mat"></i><div class="sill"></div><div class="behind">'+closet().replace(/<button[^>]*>/g,'<div class="slot">').replace(/<\/button>/g,'</div>')+'</div>'+leaf('left')+leaf('right')+'<div class="cornice">'+bow+'</div><i class="star a"></i><i class="star b"></i><i class="star c"></i></div><span class="openhint">轻触打开衣橱 <em>♡</em></span></button>'
 // Nested controls are inert decoration, never duplicate their actions.
 const button=gate.firstElementChild
 document.body.append(gate)
 document.body.classList.add('locked')
 const hidden=[document.querySelector('header'),app]
 hidden.forEach(n=>{n.inert=true;n.setAttribute('aria-hidden','true')})
 button.focus({preventScroll:true})
 button.onclick=()=>{
  if(gate.classList.contains('swing'))return
  gate.classList.add('swing')
  setTimeout(()=>{
   gate.remove();document.body.classList.remove('locked')
   hidden.forEach(n=>{n.inert=false;n.removeAttribute('aria-hidden')})
   showGuide()
  },matchMedia('(prefers-reduced-motion: reduce)').matches?10:1050)
 }
}
let secondPic,cutter,portraitJob,parts=[],sourcePic,pairMode=false,currentPart=0,verticalSplit=false,splitAt=.5
function stopCut(){
 if(cutter)cutter.terminate()
 cutter=null
}
function copyRegion(src,x=0,y=0,w=src.width,h=src.height){
 const out=canvas(w,h)
 out.getContext('2d').drawImage(src,x,y,w,h,0,0,w,h)
 return out
}
function trimAlpha(c){
 let w=c.width,h=c.height,buf=c.getContext('2d').getImageData(0,0,w,h).data,l=w,t=h,r=-1,b=-1
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
 if(buf[(y*w+x)*4+3]>35){l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y)}
 }
 return r-l>4&&b-t>4?copyRegion(c,l,t,r-l+1,b-t+1):null
}
async function readPhoto(f,f2){
 if(!f)return
 const url=URL.createObjectURL(f),url2=f2?URL.createObjectURL(f2):null,seq=++uploadSeq
 stopCut()
 try{
 const im=await load(url);if(seq!==uploadSeq)return
 secondPic=null;pairMode=!!url2
 if(url2){
 const im2=await load(url2);if(seq!==uploadSeq)return
 const k=Math.min(1,1250/Math.max(im2.width,im2.height))
 secondPic=canvas(Math.max(1,Math.round(k*im2.width)),Math.max(1,Math.round(k*im2.height)))
 secondPic.getContext('2d').drawImage(im2,0,0,secondPic.width,secondPic.height)
 $('#cat').value=0;$('#cat2').value=2
 }
 const scale=Math.min(1,1250/Math.max(im.width,im.height))
 sourcePic=canvas(Math.max(1,Math.round(im.width*scale)),Math.max(1,Math.round(im.height*scale)))
 sourcePic.getContext('2d').drawImage(im,0,0,sourcePic.width,sourcePic.height)
 currentPart=0;parts=[];splitAt=.5;verticalSplit=false
 $('#matte').hidden=false
 $('#matte').innerHTML=(edit?'':secondPic?'<p class="sub">已选两张，点上方预览可单独修边。下方可分别选择分类。</p>':'<div class="seg splitmode">'+btn('singlePic','单件','','on')+btn('pairPic','一图两件')+'</div>')+
 '<div id="divider" hidden><div class="bar">'+btn('axis','上下摆放 ⇄','','secondary small')+'<small>调节分隔线，尽量避开衣物</small></div><div class="splitpic"><canvas id="halves"></canvas></div><input type="range" id="position" aria-label="分隔位置" min="15" max="85" value="50">'+btn('splitNow','按分隔线重新抠图','','secondary wide')+'</div>'+
 '<div class="seg splitmode" id="cutModes">'+btn('aiCut','智能抠图')+btn('flatCut','纯色背景')+btn('rawCut','原图')+btn('retouch','修边')+'</div><small id="processing" role="status"></small><input type="range" id="strength" aria-label="去背景强度" min="8" max="110" value="39" hidden>'
 const divider=$('#halves')
 function slide(e){
 const rect=divider.getBoundingClientRect()
 $('#position').value=100*(verticalSplit?(e.clientX-rect.left)/rect.width:(e.clientY-rect.top)/rect.height)
 $('#position').oninput({target:$('#position')})
 }
 divider.onpointerdown=e=>{divider.setPointerCapture(e.pointerId);slide(e)}
 divider.onpointermove=e=>{if(divider.hasPointerCapture(e.pointerId))slide(e)}
 $('#position').oninput=e=>{splitAt=e.target.value/100;drawSplit();$('#processing').textContent='请点「按分隔线重新抠图」应用调整';$('#submitPhoto').disabled=true}
 $('#strength').oninput=()=>applyCut('flat')
 splitPhoto()
 }catch(err){if(seq===uploadSeq)toast('无法读取，请改用 JPG 或 PNG 照片')}finally{URL.revokeObjectURL(url);if(url2)URL.revokeObjectURL(url2)}
}
function drawSplit(){
 const c=$('#halves'),s=sourcePic
 c.width=s.width;c.height=s.height
 const ctx=c.getContext('2d');ctx.drawImage(s,0,0)
 ctx.lineWidth=Math.max(s.width,s.height)/70
 ctx.fillStyle='#ff548344'
 ctx.fillRect(0,0,c.width*(verticalSplit?splitAt:1),c.height*(verticalSplit?1:splitAt))
 ctx.beginPath()
 if(verticalSplit){ctx.moveTo(c.width*splitAt,0);ctx.lineTo(c.width*splitAt,c.height)}
 else{ctx.moveTo(0,c.height*splitAt);ctx.lineTo(c.width,c.height*splitAt)}
 ctx.strokeStyle='#aa264d';ctx.stroke();ctx.setLineDash([ctx.lineWidth,ctx.lineWidth]);ctx.strokeStyle='white';ctx.stroke()
}
function splitPhoto(){
 stopCut()
 let c=sourcePic,w=c.width,h=c.height,x=Math.round(w*splitAt),y=Math.round(h*splitAt)
 const inputs=secondPic?[c,secondPic]:!pairMode?[c]:verticalSplit?[copyRegion(c,0,0,x,h),copyRegion(c,x,0,w-x,h)]:[copyRegion(c,0,0,w,y),copyRegion(c,0,y,w,h-y)]
 if(pairMode&&!secondPic){document.querySelector('[data-act="axis"]').textContent=verticalSplit?'左右摆放 ⇄':'上下摆放 ⇄';drawSplit()}
 parts=inputs.map(src=>({src,out:src,kind:'raw',pending:true}))
 currentPart=0
 $('#divider').hidden=!pairMode||!!secondPic
 $('#secondForm').hidden=!pairMode
 $('#submitPhoto').disabled=false
 $('#submitPhoto').lastChild.textContent=pairMode?'两件一起入库':edit?'保存修改':'挂进衣橱'
 showParts()
 inferCut()
}
function showParts(){
 $('#preview').innerHTML=parts.map((p,j)=>btn('selectPart:'+j,'<img class="preview" alt="单品预览" src="'+p.out.toDataURL('image/png')+'">'+(pairMode?'<span>'+(j?'第 2 件':'第 1 件')+'</span>':''),'','part '+(pairMode&&j===currentPart?'on':''),'选择第'+(j+1)+'件')).join('')
 const part=parts[currentPart]
 $('#strength').hidden=part.kind!=='flat'
 $('#strength').value=part.strength||39
 for(const b of document.querySelectorAll('#cutModes button'))b.classList.toggle('on',b.dataset.act===part.kind+'Cut')
 $('#processing').textContent=part.pending?'正在本机抠图… 首次需下载约 15 MB 模型，可先用原图。':part.info||'可点「修边」擦除背景，或恢复衣物细节。'
}
function inferCut(){
 let job;try{job=cutter=new Worker('./vision.js?v=2')}catch{for(const p of parts){p.pending=false;p.info='当前浏览器不支持自动抠图，请使用手动修边'}return showParts()}
 const fail=()=>{
 if(cutter!==job)return
 stopCut()
 for(const p of parts)if(p.pending){p.pending=false;p.info='抠图暂不可用，已保留原图。可用纯色模式、手动修边或联网重试。'}
 showParts()
 }
 job.onerror=fail
 job.onmessage=({data:d})=>{
 if(job!==cutter)return
 if(d.error)return fail()
 const p=parts[d.i]
 p.alpha=d.alpha
 if(p.pending){
 const m=canvas(320,320),ctx=m.getContext('2d'),im=ctx.createImageData(320,320)
 for(let i=0;i<d.alpha.length;i++)im.data[4*i+3]=Math.max(0,(d.alpha[i]-38)*1.45)
 ctx.putImageData(im,0,0)
 let out=copyRegion(p.src),dest=out.getContext('2d')
 dest.globalCompositeOperation='destination-in';dest.drawImage(m,0,0,out.width,out.height)
 p.smart=trimAlpha(out)?out:p.src;p.pending=false;p.out=p.smart;p.kind='ai'
 if(p.smart===p.src)p.info='未检测到清晰轮廓，已保留原图。'
 showParts()
 }
 if(d.i===parts.length-1)stopCut()
 }
 job.postMessage({images:parts.map(p=>{const c=canvas(320,320),ctx=c.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,320,320);ctx.drawImage(p.src,0,0,320,320);return ctx.getImageData(0,0,320,320).data})})
 setTimeout(fail,90000)
}
function applyCut(kind){
 const p=parts[currentPart];p.info=''
 if(kind==='ai'&&!p.smart){p.pending=true;stopCut();inferCut();return showParts()}
 p.pending=false;p.kind=kind
 if(kind==='flat'){p.strength=+$('#strength').value;p.out=cutout(p.src.getContext('2d'),p.strength,true)}
 else p.out=kind==='raw'?p.src:p.smart
 showParts()
}
function touchup(){
 const p=parts[currentPart];p.pending=false
 const box=document.createElement('div')
 box.className='retouch'
 box.innerHTML='<div class="bar"><b>手动修边</b>'+btn('cancelBrush','取消')+'</div><div class="seg splitmode">'+btn('eraseBrush','擦除','','on')+btn('restoreBrush','恢复')+btn('undoBrush','撤销')+'</div><small>笔刷大小</small><input aria-label="笔刷大小" type="range" min="4" max="45" value="15">'+btn('doneBrush','完成修边','','primary wide')
 const work=copyRegion(p.out),ctx=work.getContext('2d')
 box.insertBefore(work,box.children[1])
 sheet.append(box);sheet.scrollTop=0;sheet.classList.add('brushing')
 let restoring=false,last=null,undo=[]
 function stroke(e){
 const r=work.getBoundingClientRect(),scale=work.width/r.width,x=(e.clientX-r.left)*scale,y=(e.clientY-r.top)*scale
 ctx.save();ctx.beginPath();ctx.lineCap='round';ctx.lineWidth=scale*box.querySelector('input').value
 ctx.globalCompositeOperation=restoring?'source-over':'destination-out'
 ctx.strokeStyle=restoring?ctx.createPattern(p.src,'no-repeat'):'#000'
 ctx.moveTo(last?last.x:x-.01,last?last.y:y);ctx.lineTo(x,y);ctx.stroke();ctx.restore();last={x,y}
 }
 work.onpointerdown=e=>{work.setPointerCapture(e.pointerId);undo.push(copyRegion(work));if(undo.length>4)undo.shift();last=null;stroke(e)}
 work.onpointermove=e=>{if(last)stroke(e)}
 work.onpointercancel=work.onpointerup=()=>last=null
 box.onclick=e=>{
 const a=e.target.closest('button')?.dataset.act
 if(a==='undoBrush'&&undo.length){ctx.clearRect(0,0,work.width,work.height);ctx.drawImage(undo.pop(),0,0)}
 if(a==='eraseBrush'||a==='restoreBrush'){restoring=a==='restoreBrush';box.querySelectorAll('.seg button').forEach(b=>b.classList.toggle('on',b.dataset.act===a))}
 if(a==='cancelBrush'||a==='doneBrush'){
 if(a==='doneBrush'){if(!trimAlpha(work))return toast('请保留衣物');p.out=work;p.kind='custom';p.info='已修边'}
 box.remove();sheet.classList.remove('brushing');showParts()
 }
 }
}
function savePieces(){
 if(parts.some(p=>p.pending))return toast('抠图中，想直接保存可先点「原图」')
 const outputs=parts.map(p=>trimAlpha(p.out))
 if(outputs.some(c=>!c))return toast('未找到衣物，请保留原图或重新调整')
 const items=outputs.map((c,j)=>{
 const cat=+$(j?'#cat2':'#cat').value,name=$(j?'#name2':'#name').value.trim()||'我的'+tabs[cat]
 return {cat,name,back:Backs.src(j),src:c.toDataURL('image/webp',.93)}
 })
 if(edit)Object.assign(edit,items[0],{model:null})
 else data.items.unshift(...items.map(i=>({...i,id:uuid()})))
 persist();filter=-1;query='';go(mode==='studio'?'studio':mode==='fit'?'fit':'home')
 if(db)toast(edit?'单品已更新':items.length+' 件衣物已入库')
}

// The portrait and measurements never enter the wardrobe database or backups.
const fit={person:null,ht:165,wt:53,hip:0,shoulder:0,layers:[],active:null,ready:false,auto:null,info:''}
function resetFit(){
 if(portraitJob)portraitJob.terminate()
 portraitJob=null
 Object.assign(fit,{person:null,auto:null,ready:false,layers:[],active:null,info:'',ht:165,wt:53,hip:0,shoulder:0})
}
const bound=(x,a,b)=>Math.min(b,Math.max(a,x))
function shape(){
 const k=bound(Math.sqrt(fit.wt/53)*165/fit.ht,.72,1.48)
 const shoulder=fit.shoulder?fit.shoulder*820/fit.ht:178*(.48+.52*k)
 const hips=fit.hip?fit.hip*820/fit.ht*.35:164*k
 return {x:300,y:190,mid:300,h:418,feet:300,end:814,shoulder,hips}
}
function sketch(ctx){
 const {shoulder:s,hips:h}=shape(),a=s/2,b=h/2
 ctx.save();ctx.translate(300,0)
 const gradient=(x,w,c1,c2,c3)=>{let g=ctx.createLinearGradient(x,0,x+w,0);g.addColorStop(0,c1);g.addColorStop(.58,c2);g.addColorStop(1,c3);return g}
 const body=gradient(-75,150,'#d69980','#ffdfc6','#e3a98e'),hair=gradient(-78,147,'#452832','#714038','#36212a')
 function draw(color,d){ctx.fillStyle=color;ctx.fill(new Path2D(d))}
 ctx.fillStyle='#98475321';ctx.beginPath();ctx.ellipse(0,852,155,15,0,0,7);ctx.fill()
 draw(hair,'M-54 99C-76 2 70 5 56 110Q47 151 84 230Q49 261 0 236Q-47 260 -84 233Q-53 155 -54 99')
 for(const sign of [-1,1]){
 ctx.save();ctx.scale(sign,1)
 const leg=gradient(6,b,'#c68774','#ffdfc4','#de9c83')
 draw(leg,`M4 420H${b-3} Q${b+8} 494 63 601 C59 626 82 633 53 769 L50 817 Q63 843 67 848 Q65 857 30 851 L28 812 C37 719 2 681 18 618 Q8 534 4 420`)
 draw(gradient(a-24,55,'#ce8973','#ffdfc4','#e7a78c'),`M${a-30} 188 Q${a+9} 163 ${a+14} 215 L${a+27} 334 L${a+39} 447 Q${a+57} 494 ${a+34} 503 L${a+19} 457 Q${a-4} 386 ${a-6} 342 L${a-30} 242Z`)
 draw('#a85a52','M28 821 Q44 836 54 820 L68 847 Q70 858 28 854Z')
 ctx.restore()
 }
 draw(body,`M-18 128H18L20 161L${a-4} 186L34 234H-34L-${a-4} 186L-20 161Z`)
 const cloth=gradient(-b,b*2,'#aca2b1','#e5dee3','#a795a8')
 if(fit.layers.some(l=>get(l.id)?.cat===3))draw(body,`M-44 169H44L41 315L47 434H-47L-41 315Z`)
 else draw(cloth,`M-41 169Q0 211 41 169L${a-6} 186Q${a-30} 205 ${a-16} 254L${b*.68} 321Q${b+6} 384 ${b+4} 416L${b} 498H7L0 440L-7 498H-${b}L-${b+4} 416Q-${b+6} 384 -${b*.68} 321L-${a-16} 254Q-${a-30} 205 -${a-6} 186Z`)
 draw(body,'M-45 93 Q-49 44 2 46Q49 44 45 99Q41 143 0 152Q-43 139 -45 93')
 draw(hair,'M-50 112Q-76 35 0 32Q72 37 51 121Q42 84 10 62Q-12 92 -50 94')
 for(let x of [-20,20]){
 ctx.fillStyle='#57312d';ctx.beginPath();ctx.ellipse(x,104,3,4,0,0,7);ctx.fill()
 ctx.fillStyle='#ec9a8866';ctx.beginPath();ctx.ellipse(x*1.2,115,10,5,0,0,7);ctx.fill()
 }
 draw('#b15356','M-10 128Q0 132 10 128Q0 139 -10 128')
 ctx.restore()
}
function layerFor(i){
 const {x,y,mid,h,feet,end,shoulder:s,hips:b}=fit.auto||shape(),t=h-y,L=end-h
 const [cx,top,w,height]=[
 [x,y-.13*t,1.52*s,1.2*t],[x,y-.15*t,Math.max(s*1.58,b*1.45),i.id==='s1'?1.92*t:1.32*t],
 [mid,h-.32*t,b*1.16,L+.32*t],[(x+mid)/2,y-.11*t,Math.max(s*1.64,b*1.83),1.96*t],
 [feet,end-.075*L,b*1.2,L*.19],[mid+b*.88,h-.47*t,s*.74,t*.66],[x,y-.68*t,s*.69,.38*t]
 ][i.cat]
 return {id:i.id,x:cx,y:top+height/2,w,height,angle:0}
}
function refit(){
 fit.layers=fit.layers.filter(l=>get(l.id)).map(l=>layerFor(get(l.id)))
 updateFit()
}
function fitWear(i,force=false){
 let old=fit.layers.find(l=>l.id===i.id)
 if(old&&!force){fit.layers=fit.layers.filter(l=>l!==old);fit.active=fit.layers[fit.layers.length-1]?.id||null}
 else{
 const cats=i.cat===3?[0,2,3]:[0,2].includes(i.cat)?[3,i.cat]:[i.cat]
 fit.layers=fit.layers.filter(l=>!cats.includes(get(l.id).cat))
 fit.layers.push(layerFor(i));fit.active=i.id
 fit.layers.sort((a,b)=>[2,3,1,2,4,5,6][get(a.id).cat]-[2,3,1,2,4,5,6][get(b.id).cat])
 }
 updateFit()
}
function fitting(){
 fit.layers=fit.layers.filter(l=>visible().includes(get(l.id)))
 if(!fit.ready){
 fit.ready=true
 const first=visible().find(i=>i.cat===3)||visible()[0]
 if(first){fit.layers=[layerFor(first)];fit.active=first.id}
 }
 app.innerHTML='<div id="fitting"><section><div class="bar title"><h1>试衣间</h1>'+btn('f:photo',fit.person?'换照片':'选全身照','add','secondary')+btn('f:body','身形参数','','secondary')+'</div><input id="portrait" type="file" accept="image/*">'+Avatar.controls()+'<canvas id="mirror" width="600" height="900" aria-label="试衣预览，可拖动单品"></canvas><small class="fitnote" id="fitState" role="status"></small></section><section><div class="panel"><div class="fitActions">'+btn('f:reset','复位')+btn('f:up','置顶')+btn('f:off','脱下')+btn('f:clear','清空')+'</div><div id="fitSliders"></div></div><div class="picker" id="railFit"></div><div class="pair">'+btn('f:pull','试穿搭配','','secondary')+btn('f:export','保存试衣图','share','primary')+'</div>'+(Avatar.active?btn('f:modelFile','导出 3D 模型 · GLB','','wide secondary small'):'')+'<p class="sub fitnote">请拍单人正面全身照，双手稍离身体，拍全头和脚。正脸清楚时会使用面部贴图。照片与参数只在本页使用，刷新即清除。服装版型与背面形状为估算，双面图案可在编辑单品时添加。</p><div class="bar">'+btn('f:forget','清除照片与参数','','red small')+btn('f:toStudio','去穿搭台','studio','secondary')+'</div></section></div>'
 $('#portrait').onchange=e=>{const f=e.target.files[0];e.target.value='';if(f)portrait(f)}
 const m=$('#mirror')
 const rail=$('#railFit');rail.parentNode.prepend(rail)
 Avatar.mount()
 function pt(e){let r=m.getBoundingClientRect();return [(e.clientX-r.left)*600/r.width,(e.clientY-r.top)*900/r.height]}
 let moving
 m.onpointerdown=e=>{
 const [x,y]=pt(e)
 let l=fit.layers.slice().reverse().find(l=>Math.abs(x-l.x)<l.w/2&&Math.abs(y-l.y)<l.height/2)
 if(!l)return
 fit.active=l.id;moving={l,x:x-l.x,y:y-l.y};m.setPointerCapture(e.pointerId);updateFit()
 }
 m.onpointermove=e=>{
 if(!moving)return
 const [x,y]=pt(e);moving.l.x=bound(x-moving.x,0,600);moving.l.y=bound(y-moving.y,0,900);paint()
 }
 m.onpointerup=m.onpointercancel=()=>moving=null
 updateFit()
}
function updateFit(){
 if(!$('#mirror'))return
 $('#fitState').textContent=fit.info||(fit.person?'拖动单品调整位置':'身形示意 · 可拖动衣物，或选自己的全身照')
 const l=fit.layers.find(l=>l.id===fit.active)||fit.layers[fit.layers.length-1]
 fit.active=l?.id||null
 const rail=$('#railFit'),scroll=rail.scrollLeft
 rail.innerHTML=btn('add','','plus','','添加衣物')+visible().map(i=>btn('f:'+i.id,pic(i),'',fit.layers.some(l=>l.id===i.id)?'on':'',i.name)).join('')
 rail.scrollLeft=scroll;rail.querySelectorAll('button').forEach(b=>{if(l&&b.dataset.act==='f:'+l.id)b.style.boxShadow='inset 0 0 0 2px #b44664'})
 if(Avatar.active)return Avatar.update()
 $('.fitActions').innerHTML=btn('f:reset','复位')+btn('f:up','置顶')+btn('f:off','脱下')+btn('f:clear','清空')
 $('#fitSliders').innerHTML=l?['宽度','长度','旋转'].map((t,j)=>'<label>'+t+'<input type="range" data-field="'+['w','height','angle'][j]+'" value="'+[l.w,l.height,l.angle][j]+'" min="'+[20,20,-90][j]+'" max="'+[750,950,90][j]+'"></label>').join(''):'<small>从下方选择衣物，也可以试穿穿搭台上的组合。</small>'
 $('#fitSliders').oninput=e=>{l[e.target.dataset.field]=+e.target.value;paint()}
 paint()
}
const drawn=new Map()
function paint(exporting=false){
 const m=exporting?canvas(600,900):$('#mirror')
 if(!m)return
 const ctx=m.getContext('2d'),g=ctx.createLinearGradient(0,0,0,900)
 g.addColorStop(0,'#fff8f5');g.addColorStop(1,'#f1dbd8');ctx.fillStyle=g;ctx.fillRect(0,0,600,900)
 if(fit.person)ctx.drawImage(fit.person,0,0)
 else sketch(ctx)
 for(const id of drawn.keys())if(!fit.layers.some(l=>l.id===id))drawn.delete(id)
 for(const l of fit.layers){
 const i=get(l.id);if(!i)continue
 let cached=drawn.get(i.id)
 if(!cached||cached.src!==i.src){
 const obj={src:i.src};drawn.set(i.id,obj)
 load(i.src).then(im=>{
 const c=copyRegion(im)
 const d=c.getContext('2d')
 if(i.src===seeds[3].src)d.clearRect(c.width*.82,0,c.width,c.height)
 if(i.src===seeds[5].src)d.clearRect(0,0,c.width,c.height*.12)
 if(i.src===seeds[6].src)d.clearRect(0,0,c.width*.18,c.height)
 obj.img=trimAlpha(c)||c;paint()
 }).catch(()=>toast('无法载入这件单品'))
 }
 }
 for(const l of fit.layers){
 const im=drawn.get(l.id)?.img
 if(!im){if(exporting)return null;continue}
 ctx.save();ctx.translate(l.x,l.y);ctx.rotate(l.angle*Math.PI/180)
 ctx.shadowColor='#50273438';ctx.shadowBlur=5;ctx.shadowOffsetY=4
 ctx.drawImage(im,-l.w/2,-l.height/2,l.w,l.height);ctx.restore()
 }
 return m
}
let portraitSeq=0
async function portrait(file){
 const seq=++portraitSeq
 const url=URL.createObjectURL(file)
 if(portraitJob)portraitJob.terminate()
 portraitJob=null
 try{
 const im=await load(url)
 if(seq!==portraitSeq||!$('#mirror'))return
 const scale=Math.min(600/im.width,900/im.height)
 const c=canvas(600,900),ctx=c.getContext('2d')
 ctx.drawImage(im,(600-im.width*scale)/2,(900-im.height*scale)/2,im.width*scale,im.height*scale)
 Avatar.stop();fit.person=c;fit.auto=null;fit.info='正在本机识别人体位置，首次需下载约 6 MB…';refit()
 const small=canvas(192,192),s=small.getContext('2d')
 s.drawImage(c,32,0,128,192)
 const rgba=s.getImageData(0,0,192,192).data,input=new Int32Array(192*192*3)
 for(let i=0;i<input.length;i++)input[i]=rgba[Math.floor(i/3)*4+i%3]
 const job=portraitJob=new Worker('./vision.js?v=2')
 const finish=auto=>{
 if(portraitJob!==job)return
 job.terminate();portraitJob=null
 fit.auto=auto
 fit.info=auto?'已按肩、胯和脚踝定位，可拖动微调':'未能自动定位，请手动拖动或联网换一张全身照'
 if(auto)refit();else updateFit()
 }
 job.onerror=()=>finish(null)
 job.onmessage=({data})=>{
 if(!data.points)return finish(null)
 const p=data.points.map(([y,x,v])=>({x:x*900-150,y:y*900,v}))
 const mean=(i,k)=>(p[i][k]+p[i+1][k])/2
 const x=mean(5,'x'),y=mean(5,'y'),mid=mean(11,'x'),h=mean(11,'y'),feet=mean(15,'x'),end=mean(15,'y')
 const shoulder=bound(Math.abs(p[5].x-p[6].x)*1.24,(h-y)*.55,(h-y)*1.2)
 if([5,6,11,12,15,16].some(i=>p[i].v<.2)||h-y<55||end-h<60)return finish(null)
 const pose={x,y,mid,h,feet,end,shoulder,hips:Math.max(shoulder*.85,Math.abs(p[11].x-p[12].x)*1.55)}
 if(portraitJob!==job)return
 try{Avatar.estimate(p,pose,im,scale)}catch{Avatar.stop()}
 finish(pose)
 }
 job.postMessage({type:'pose',image:input})
 setTimeout(()=>finish(null),60000)
 }catch{if(seq===portraitSeq){if(portraitJob)portraitJob.terminate();portraitJob=null;fit.info='无法识别，请改用 JPG 或 PNG 照片，或手动调整';updateFit()}}
 finally{URL.revokeObjectURL(url)}
}
function clearPortrait(){
 Avatar.stop();portraitSeq++;if(portraitJob)portraitJob.terminate()
 portraitJob=null;fit.person=null;fit.auto=null;fit.info=''
}
async function fitAction(id){
 const l=fit.layers.find(l=>l.id===fit.active)
 if(get(id))return fitWear(get(id))
 if(Avatar.handle(id))return
 switch(id){
 case 'photo':return $('#portrait').click()
 case 'body':return modal('身形示意','<p class="sub">身高和体重仅用于估算比例。肩宽和臀围可选，填写后会调整轮廓。有照片时，肩宽和臀围可覆盖照片估算值，身高用于换算比例。体重仅用于无照片时的示意人形。</p>'+[['ht','身高（厘米）',fit.ht],['wt','体重（公斤）',fit.wt],['shoulder','肩宽（厘米）',fit.shoulder],['hip','臀围（厘米）',fit.hip]].map(([k,t,v])=>'<label>'+t+'<input type="number" inputmode="decimal" step="any" id="'+k+'" value="'+(v||'')+'" placeholder="选填"></label>').join('')+btn('f:make','应用身形参数','','primary wide'))
 case 'make':{
 const ht=+$('#ht').value,wt=+$('#wt').value,hip=+$('#hip').value,shoulder=+$('#shoulder').value
 if(ht<100||ht>240||wt<20||wt>300||hip&&!(hip>=45&&hip<=220)||shoulder&&!(shoulder>=20&&shoulder<=80))return toast('请检查身高、体重和围度的数值及单位')
 Object.assign(fit,{ht,wt,hip,shoulder});dismissSheet();return refit()
 }
 case 'forget':clearPortrait();Object.assign(fit,{ht:165,wt:53,hip:0,shoulder:0});refit();return toast('已清除照片与参数')
 case 'pull':{
 const items=draft.map(p=>get(p.id)).filter(i=>i&&visible().includes(i))
 if(!items.length)return toast('请先在穿搭台选择衣服')
 fit.layers=[];for(const i of items)fitWear(i,true)
 return
 }
 case 'toStudio':if(!fit.layers.length)return go('studio');draft=fit.layers.map(l=>piece(get(l.id)));return go('studio')
 case 'clear':fit.layers=[];break
 case 'off':if(l)fitWear(get(l.id));return
 case 'up':if(l)fit.layers=fit.layers.filter(k=>k!==l).concat(l);break
 case 'reset':if(l)Object.assign(l,layerFor(get(l.id)));break
 case 'export':{
 if(!fit.layers.length&&!Avatar.active)return toast('请先选一件衣服')
 const result=Avatar.active?Avatar.snapshot():paint(true)
 if(!result)return toast('正在加载衣物，请稍后再试')
 const link=result.toDataURL('image/png')
 posterBlob=await new Promise(resolve=>result.toBlob(resolve,'image/png'))
 modal('保存试衣图','<img id="poster" alt="试衣预览" style="display:block;max-height:55vh;margin:10px auto" src="'+link+'"><p class="sub">可长按存入相册。分享前请确认图片中没有不想公开的信息。</p>'+btn('download','保存或分享图片','share','primary wide'))
 return
 }
 }
 updateFit()
}
