'use strict'
const $=s=>document.querySelector(s), app=$('#app'), sheet=$('#sheet'), pool=$('#pool'),glCanvas=$('#glCanvas')
const icons={
home:"M9 6a3 3 0 1 1 3 3v2L2 18q-1 2 1 2h18q2 0 1-2L12 11",
add:"M3 6h4l2-3h6l2 3h4q2 0 2 2v11q0 2-2 2H3q-2 0-2-2V8q0-2 2-2 M16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0",
fit:"M12 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8M4 21c0-10 16-10 16 0M19 3v5m-2.5-2.5h5",studio:"M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5",
looks:"M3 7q0-3 3-3h12q3 0 3 3v11q0 3-3 3H6q-3 0-3-3zM7 2v5M17 2v5M3 10h18M8 15h1m5 0h1",
me:"M17 7a5 5 0 1 1-10 0 5 5 0 1 1 10 0M3 22q1-8 9-8t9 8",
share:"M12 15V2m-5 5 5-5 5 5M5 10H3v11h18V10h-2",
theme:"M13 22C7 22 2 18 2 12a10 10 0 0 1 20 0q0 4-4 4h-3c-4 0 2 6-2 6M7 11h.6m2-4h.6m4 0h.6m2.5 4h.6",
search:"M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0M16 16l6 6",
shuffle:"M2 5h3c6 0 8 14 14 14h3m-4-4 4 4-4 4M2 19h3q3 0 5-4M14 9q2-4 5-4h3m-4-4 4 4-4 4",
heart:"M12 21S2 15 2 8a5.5 5.5 0 0 1 10-3 5.5 5.5 0 0 1 10 3c0 7-10 13-10 13Z",
plus:"M4 12h16M12 4v16",close:"M5 5l14 14M5 19 19 5",minus:"M4 12h16",grid:"M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z"}
const icon=k=>k?'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+icons[k]+'"/></svg>':''
const esc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;')
const btn=(a,t,k='',cls='',tip=t)=>'<button type="button" class="'+cls+'" data-act="'+a+'" aria-label="'+esc(tip)+'" title="'+esc(tip)+'">'+icon(k)+t+'</button>'
const pic=i=>'<img src="'+esc(i.src)+'" alt="'+esc(i.name)+'" draggable="false">'
const tabs=['上衣','外套','下装','连衣裙','鞋子','包包','配饰']
const skins=[['樱花粉','sakura_pink','#ffbace'],['云朵白','pure_white','#f7f6f0'],['薄荷绿','sage_green','#b8d3b4'],['晴空蓝','haze_blue','#b0cce2']]
const seeds=['1_top','2_outer','4_outer','3_bottom','dress','5_shoes','6_bag'].map((x,j)=>({id:'s'+j,cat:[0,1,1,2,3,4,5][j],name:['奶油卫衣','卡其风衣','羊毛开衫','水洗牛仔裤','蜜桃连衣裙','白色德训鞋','焦糖托特包'][j],src:j===4?'dress.png':'cutout/demo_'+x+'.png',model:j===4?null:'models/demo_'+x+'.glb'}))
let data={items:seeds.map(i=>({...i})),looks:[],skin:0,hide:false},db,mode='home',grid=false,filter=-1,query='',draft=[],chosen='',drag=null,timer,edit,photo,uploadSeq=0
function uuid(){
 if(typeof crypto.randomUUID==='function')return crypto.randomUUID()
 const bytes=crypto.getRandomValues(new Uint8Array(16))
 bytes[6]=(bytes[6]&15)|64
 bytes[8]=(bytes[8]&63)|128
 return Array.from(bytes,(b,j)=>([4,6,8,10].includes(j)?'-':'')+b.toString(16).padStart(2,'0')).join('')
}
const get=id=>data.items.find(i=>i.id===id),visible=()=>data.items.filter(i=>!data.hide||!i.id.startsWith('s'))
const today=()=>{let d=new Date();return new Date(+d-d.getTimezoneOffset()*60000).toISOString().slice(0,10)}
function toast(s){let t=$('#toast');(sheet.hasAttribute('open')?sheet:document.body).append(t);t.textContent=s;clearTimeout(timer);timer=setTimeout(()=>t.textContent='',2700)}
// A missing dialog API must never stop tab navigation.
const shade=$('#shade')
function dismissSheet(){
 if(!sheet.hasAttribute('open'))return
 if(typeof STATE!=='undefined'){STATE.detailMode='';STATE.seq++}
 pool.append(glCanvas)
 document.body.append($('#toast'))
 if(!sheet.classList.contains('manual')&&typeof sheet.close==='function'){
  try{sheet.close()}catch{}
 }
 Backs.clear();stopCut();secondPic=null;sourcePic=null;parts=[];pairMode=false;sheet.classList.remove('brushing')
 sheet.removeAttribute('open')
 sheet.classList.remove('manual')
 document.body.classList.remove('modalOpen')
 shade.hidden=true
 sheet.innerHTML=''
 uploadSeq++
}
function modal(title,html){
 dismissSheet()
 sheet.innerHTML='<div class="bar"><h2 id="sheetTitle">'+title+'</h2>'+btn('close','','close','circle','关闭')+'</div>'+html
 sheet.scrollTop=0
 if(typeof sheet.showModal==='function'&&typeof sheet.close==='function'){
  try{sheet.showModal();return}catch{}
 }
 shade.hidden=false
 document.body.classList.add('modalOpen')
 sheet.classList.add('manual')
 sheet.setAttribute('open','')
}
shade.addEventListener('click',dismissSheet)
sheet.oncancel=e=>{e.preventDefault();dismissSheet()}
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&sheet.classList.contains('manual'))dismissSheet()})
function persist(){
 if(!db){toast('浏览器未开放存储，本次更改仅在本页有效，请导出备份');return}
 try{let tx=db.transaction('closet','readwrite');tx.objectStore('closet').put(data,'v1');tx.onabort=()=>toast('本机保存失败，请导出备份并检查剩余空间')}catch{toast('无法保存，请导出备份')}
}
async function boot(){
 try{data=await new Promise((resolve,reject)=>{let req=indexedDB.open('yijian:'+new URL('./',location.href).pathname,1)
 req.onupgradeneeded=()=>req.result.createObjectStore('closet');req.onerror=reject;req.onsuccess=()=>{db=req.result;let read=db.transaction('closet').objectStore('closet').get('v1');read.onsuccess=()=>resolve(read.result||data);read.onerror=reject}})}catch{toast('此浏览器无法保存数据，请使用系统浏览器')}
 draft=['s4','s6','s5'].filter(id=>visible().includes(get(id))).map(id=>piece(get(id)))
 if(!draft.length)shuffle()
 render()
}
function go(m){if(sheet.hasAttribute('open'))dismissSheet();mode=m;chosen='';render();window.scrollTo(0,0)}
function render(){
 Avatar.clean()
 $('#nav').innerHTML=Object.entries({home:'衣橱',add:'入库',fit:'试衣间',studio:'穿搭台',looks:'穿搭集',me:'我的'}).map(([k,v])=>btn(k,v,k,k===mode?'active':'')).join('')
 $('#quick').innerHTML=btn('search','','search','','搜索衣物')+btn('skin','','theme','','衣橱换色')+btn('share','','share','','分享给朋友')
 if(mode==='fit')return fitting()
 app.innerHTML=mode==='home'?'<div class="duo"><section><div class="bar title"><h1>我的衣橱<small>'+visible().length+' 件单品</small></h1><div class="seg">'+btn('rack','挂架','home',grid?'':'on')+btn('grid','列表','grid',grid?'on':'')+'</div></div>'+(grid?list():closet())+'</section><section class="mobilehide">'+studio()+'</section></div>':mode==='studio'?'<section class="studio">'+studio()+'</section>':mode==='looks'?looks():profile()
}
const hook='<svg class="hook" viewBox="0 0 100 40" fill="none" stroke-linecap="round"><path d="M44 9a6 6 0 1 1 6 6v6" stroke="#736360" stroke-width="2.6"/><path d="M5 37L50 20 95 37" stroke="#ac8368" stroke-width="6"/><path d="M5 36L50 19 95 36" stroke="#ffe3c7" stroke-width="3"/></svg>'
function closet(){
 let rack=(cls,cats,label)=>'<div class="rack '+cls+'">'+visible().filter(i=>cats.includes(i.cat)).map(i=>'<button class="slot" data-act="item:'+i.id+'">'+(cls==='bottom'?'':hook)+pic(i)+'<span>'+esc(i.name)+'</span></button>').join('')+'<div class="slot" style="justify-content:center">'+btn('add:'+cats[0],'+ '+label,'','place')+'</div></div>'
 return '<div class="closet" style="background-image:url('+skins[data.skin][1]+'_interior.jpg)"><div class="rail"></div>'+rack('',[0,1],'挂上衣')+rack('second',[2,3],'挂下装')+'<div class="bar drawer"><img src="cat.svg" alt=""><svg viewBox="0 0 100 65" fill="#faadbf" stroke="white" stroke-width="4"><ellipse cx="24" cy="28" rx="7" ry="9"/><ellipse cx="41" cy="15" rx="7" ry="10"/><ellipse cx="59" cy="15" rx="7" ry="10"/><ellipse cx="76" cy="28" rx="7" ry="9"/><path d="M27 48Q50 7 73 48Q78 65 51 58Q22 65 27 48Z"/></svg>'+btn('studio','OOTD ♡','','sticker','去穿搭台')+'</div>'+rack('bottom',[4,5,6],'添鞋包')+'</div>'
}
function results(){return visible().filter(i=>(filter===-1||filter===i.cat||filter===7&&i.fav||filter===8&&!i.id.startsWith('s'))&&i.name.toLowerCase().includes(query.trim().toLowerCase())).map(i=>btn('item:'+i.id,pic(i)+'<span>'+(i.fav?'♥ ':'')+esc(i.name)+'</span>','','card',i.name)).join('')||'<p class="sub">没有找到单品</p>'}
function list(){return '<input id="query" type="search" placeholder="搜索单品名称" value="'+esc(query)+'"><div class="tabs">'+['全部',...tabs,'已收藏','自己上传'].map((x,n)=>btn('filter:'+(n-1),x,'',filter===n-1?'on':'')).join('')+'</div><div class="grid" id="results">'+results()+'</div><div class="pair">'+btn('add','添加衣物','plus','secondary')+'</div>'}
function detail(i,three=false){
 modal(esc(i.name),'<p class="sub">'+tabs[i.cat]+' · '+(i.id.startsWith('s')?'示例单品':'我的单品')+' · 已记录 '+data.looks.filter(l=>l.pieces.some(p=>p.id===i.id)).length+' 次穿搭</p>'+(three?'<div id="viewer"><small id="glLoading">加载中…</small></div>':pic(i).replace('<img','<img class="preview"'))+'<div class="bar">'+btn('fav:'+i.id,i.fav?'已收藏':'收藏','heart',i.fav?'on':'')+(i.model&&typeof loadGLBModel==='function'?btn((three?'item:':'model:')+i.id,three?'返回照片':'查看 3D','','secondary'):'')+'</div><div class="pair">'+btn('tryItem:'+i.id,'上身试穿','fit','secondary')+btn('edit:'+i.id,'编辑','','secondary')+btn('wear:'+i.id,'加入穿搭','studio','primary')+'</div>'+btn('delete:'+i.id,'移出衣橱','','red wide small'))
 if(!three&&i.back){const img=sheet.querySelector('.preview');img.insertAdjacentHTML('afterend','<div class="seg views"><button class="on">正面</button><button>背面</button></div>');const buttons=sheet.querySelectorAll('.views button');buttons.forEach((b,j)=>b.onclick=()=>{img.src=j?i.back:i.src;buttons.forEach(t=>t.classList.toggle('on',t===b))})}
 if(three&&typeof loadGLBModel!=='function'){detail(i);toast('模型组件未加载，请联网重试');return}
 if(three){$('#viewer').append(glCanvas);STATE.detailMode='3d';STATE.autoSpin=true;rotY=0;rotX=0;let n=STATE.seq;loadGLBModel(i.model,n).catch(()=>{if(n===STATE.seq){detail(i);toast('此处暂时无法显示 3D')}})}
}
function piece(i){
 let [x,y,w]=[[32,28,47],[29,31,49],[55,66,58],[37,44,78],[77,81,35],[78,44,30],[76,18,23]][i.cat]
 return {id:i.id,x,y,w}
}
function shuffle(){
 let a=visible(),pick=c=>{let b=a.filter(i=>c.includes(i.cat));return b[Math.floor(Math.random()*b.length)]}
 let dress=pick([3]),top=pick([0,1])
 let useDress=dress&&(!top||!draft.some(p=>get(p.id)?.cat===3)&&Math.random()<.55)
 draft=[...(useDress?[dress]:[pick([2]),top]),pick([5]),pick([4]),pick([6])].filter(Boolean).map(piece);chosen=''
}
function board(ps,live=true){return '<div class="board">'+(ps.length?ps.map(p=>'<div '+(live?'data-p="'+p.id+'"':'')+' class="piece '+(live&&p.id===chosen?'picked':'')+'" style="width:'+p.w+'%;height:'+p.w+'%;left:'+p.x+'%;top:'+p.y+'%">'+pic(get(p.id))+'</div>').join(''):'<div class="empty sub">点选下方单品，开始搭配</div>')+'</div>'}
function studio(){
 return '<div class="bar title"><h1>穿搭台</h1>'+btn('shuffle','换一套','shuffle','secondary small')+'</div><div class="paper"><div class="bar"><div class="script">Today’s Look ♡</div><span class="date">'+today().replace(/-/g,'.')+'</span></div><svg class="doodle" style="top:16%" viewBox="0 0 90 60" stroke="currentColor" stroke-width="3" fill="none"><path d="M25 19Q8-12 4 13T28 45Q66 0 25 19ZM65 16Q64 36 50 36Q66 36 65 53Q65 36 81 36Q65 36 65 16Z"/></svg>'+board(draft)+'<div class="row chosen">'+(chosen?btn('smaller','','minus','circle','缩小')+btn('bigger','','plus','circle','放大')+btn('front','置顶')+btn('remove','移除','','red'):'<small>拖动调整位置，点选单品可缩放</small>')+'</div></div><div class="picker">'+btn('add','','plus','','添加衣物')+visible().map(i=>btn('use:'+i.id,pic(i),'',draft.some(p=>p.id===i.id)?'on':'',i.name)).join('')+'</div><div class="pair">'+btn('clear','清空','','secondary')+btn('save','保存穿搭','heart','primary')+'</div>'
}
function looks(){return '<div class="bar title"><h1>穿搭集<small>'+data.looks.length+' 套</small></h1>'+btn('studio','新搭配','plus','secondary')+'</div>'+(data.looks.length?'<div class="gallery">'+data.looks.map(l=>'<div class="paper"><div class="bar"><b>'+esc(l.name)+'</b><small>'+l.date+'</small></div>'+board(l.pieces,false)+'<div class="bar">'+btn('again:'+l.id,'再搭一次','','secondary small')+btn('export:'+l.id,'存图','share','small')+btn('forget:'+l.id,'删除','','red small')+'</div></div>').join('')+'</div>':'<div class="empty"><img width="112" src="cat.svg" alt=""><p>还没有穿搭记录</p>'+btn('studio','去搭第一套','studio','primary')+'</div>')}
function themes(){return skins.map(([t,x,c],j)=>btn('skin:'+j,'<span class="swatch" style="background:'+c+'"></span>'+t,'',data.skin===j?'on':'',t)).join('')}
function profile(){return '<div class="narrow"><div class="bar title"><h1>我的</h1>'+btn('share','分享应用','share','secondary small')+'</div><div class="panel"><div class="row"><img width="68" src="cat.svg" alt=""><b>我的单品 '+data.items.filter(i=>!i.id.startsWith('s')).length+' 件　穿搭 '+data.looks.length+' 套</b></div><label class="row"><input id="hide" type="checkbox" '+(data.hide?'checked':'')+'>隐藏示例衣物</label><p>衣橱配色</p><div class="grid" style="grid-template-columns:1fr 1fr">'+themes()+'</div></div><div class="panel"><h3>本机数据</h3><p class="sub">照片和记录只保存在当前入口。换手机、删除 App 或清除数据前，请导出备份。建议在分享菜单中选「存储到文件」，不要把含私人照片的备份发给他人。</p><div class="pair">'+btn('backup','导出备份','','primary')+btn('restore','导入备份','','secondary')+'</div><input type="file" id="json" accept=".json,application/json"></div><div class="panel"><h3>主屏幕 App <small>3.0</small></h3><span class="offlineStatus">'+offlineText+'</span><p>'+btn('install',isStandalone()?'查看使用说明':'安装到 iPhone 主屏幕','home','secondary wide')+'</p><p class="sub">衣间 · 非商业改编自 <a href="https://github.com/yhyh0000/ai-wardrobe-3d" target="_blank" rel="noopener">SUHM / AI Wardrobe 3D</a>，含原作衣柜、示例与 3D 查看器。<a href="LICENSE.txt">非商业许可</a></p></div></div>'}

