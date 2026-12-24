import './style.css'
import {createIcons,ArrowLeft,Box,Image,Maximize,Diamond,Scan,Plus,Minus,Focus,Rotate3d,Tags,Pause,Play,Mouse,LayoutGrid,ChevronLeft,ChevronRight} from 'lucide'
import {units,groups,grade,zone,colors,pad,flows,blends} from './areas.js'
import {sceneView} from './scene.js'

const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)]
const state={id:0,region:'',view:'model',risk:'off',filter:0,orbit:false,running:true,speed:1,labels:true}
const files=import.meta.glob('../../../../../../assets/design/*.jpg',{eager:true,query:'?inline',import:'default'})
const images=Object.keys(files).sort().map(k=>files[k])
if(images.length!==36)throw Error('缺失场景图片')
const reel=$('#reel'),title=$('h1'),detail=$('#detail'),legend=$('#legend'),tip=$('#tooltip'),photo=$('#picture img')
let engine,scale=1,dx=0,dy=0,drag=null
const anchorIds=[3,5,8,11,17,21,35,33]
const reg=i=>'R'+i
const local=r=>units.slice(1).filter(u=>!r||u.region===r)
const label=r=>groups[+r.slice(1)]
const active=(el,b)=>{el.classList.toggle('on',b);el.setAttribute('aria-pressed',String(b))}
const icon=()=>createIcons({icons:{ArrowLeft,Box,Image,Maximize,DiamondAlert:Diamond,Scan,Plus,Minus,Focus,Rotate3d,Tags,Pause,Play,Mouse,LayoutGrid,ChevronLeft,ChevronRight}})
const now=()=>{$('time').textContent=new Date().toLocaleTimeString('zh-CN',{hour12:false})}
now();setInterval(now,1000)
function control(parent,text,action,cls=''){
  const el=document.createElement('button');el.innerHTML=text;el.className=cls;el.onclick=action
  parent.append(el);return el
}
const sectors=anchorIds.map((id,k)=>{
  const region=reg(k+1)
  const el=control($('#anchors'),'<em>'+region+'</em>'+groups[k+1],()=>navigate(0,region),'anchor')
  return {el,id}
})
let anchors=sectors
function unitLabels(region){
  for(const {el} of anchors)el.remove()
  if(!region){
    anchors=sectors
    for(const {el} of anchors)anchorLayer.append(el)
  }else{
    anchors=local(region).map(u=>({
      id:u.id,el:control(anchorLayer,'<em>'+pad(u.id)+'</em>'+u.name,()=>navigate(u.id),'anchor')
    }))
  }
  anchorLayer.dataset.ready='no'
}
groups.forEach((name,i)=>{
  const r=i?reg(i):''
  const el=control($('#regions'),i?name:'全部',()=>navigate(0,r))
  el.dataset.region=r
})
const cards=units.map(u=>{
  const el=control(reel,'<img draggable="false" alt=""><b>'+pad(u.id)+'</b><span>'+u.name+'</span>',()=>navigate(u.id),'card')
  el.title=u.name;el.dataset.unit=u.id;el.querySelector('img').src=images[u.image]
  return el
})
reel.onwheel=e=>{if(Math.abs(e.deltaY)>Math.abs(e.deltaX)){e.preventDefault();reel.scrollLeft+=e.deltaY*2}}
function setPic(reset=false){
  if(reset){dx=dy=0;scale=1}
  photo.style.transform='translate('+dx+'px,'+dy+'px) scale('+scale+')'
}
function switchView(view){
  if(view==='picture'&&state.region)navigate(local(state.region)[0].id)
  state.view=document.body.dataset.view=view
  $('#picture').hidden=view==='model'
  if(view==='picture')photo.src=images[units[state.id].image]
  setPic(true)
  all('[data-view]').filter(el=>el.tagName==='BUTTON').forEach(el=>active(el,el.dataset.view===view))
  $('#hint').innerHTML='<i data-lucide="mouse"></i>'+(view==='picture'?'拖动平移 <b>·</b> 滚轮缩放 <b>·</b> 方向键切换':'拖动旋转 <b>·</b> 滚轮缩放 <b>·</b> 点击装置进入')
  icon()
  tip.hidden=true
}
function metric(k,v,s=''){return '<div class="metric"><label>'+k+'</label><strong>'+v+'</strong><small>'+s+'</small></div>'}
function line(k,v){return '<p><label>'+k+'</label>'+v+'</p>'}
function renderInfo(){
  const u=units[state.id],r=state.region
  title.textContent=r?label(r):u.name
  $('#back').hidden=!u.id&&!r
  $('#code').textContent=r|| (u.id?u.key:'')
  const ms=$('#metrics')
  detail.hidden=!u.id
  if(u.id){
    ms.innerHTML=metric('本期量',u.id===2?'停工备用':u.amount,u.amount==='—'||u.id===2?'':'万吨/年')+metric('所属工段',u.region)
    const risks=state.risk==='off'?line('主要危险介质',u.medium):line(state.risk==='area'?'风险区域':'重大危险源','<span class="tag">'+(state.risk==='area'?zone[u.area]:grade[u.hazard])+'</span> · '+u.medium)+line('分级说明（待核准）',u.note)
    detail.innerHTML='<h3>'+label(u.region)+'</h3>'+line('核心设备',u.devices)+line('上游进料',u.input)+line('下游产出',u.output)+(u.id===35?line('调和量（万吨/年）',blends.map(b=>b[1]+' '+b[4]).join(' · ')):'')+risks
    detail.scrollTop=0
  }else if(r){
    const group=local(r)
    ms.innerHTML=metric('装置数量',group.length,'套')+metric('关联流向',flows.filter(f=>group.some(u=>[...f[1].split('/'),...f[2].split('/')].includes(u.key))).length,'条')
  }else ms.innerHTML=metric('原油加工量','108','万吨/年')+metric('综合投入产出率','91.20','%')+metric('装置数量','36','套')+metric('物料流向',flows.length,'条')
  const list=u.id?[u]:local(r)
  legend.hidden=state.risk==='off'
  legend.replaceChildren()
  if(!legend.hidden){
    const hazard=state.risk==='hazard'
    for(let i=1;i<=4;i++){
      const el=control(legend,(hazard?grade:zone)[i]+' '+list.filter(a=>a[state.risk]===i).length,()=>{
        state.filter=state.filter===i?0:i;renderInfo()
      })
      el.style.setProperty('--col',colors[i]);el.style.setProperty('--angle',hazard?'45deg':'0deg')
      el.classList.toggle('dim',!!state.filter&&i!==state.filter);active(el,i===state.filter)
    }
  }
  $('#risk small').hidden=legend.hidden
}
function navigate(id=0,region=''){
  if(region&&state.view==='picture')switchView('model')
  if(region!==state.region)unitLabels(region)
  Object.assign(state,{id,region,filter:0,orbit:false})
  active($('#orbit'),false)
  const set=region?local(region):units
  const first=region?set[0].id:id
  cards.forEach((el,i)=>{el.hidden=Boolean(region&&units[i].region!==region);active(el,i===id&&!region)})
  all('#regions button').forEach(el=>active(el,el.dataset.region===region))
  $('#count').textContent=region?pad(set.length)+' 项':pad(id+1)+' / 37'
  cards[first].scrollIntoView({block:'nearest',inline:'nearest',behavior:'smooth'})
  if(state.view==='picture'){
    photo.src=images[units[id].image];setPic(true)
  }
  photo.alt=units[id].name
  renderInfo()
  engine?.navigate()
}
function step(n){
  const id=state.region?(n>0?local(state.region)[0].id:local(state.region).at(-1).id):(state.id+n+units.length)%units.length
  navigate(id)
}
$('#prev').onclick=()=>step(-1);$('#next').onclick=()=>step(1)
$('#back').onclick=()=>navigate()
document.onkeydown=e=>{
  if(e.metaKey||e.ctrlKey||e.altKey)return
  if(e.key==='Escape')navigate()
  if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();step(e.key==='ArrowRight'?1:-1)}
}
all('#views button').forEach(el=>el.onclick=()=>switchView(el.dataset.view))
all('[data-risk]').forEach(el=>el.onclick=()=>{
  state.risk=el.dataset.risk;state.filter=0
  all('[data-risk]').forEach(btn=>active(btn,btn===el));renderInfo()
})
all('[data-speed]').forEach(el=>el.onclick=()=>{
  state.speed=+el.dataset.speed;all('[data-speed]').forEach(btn=>active(btn,btn===el))
})
$('#play').onclick=()=>{
  state.running=!state.running
  $('#play').title=state.running?'暂停':'继续'
  $('#play').innerHTML='<i data-lucide="'+(state.running?'pause':'play')+'"></i>';icon()
}
$('#orbit').onclick=()=>active($('#orbit'),state.orbit=!state.orbit)
$('#labels').onclick=()=>active($('#labels'),state.labels=!state.labels)
function zoom(f){
  if(state.view==='model')engine.zoom(f)
  else{scale=Math.min(5,Math.max(1,scale/f));setPic(scale===1)}
}
$('#plus').onclick=()=>zoom(.78);$('#minus').onclick=()=>zoom(1/.78)
$('#home').onclick=()=>{state.orbit=false;active($('#orbit'),false);state.view==='model'?engine.pose():setPic(true)}
const full=$('#fullscreen')
full.hidden=!document.fullscreenEnabled
full.onclick=async()=>{
  if(document.fullscreenElement)await document.exitFullscreen()
  else await document.documentElement.requestFullscreen().catch(error=>{
    const msg=document.createElement('div')
    msg.setAttribute('role','alert')
    msg.textContent='浏览器未允许全屏 · '+error.message
    full.before(msg);setTimeout(()=>msg.remove(),4500)
  })
}
photo.draggable=false
photo.onwheel=e=>{e.preventDefault();zoom(e.deltaY>0?1.11:.9)}
photo.onpointerdown=e=>{drag=[e.clientX-dx,e.clientY-dy];photo.setPointerCapture(e.pointerId)}
photo.onpointermove=e=>{if(drag&&scale>1){dx=e.clientX-drag[0];dy=e.clientY-drag[1];setPic()}}
photo.onpointerup=photo.onpointercancel=()=>{drag=null}

