import * as T from 'three'
import {units,colors,position} from './areas.js'

function symbol(level,plate){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=256
  const c=canvas.getContext('2d'),color=colors[level]
  if(plate){
    c.translate(128,128);c.rotate(Math.PI/4)
    c.fillStyle=color;c.fillRect(-82,-82,164,164)
    c.lineWidth=7;c.strokeStyle='#fff';c.strokeRect(-82,-82,164,164)
    c.rotate(-Math.PI/4);c.fillStyle='#0b0c0d'
    c.textAlign='center';c.font='bold 117px Helvetica';c.fillText(level,0,41)
  }else{
    c.fillStyle=color;c.globalAlpha=.22;c.fillRect(0,0,256,256)
    c.globalAlpha=.85;c.strokeStyle=color;c.lineWidth=5;c.strokeRect(2,2,252,252)
    c.globalAlpha=.08;c.lineWidth=7
    for(let k=-256;k<256;k+=42){c.beginPath();c.moveTo(k,256);c.lineTo(k+256,0);c.stroke()}
    c.globalAlpha=1
    for(let j=0;j<4;j++){
      c.fillRect(0,0,32,9);c.fillRect(0,0,7,43)
      c.translate(256,0);c.rotate(Math.PI/2)
    }
  }
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace
  return map
}
export function risks(scene,heights){
  const items=[],plates=[],areas=[],materials=new Map()
  const ring=new T.RingGeometry(5,6,48),floor=new T.PlaneGeometry(),rod=new T.CylinderGeometry(.17,.17,1,8)
  function material(opts,Sprite=false){
    const m=new (Sprite?T.SpriteMaterial:T.MeshBasicMaterial)({transparent:true,depthWrite:false,toneMapped:false,...opts})
    materials.set(m,m.opacity)
    return m
  }
  for(let l=1;l<=4;l++){
    areas[l]=material({map:symbol(l,false),side:T.DoubleSide,depthTest:false})
    plates[l]=material({map:symbol(l,true),depthTest:false},true)
  }
  for(const u of units.slice(1)){
    const [x,z]=position(u),h=heights[u.id]*.85,color=colors[u.hazard]
    const point=new T.Group(),marker=new T.Sprite(plates[u.hazard])
    point.position.set(x,0,z);marker.position.y=h
    marker.renderOrder=10
    const post=new T.Mesh(rod,material({color,depthTest:false,opacity:.87}))
    post.scale.y=h;post.position.y=h/2;post.renderOrder=7
    const aura=new T.Mesh(rod,material({color,depthTest:false,opacity:.12}))
    aura.scale.set(13,h,13);aura.position.y=h/2;aura.renderOrder=6
    const base=new T.Mesh(ring,material({color,depthTest:false}))
    base.rotation.x=-Math.PI/2;base.position.y=.02;base.renderOrder=8
    point.add(post,aura,base,marker)
    const area=new T.Mesh(floor,areas[u.area])
    area.rotation.x=-Math.PI/2;area.position.set(x,.024,z)
    area.scale.set(u.id===35?69:82,u.id===36?15:u.id===35?27:48,1)
    area.renderOrder=5
    scene.add(point,area)
    point.visible=area.visible=false
    items.push({u,point,area,marker})
  }
  let current='off',opacity=0
  function update(dt,state,visible,scale){
    const goal=state.risk
    if(current!==goal){
      opacity=Math.max(0,opacity-dt/.18)
      if(opacity===0)current=goal
    }else if(current!=='off')opacity=Math.min(1,opacity+dt/.24)
    materials.forEach((v,m)=>m.opacity=v*opacity)
    for(const {u,point,area,marker} of items){
      const active=visible(u)&&(!state.filter||u[current]===state.filter)
      point.visible=active&&current==='hazard'
      area.visible=active&&current==='area'
      marker.scale.setScalar(Math.max(3.4,scale*27))
    }
  }
  return update
}