function form(cat=0,i=null){
 edit=i;photo=i?.src||''
 modal(i?'编辑单品':'衣物入库','<input id="file" '+(i?'':'multiple')+' type="file" accept="image/*"><input id="camera" type="file" accept="image/*" capture="environment"><div id="preview">'+(photo?'<img class="preview" src="'+photo+'" alt="当前单品">':'<div class="empty" style="background:#fff4f4;border-radius:16px;margin-top:12px"><img src="cat.svg" width="82" alt=""><p>普通背景也可以，尽量拍全衣物</p><small>一次可选两件的正面照，背面请在下方单独添加</small></div>')+'</div><div class="pair">'+btn('camera','拍照','add','secondary')+btn('file','从相册选择','plus','secondary')+'</div><div id="matte" hidden></div><label>单品名称<input id="name" maxlength="24" placeholder="例如，樱桃针织衫" value="'+esc(i?.name||'')+'"></label><label>分类<select id="cat">'+tabs.map((t,j)=>'<option value="'+j+'" '+(j===cat?'selected':'')+'>'+t+'</option>').join('')+'</select></label><div id="secondForm" hidden><label>第 2 件名称<input id="name2" maxlength="24" placeholder="例如，直筒裤"></label><label>第 2 件分类<select id="cat2">'+tabs.map((t,j)=>'<option value="'+j+'" '+(j===2?'selected':'')+'>'+t+'</option>').join('')+'</select></label></div><div class="pair">'+btn('submit',i?'保存修改':'挂进衣橱','home','primary').replace('<button','<button id="submitPhoto"')+'</div>')
 Backs.init(i)
}
const canvas=(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h})
function load(src){
 return new Promise((resolve,reject)=>{const im=new Image();im.onload=()=>resolve(im);im.onerror=reject;im.src=src})
}
// Flood from edges with a color reference sampled from the corners.
function cutout(ctx,t,full=false){
 const {width:w,height:h}=ctx.canvas,n=w*h,img=ctx.getImageData(0,0,w,h),a=img.data
 const refs=[0,w-1,n-w,n-1].filter(p=>a[4*p+3]>128).map(p=>a.slice(p*4,p*4+3))
 if(!refs.length)return ctx.canvas
 const seen=new Uint8Array(n),q=new Uint32Array(n);let end=0
 function visit(p){
 if(seen[p])return
 seen[p]=1;let j=4*p
 for(let c of refs)if((a[j]-c[0])**2+(a[j+1]-c[1])**2+(a[j+2]-c[2])**2<3*t*t){a[j+3]=0;q[end++]=p;break}
 }
 for(let x=0;x<w;x++){visit(x);visit(n-w+x)}
 for(let y=0;y<h;y++){visit(y*w);visit(y*w+w-1)}
 for(let i=0;i<end;i++){let p=q[i];if(p%w)visit(p-1);if(p%w<w-1)visit(p+1);if(p>=w)visit(p-w);if(p<n-w)visit(p+w)}
 if(end>.98*n){toast('去背景范围过大，已保留原图');return ctx.canvas}
 let l=w,r=0,u=h,d=0
 for(let p=0;p<n;p++)if(a[4*p+3]){let x=p%w,y=Math.floor(p/w);l=Math.min(l,x);r=Math.max(r,x);u=Math.min(u,y);d=Math.max(d,y)}
 if(full){const c=canvas(w,h);c.getContext('2d').putImageData(img,0,0);return c}
 if(l>r)return ctx.canvas
 let out=canvas(r-l+1,d-u+1);out.getContext('2d').putImageData(img,-l,-u);return out
}
function download(url,filename){let a=document.createElement('a');a.href=url;a.download=filename;document.body.append(a);a.click();a.remove()}
let posterBlob; async function poster(l){
 try{
 let c=canvas(1080,1300),ctx=c.getContext('2d');ctx.fillStyle='#fff6f6';ctx.fillRect(0,0,1080,1300)
 ctx.fillStyle='#ac3d5d';ctx.font='italic bold 60px Georgia';ctx.fillText('Today’s Look ♡',55,95)
 ctx.font='36px sans-serif';ctx.fillText(l.date,810,95)
 for(let p of l.pieces){let im=await load(get(p.id).src),k=p.w*10/Math.max(im.width,im.height),w=im.width*k,h=im.height*k;ctx.drawImage(im,40+p.x*10-w/2,140+p.y*10-h/2,w,h)}
 ctx.textAlign='center';ctx.fillStyle='#563842';ctx.font='bold 42px sans-serif';ctx.fillText(l.name,540,1230,980)
 posterBlob=await new Promise(resolve=>c.toBlob(resolve,'image/png'));let url=c.toDataURL('image/png');modal('保存穿搭图','<img id="poster" style="display:block;max-height:56dvh;margin:12px auto" src="'+url+'" alt="穿搭图"><p class="sub">可长按图片保存到相册</p>'+btn('download',iOS()?'保存或分享图片':'下载图片','','primary wide'))
 }catch{toast('生成图片失败，请重试')}
}
function validate(x){
 const fail=()=>{throw Error('invalid')},ids=new Set()
 if(!Array.isArray(x.items)||!Array.isArray(x.looks)||!Number.isInteger(x.skin)||!skins[x.skin])fail()
 const items=x.items.map(i=>{
 if(typeof i.id!=='string'||ids.has(i.id)||typeof i.name!=='string'||!Number.isInteger(i.cat)||!tabs[i.cat])fail()
 ids.add(i.id)
 let s=seeds.find(z=>z.id===i.id)
 if(!s&&!/^[a-f0-9-]{36}$/.test(i.id)||typeof i.src!=='string'||i.src!==s?.src&&!/^data:image\/(png|webp|jpeg);base64,[a-zA-Z0-9+/=]+$/.test(i.src))fail()
 if(i.back&&(typeof i.back!=='string'||!/^data:image\/(png|webp|jpeg);base64,[a-zA-Z0-9+/=]+$/.test(i.back)))fail()
 return {id:i.id,name:i.name.slice(0,24),cat:i.cat,src:i.src,back:i.back||'',fav:!!i.fav,model:s&&s.src===i.src?s.model:null}
 })
 const looks=x.looks.map(l=>{
 if(typeof l.name!=='string'||typeof l.date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(l.date)||!l.pieces.length)fail()
 return {name:l.name.slice(0,22),date:l.date,id:uuid(),pieces:l.pieces.map(({id,x,y,w})=>{if(!ids.has(id)||![x,y,w].every(v=>Number.isFinite(v)&&v>=0&&v<=100))fail();return{id,x,y,w}})}
 })
 return {items,looks,skin:x.skin,hide:!!x.hide}
}
let pending
document.addEventListener('change',async e=>{
 let t=e.target
 if(['file','camera'].includes(t.id)){if(t.files.length>2)toast('一次最多选两张照片');else readPhoto(t.files[0],t.files[1]);t.value=''}
 if(t.id==='hide'){data.hide=t.checked;draft=draft.filter(p=>visible().includes(get(p.id)));persist();render()}
 if(t.id==='json'&&t.files[0]){
 try{pending=validate(JSON.parse(await t.files[0].text()));modal('导入备份','<p>将用备份中的 '+pending.items.length+' 件衣物和 '+pending.looks.length+' 套穿搭覆盖本机记录。请确认现有记录已备份。</p><div class="pair">'+btn('close','取消')+btn('import','覆盖并导入','','primary')+'</div>')}catch{toast('不是有效的衣间备份')}t.value=''
 }
})
document.addEventListener('input',e=>{if(e.target.id==='query'){query=e.target.value;$('#results').innerHTML=results()}})
app.addEventListener('pointerdown',e=>{
 let el=e.target.closest('[data-p]');if(!el||drag)return
 let p=draft.find(p=>p.id===el.dataset.p);chosen=p.id;el.setPointerCapture(e.pointerId)
 drag={p,el,px:p.x,py:p.y,x:e.clientX,y:e.clientY,unit:el.parentElement.clientWidth/100,pointer:e.pointerId}
 el.classList.add('picked')
})
app.addEventListener('pointermove',e=>{
 if(!drag||e.pointerId!==drag.pointer)return
 let {p,el,x,y,unit,px,py}=drag,limit=v=>Math.max(p.w*.23,Math.min(100-p.w*.23,v))
 p.x=limit(px+(e.clientX-x)/unit);p.y=limit(py+(e.clientY-y)/unit)
 el.style.left=p.x+'%';el.style.top=p.y+'%'
})
function refresh(){let offset=$('.picker')?.scrollLeft||0;render();if($('.picker'))$('.picker').scrollLeft=offset}
function endDrag(){if(drag){drag=null;refresh()}}
app.addEventListener('pointerup',endDrag);app.addEventListener('pointercancel',endDrag)
document.addEventListener('click',e=>onAction(e).catch(err=>{
 console.error(err)
 toast('这次操作没完成，请在 Safari 里重试')
}))
async function onAction(e){
 let b=e.target.closest('[data-act]');if(!b)return
 let [a,id]=b.dataset.act.split(':'),i=get(id),p=draft.find(p=>p.id===chosen),l=data.looks.find(l=>l.id===id)
 switch(a){
 case 'close':return dismissSheet()
 case 'home':case 'fit':case 'studio':case 'looks':case 'me':return go(a)
 case 'rack':case 'grid':case 'search':grid=a!=='rack';filter=-1;query='';go('home');if(a==='search')$('#query').focus();return
 case 'filter':filter=+id;$('#results').innerHTML=results();b.parentElement.querySelector('.on')?.classList.remove('on');b.classList.add('on');return
 case 'skin':if(!id)return modal('衣橱换色','<div class="grid" style="grid-template-columns:1fr 1fr;margin-top:20px">'+themes()+'</div>');data.skin=+id;persist();dismissSheet();break
 case 'install':return installHelp()
 case 'share':return modal('分享衣间','<img width="230" style="display:block;margin:10px auto" src="'+shareCode(new URL('./#install',location.href).href)+'" alt="应用二维码"><p class="sub">扫码后用 Safari 打开，点「安装」查看步骤。只分享应用，朋友看不到你的衣物和穿搭。</p><input readonly id="url" value="'+esc(new URL('./#install',location.href).href)+'"><div class="pair">'+btn('copy','复制链接','','primary')+(navigator.share?btn('send','分享','share','secondary'):'')+'</div>')
 case 'copy':try{await navigator.clipboard.writeText($('#url').value);toast('链接已复制')}catch{$('#url').select();toast('请长按复制链接')}return
 case 'send':try{await navigator.share({title:'衣间 · 随身衣橱',url:$('#url').value})}catch{}return
 case 'add':return form(+id||0)
 case 'edit':return form(i.cat,i)
 case 'file':case 'camera':return $('#'+a).click()
 case 'pairPic':case 'singlePic':
 if(pairMode===(a==='pairPic'))return
 pairMode=a==='pairPic'
 if(pairMode){verticalSplit=sourcePic.width>sourcePic.height;$('#cat').value=0;$('#cat2').value=2}
 b.parentElement.querySelector('.on').classList.remove('on');b.classList.add('on')
 return splitPhoto()
 case 'axis':verticalSplit=!verticalSplit;b.textContent=verticalSplit?'左右摆放 ⇄':'上下摆放 ⇄';return splitPhoto()
 case 'splitNow':return splitPhoto()
 case 'selectPart':currentPart=+id;return showParts()
 case 'aiCut':case 'flatCut':case 'rawCut':return applyCut(a.slice(0,-3))
 case 'retouch':return touchup()
 case 'tryItem':go('fit');return fitWear(i,true)
 case 'f':return fitAction(id)
 case 'submit':{
 if(Backs.pending())return toast('背面处理中，可选「用原图」立即保存')
 if(parts.length)return savePieces()
 if(!photo)return toast('请先拍照或选择图片')
 let cat=+$('#cat').value,name=$('#name').value.trim()||'我的'+tabs[cat]
 if(edit){if(edit.src!==photo)edit.model=null;Object.assign(edit,{cat,name,src:photo,back:Backs.src(0)})}
 else data.items.unshift({id:uuid(),src:photo,name,cat})
 persist();filter=-1;query='';go(mode==='studio'?'studio':'home');if(db)toast(edit?'单品已更新':'已挂进衣橱');return
 }
 case 'model':case 'item':return detail(i,a==='model')
 case 'fav':i.fav=!i.fav;persist();render();return detail(i)
 case 'delete':{
 let n=data.looks.filter(l=>l.pieces.some(p=>p.id===id)).length
 return modal('移出这件单品？','<p style="margin:16px 0">'+(n?'同时会删除包含它的 '+n+' 套穿搭。':'移出后无法撤销。')+'</p><div class="pair">'+btn('close','取消')+btn('del:'+id,'确认移出','','primary')+'</div>')
 }
 case 'del':fit.layers=fit.layers.filter(l=>l.id!==id);drawn.delete(id);data.items=data.items.filter(t=>t!==i);draft=draft.filter(p=>p.id!==id);chosen='';data.looks=data.looks.filter(l=>!l.pieces.some(p=>p.id===id));persist();dismissSheet();break
 case 'wear':if(!draft.some(p=>p.id===id))draft.push(piece(i));return go('studio')
 case 'use':if(draft.some(p=>p.id===id)){draft=draft.filter(p=>p.id!==id);chosen=''}else{draft.push(piece(i));chosen=id}break
 case 'shuffle':shuffle();if(!draft.length)toast('请先添加衣物');break
 case 'clear':draft=[];chosen='';break
 case 'bigger':case 'smaller':p.w=Math.min(99,Math.max(14,p.w+(a==='bigger'?6:-6)));break
 case 'front':draft=draft.filter(x=>x!==p).concat(p);break
 case 'remove':draft=draft.filter(x=>x!==p);chosen='';break
 case 'save':if(!draft.length)return toast('请先选择衣物');return modal('保存穿搭','<label>穿搭名称<input id="lookname" maxlength="22" placeholder="今日穿搭"></label><label>穿搭日期<input id="day" type="date" value="'+today()+'"></label><div class="pair">'+btn('confirm','存入穿搭集','heart','primary')+'</div>')
 case 'confirm':if(!/^\d{4}-\d{2}-\d{2}$/.test($('#day').value))return toast('请选择日期');data.looks.unshift({name:$('#lookname').value.trim()||'今日穿搭',date:$('#day').value,pieces:draft.map(p=>({...p})),id:uuid()});data.looks.sort((a,b)=>b.date.localeCompare(a.date));persist();return go('looks')
 case 'again':draft=l.pieces.map(p=>({...p}));return go('studio')
 case 'export':return poster(l)
 case 'download':return saveFile(new File([posterBlob],'衣间穿搭.png',{type:'image/png'}))
 case 'forget':return modal('删除这套穿搭？','<div class="pair">'+btn('close','保留')+btn('erase:'+id,'删除','','primary')+'</div>')
 case 'erase':data.looks=data.looks.filter(t=>t!==l);persist();dismissSheet();break
 case 'backup':return saveFile(new File([JSON.stringify(data)],'衣间备份-'+today()+'.json',{type:'application/json'}))
 case 'restore':return $('#json').click()
 case 'import':clearPortrait();resetFit();data=pending;draft=[];persist();return go('home')
 }
 refresh()
}
function isStandalone(){return !!navigator.standalone||matchMedia('(display-mode: standalone)').matches}
function iOS(){return /iPhone|iPod|iPad/i.test(navigator.userAgent)||navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1}
function installHelp(){
 const inApp=/MicroMessenger|QQ\/|Weibo|DingTalk|FBAN|Instagram|Bytedance/i.test(navigator.userAgent)
 let steps='<li>'+(inApp?'点右上角菜单，选择在 Safari 中打开。也可以复制下方网址，粘贴到 Safari。':'用 <b>Safari</b> 打开衣间。')+'</li>'+
 '<li>点 Safari 工具栏的「…」再点'+icon('share')+'<b>共享</b>，或直接点工具栏的共享图标。</li>'+
 '<li>向上滑动共享菜单，点<b>添加到主屏幕</b>。找不到时，点底部「编辑操作」，在这项旁边点「＋」。</li>'+
 '<li>开启「作为网页 App 打开」（如有），点<b>添加</b>。</li>'
 modal('安装到 iPhone','<div class="installIntro"><img src="apple-touch-icon.png" alt="衣间图标"><h3>衣间</h3></div>'+
 (isStandalone()?'<p>你已从主屏幕打开衣间。</p>':'<ol class="installSteps">'+steps+'</ol>')+
 '<p class="sub installNote">首次点桌面小猫图标时请联网。已有衣物请先在「我的」导出备份，桌面版可能需要单独导入。</p>'+
 (!isStandalone()?'<input readonly aria-label="衣间网址" id="url" value="'+esc(new URL('./#install',location.href).href)+'">':'')+
 '<div class="pair">'+(!isStandalone()?btn('copy','复制网址','','secondary'):'')+btn('close','进入衣间','','primary')+'</div>')
}
let offlineText='正在准备离线内容…'
function updateOffline(text){
 offlineText=text
 const label=$('.offlineStatus')
 if(label)label.textContent=text
}
async function prepareOffline(){
 if(!('serviceWorker' in navigator))return updateOffline('此浏览器不支持离线启动，请联网使用。')
 try{
  const r=await navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'})
  let limit=setTimeout(()=>updateOffline('尚未完成离线准备，请联网后重新打开。'),30000)
  const worker=r.installing
  if(worker)worker.addEventListener('statechange',()=>{if(worker.state==='redundant'&&!r.active)updateOffline('离线准备未完成，请稍后联网重试。')})
  await navigator.serviceWorker.ready
  clearTimeout(limit)
  updateOffline('离线内容已就绪，可在此入口离线打开。')
 }catch{updateOffline('离线功能暂不可用，请保持联网。')}
}
function showGuide(){
 if(location.hash==='#install'&&!isStandalone()){
  history.replaceState(null,'',location.pathname+location.search)
  installHelp()
 }
}
async function saveFile(file){
 try{
  if(navigator.share&&navigator.canShare?.({files:[file]})){
   await navigator.share({files:[file]})
   return
  }
 }catch(err){if(err.name==='AbortError')return}
 const url=URL.createObjectURL(file)
 download(url,file.name)
 setTimeout(()=>URL.revokeObjectURL(url),60000)
}
boot().then(()=>{
 if(iOS()&&!isStandalone())$('#installSlot').innerHTML=btn('install','安装','','secondary','安装到主屏幕')
 window.addEventListener('hashchange',showGuide)
 welcome()
 prepareOffline()
})