const main=$('main')
function hover(u,e){
  tip.hidden=!u
  if(!u)return
  tip.innerHTML='<strong>'+u.name+'</strong>　'+u.key+'<small>'+label(u.region)+' · '+(u.id===2?'停工备用':u.amount==='—'?'本期量未列出':u.amount+' 万吨/年')+'</small>'+
   (state.risk!=='off'?'<div style="color:'+colors[u[state.risk]]+'">'+(state.risk==='hazard'?grade[u.hazard]:zone[u.area])+' · 待核准</div>'+u.medium+'<small>'+u.note+'</small><small>重大危险源认定以安环部台账为准</small>':'')
  tip.style.left=Math.min(main.clientWidth-tip.offsetWidth-10,e.clientX+16)+'px'
  tip.style.top=Math.min(main.clientHeight-tip.offsetHeight-10,e.clientY-main.offsetTop+14)+'px'
}
const anchorLayer=$('#anchors')
function labelPositions(project){
  const hide=!!(state.id||state.risk!=='off'||!state.labels)
  if(anchorLayer.hidden!==hide)anchorLayer.hidden=hide
  if(hide)return
  const used=[],w=main.clientWidth,h=main.clientHeight
  if(!state.orbit&&anchorLayer.dataset.ready==='yes'&&anchors.every(({id,el})=>{
    const [x,y]=project(id)
    return el.dataset.xy===Math.round(x)+','+Math.round(y)
  }))return
  anchorLayer.dataset.ready='yes'
  for(const {id,el} of anchors){
    let [x,y,z]=project(id)
    el.dataset.xy=Math.round(x)+','+Math.round(y)
    let d=19
    const a=el.offsetWidth/2
    for(let k=0;k<4&&used.some(([l,t,b])=>Math.abs(t-y+d)<34&&Math.abs(x-l)<a+b+8);k++)d+=36
    const off=x<a+10||x>w-a-54||y-d<38||y>h-25||z>1||z< -1||(x<475&&y-d<139)||(x>w-350&&y-d<92)
    el.style.visibility=off?'hidden':'visible'
    if(off)continue
    used.push([x,y-d,a]);el.style.left=Math.round(x)+'px';el.style.top=Math.round(y-d)+'px';el.style.setProperty('--drop',d+'px')
  }
}
icon();navigate()
async function launch(){
  engine=await sceneView($('#viewport'),state,{label:labelPositions,select:navigate,hover})
  $('#loading').hidden=true
  await engine.ready
}
launch().catch(err=>{$('#loading').hidden=false;$('#loading').textContent='三维场景加载失败 · '+err.message;throw err})
window.addEventListener('pagehide',e=>{if(!e.persisted)engine?.dispose()})

