import * as T from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import low from '../../../overview.glb?inline'
import high from '../../../close.glb?inline'
import lamps from '../../../lamps.json'
import {units,position,pad} from './areas.js'
import {risks} from './risk.js'
import {pipelines} from './pipelines.js'

const vector=(...p)=>new T.Vector3(...p)
const geometry=(attr,values,size)=>attr.setAttribute('position',new T.Float32BufferAttribute(values,size))
function glowPoints(list){
  const points=[],rgb=[],strength=[]
  for(const [,x,y,z,w,cool] of list){
    points.push(x,y,z)
    rgb.push(...(cool?[.46,.79,1]:[1,.51,.12]))
    strength.push(w>5000?5.3:Math.min(1.8,Math.sqrt(w/530)))
  }
  const g=geometry(new T.BufferGeometry(),points,3)
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  g.setAttribute('size',new T.Float32BufferAttribute(strength,1))
  const m=new T.ShaderMaterial({vertexColors:true,transparent:true,blending:T.AdditiveBlending,depthWrite:false,
    vertexShader:`attribute float size;varying vec3 col;
      void main(){vec4 mv=modelViewMatrix*vec4(position,1.);col=color;
        gl_Position=projectionMatrix*mv;gl_PointSize=clamp(size*8800./-mv.z,4.,65.);}`,
    fragmentShader:`varying vec3 col;
      void main(){float d=length(gl_PointCoord-.5)*2.;
      gl_FragColor=vec4(col*(.44*exp(-4.6*d)+1.6*exp(-17.*d)),1.);}`})
  return new T.Points(g,m)
}
function environment(scene){
  const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=512
  const ctx=canvas.getContext('2d'),g=ctx.createLinearGradient(0,0,0,512)
  for(const [p,c] of [[0,'#335689'],[.32,'#7097c3'],[.455,'#f4d6ae'],[.5,'#9e8b72'],[.53,'#303f51'],[1,'#0e1721']])g.addColorStop(p,c)
  ctx.fillStyle=g;ctx.fillRect(0,0,1024,512)
  ctx.fillStyle='#ffddae';ctx.fillRect(170,200,118,36)
  const tex=new T.CanvasTexture(canvas);tex.mapping=T.EquirectangularReflectionMapping;tex.colorSpace=T.SRGBColorSpace
  scene.environment=tex;scene.environmentIntensity=.85
  scene.add(new T.HemisphereLight(0xb4d8ff,0x324052,1.24))
  const sun=new T.DirectionalLight(0xffbe79,3.35)
  sun.position.set(-310,280,170);sun.castShadow=true
  Object.assign(sun.shadow.camera,{left:-424,right:424,top:424,bottom:-424,near:.1,far:980})
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.mapSize.setScalar(2048)
  sun.shadow.bias=-.00024;sun.shadow.normalBias=.23
  scene.add(sun)
  const rim=new T.DirectionalLight(0x77b9ff,2.52);rim.position.set(350,165,-295);scene.add(rim)
  const base=new T.Mesh(new T.PlaneGeometry(3800,3800),new T.ShaderMaterial({
    vertexShader:`varying vec3 coord;void main(){vec4 p=modelMatrix*vec4(position,1.);coord=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}`,
    fragmentShader:`varying vec3 coord;
    void main(){
      vec2 p=coord.xz;
      vec2 q=abs(fract(p/25.+.5)-.5)/fwidth(p/25.);
      float l=1.-min(1.,min(q.x,q.y));
      float grain=fract(sin(dot(floor(p*3.),vec2(12.456,55.23)))*438.5453);
      float edge=length(max(abs(p)-vec2(354.,165.),vec2(0.)));
      vec3 col=mix(vec3(.009,.026,.049),vec3(.002,.006,.014),smoothstep(0.,245.,edge));
      col+=vec3(.03,.06,.083)*l*.22+grain*.0013;
      gl_FragColor=vec4(col,1.);
      #include <colorspace_fragment>
    }`}))
  base.rotation.x=-Math.PI/2;base.position.y=-1.1;scene.add(base)
  const asphalt=new T.Mesh(new T.BoxGeometry(741,1,354),new T.MeshStandardMaterial({color:0x233343,roughness:.61,metalness:.32}))
  asphalt.position.y=-.82;asphalt.receiveShadow=true;scene.add(asphalt)
  const street=[]
  for(let i=-350;i<361;i+=14)for(const z of [-172,172])street.push([0,i,.22,z,410,false])
  for(let i=-163;i<164;i+=14)for(const x of [-367,367])street.push([0,x,.22,i,400,true])
  const streetGlow=glowPoints(street)
  scene.add(streetGlow)
  const rimLine=new T.LineLoop(geometry(new T.BufferGeometry(),[-370,0,-177,370,0,-177,370,0,177,-370,0,177],3),new T.LineBasicMaterial({color:0x68829a}))
  scene.add(rimLine)
  const floors=[]
  for(const [x,z,w,d,c] of [[307,128,68,33,0x465363],[308,157,70,17,0x52606d],[361,136,20,51,0x14465b],[346,136,10,51,0x304356]]){
    const slab=new T.Mesh(new T.BoxGeometry(w,.4,d),new T.MeshStandardMaterial({color:c,metalness:.35}))
    slab.position.set(x,-.25,z);slab.receiveShadow=true
    floors.push(slab);scene.add(slab)
  }
  return {sun,asphalt,rimLine,floors,streetGlow}
}

async function decode(url){
  const bytes=Uint8Array.from(atob(url.slice(url.indexOf(',')+1)),c=>c.charCodeAt(0))
  const result=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(bytes.buffer,'')
  const meshes=[]
  result.scene.updateMatrixWorld(true)
  for(const u of units.slice(1)){
    const root=result.scene.getObjectByName('U'+pad(u.id))
    if(!root)throw Error('缺失模型 '+u.key)
    const m=root.isMesh?root:root.getObjectByProperty('isMesh',true)
    m.matrixWorld.decompose(m.position,m.quaternion,m.scale)
    m.removeFromParent()
    m.material.dispose()
    meshes[u.id]=m
  }
  return meshes
}
function surface(id){
  const m=new T.MeshStandardMaterial({vertexColors:true,roughness:.38,metalness:.56,side:T.DoubleSide})
  m.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      #ifdef USE_COLOR_ALPHA
        if(vColor.a<.2)totalEmissiveRadiance+=2.8*vColor.rgb;
        diffuseColor.a=1.;
      #endif
      if(abs(normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition))).y)>.5){
        diffuseColor.rgb*=.93+.11*fract(sin(dot(floor(vViewPosition.xy*5.),vec2(2.341,5.232)))*234.54);
      }`)
  }
  if(id===2)m.color.set(0x81909b)
  return m
}
export async function sceneView(el,state,callbacks){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(34,1,.55,4000)
  const renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'})
  el.append(renderer.domElement)
  const canvas=renderer.domElement
  renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.14
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false
  const controls=new OrbitControls(camera,canvas)
  controls.enableDamping=true;controls.dampingFactor=.13;controls.enablePan=false;controls.minDistance=24;controls.maxDistance=1580
  controls.minPolarAngle=.1;controls.maxPolarAngle=1.47
  const world=environment(scene)
  const pipes=pipelines();scene.add(pipes.group)
  const models=await decode(low),nodes=[],heights=[],targets=[],boxes=[]
  let close=null,disposed=false
  for(const u of units.slice(1)){
    const g=new T.Group(),m=models[u.id]
    m.material=surface(u.id);m.castShadow=true;m.receiveShadow=true
    m.userData.unit=u.id
    g.position.set(u.x,0,u.z)
    g.add(m,glowPoints(lamps.filter(p=>p[0]===u.id)))
    nodes[u.id]=g;scene.add(g)
    if(u.id<35){
      const platform=new T.Mesh(new T.BoxGeometry(103.92,1,67.94),new T.MeshStandardMaterial({color:0x263746,roughness:.8}))
      platform.position.y=-.69;platform.receiveShadow=true;g.add(platform)
    }
    g.updateMatrixWorld(true)
    const box=new T.Box3().setFromObject(m)
    boxes[u.id]=box;heights[u.id]=box.max.y
    const [x,z]=position(u)
    const size=box.getSize(vector())
    const pick=new T.Mesh(new T.BoxGeometry(u.id===35?69:u.id===36?82:86,Math.max(4,size.y*.4),u.id===35?27:u.id===36?15:51))
    pick.position.set(x,Math.max(2,size.y*.2),z)
    pick.userData.unit=u.id;pick.updateMatrixWorld()
    targets.push(pick)
  }
  const riskUpdate=risks(scene,heights)
  const ray=new T.Raycaster(),pointer=new T.Vector2()
  let anim,over=0,down=null,previous=performance.now(),frame,quality=Math.min(devicePixelRatio,1.5),slow=0
  const visible=u=>state.id?state.id===u.id:!state.region||state.region===u.region
  function selection(){
    for(const u of units.slice(1)){
      const g=nodes[u.id]
      g.visible=visible(u)
      const near=Boolean(close&&g.visible&&(state.id||state.region))
      models[u.id].visible=!near
      if(close)close[u.id].visible=near
    }
    const overview=!state.id&&!state.region
    pipes.group.visible=overview
    world.floors.forEach((m,i)=>m.visible=overview||state.region==='R7'||state.id===(i===0?35:36))
    world.asphalt.visible=world.rimLine.visible=world.streetGlow.visible=overview
    renderer.shadowMap.needsUpdate=true
  }
  function pose(immediate=false){
    selection()
    const box=new T.Box3()
    for(const u of units.slice(1))if(visible(u))box.union(boxes[u.id])
    const home=!state.id&&!state.region
    const center=home?vector(0,5,0):box.getCenter(vector())
    const angles={R1:78,R2:68,R3:80,R4:61,R5:76,R6:32,R7:22,R8:8}
    const yaw=(angles[state.region]??(home?13:state.id===21?158:state.id===33?12:27))*Math.PI/180
    const pitch=(home?32:state.id===33?20:32)*Math.PI/180
    const axis=vector(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch))
    const view=camera.clone()
    view.position.copy(axis);view.lookAt(0,0,0)
    const inv=view.quaternion.clone().invert()
    const f=Math.tan(camera.fov*Math.PI/360)
    let distance=1
    for(const u of units.slice(1)){
      if(!visible(u))continue
      const b=boxes[u.id]
      for(const x of [b.min.x,b.max.x])for(const y of [b.min.y,b.max.y])for(const z of [b.min.z,b.max.z]){
        const p=vector(x,y,z).sub(center).applyQuaternion(inv)
        distance=Math.max(distance,p.z+Math.max(Math.abs(p.x)/(camera.aspect*(home?.92:state.region?.85:.68)),Math.abs(p.y)/(home?.86:state.region?.76:.85))/f)
      }
    }
    if(state.id&&state.id!==33)distance*=.94
    const final=center.clone().addScaledVector(axis,distance)
    if(immediate){
      camera.position.copy(final);controls.target.copy(center);anim=null;controls.update()
    }else anim={from:camera.position.clone(),to:final,start:controls.target.clone(),center,time:performance.now()}
    camera.setViewOffset(el.clientWidth,el.clientHeight,-el.clientWidth*(state.id?.085:0),-el.clientHeight*(home?.035:.005),el.clientWidth,el.clientHeight)
    controls.minDistance=state.id?16:40
  }
  function resize(){
    if(!el.clientHeight)return
    renderer.setPixelRatio(quality)
    renderer.setSize(el.clientWidth,el.clientHeight)
    camera.aspect=el.clientWidth/el.clientHeight
    camera.updateProjectionMatrix()
    pose(true)
  }
  const ro=new ResizeObserver(resize);ro.observe(el);resize()
  function hover(id){
    if(over)models[over].material.emissive.set(0)
    over=id
    if(id)models[id].material.emissive.set(0x704115)
    canvas.style.cursor=id?'pointer':'grab'
    if(!id)callbacks.hover(null)
  }
  function pick(e){
    const rect=canvas.getBoundingClientRect()
    pointer.set((e.clientX-rect.left)/rect.width*2-1,1-(e.clientY-rect.top)/rect.height*2)
    ray.setFromCamera(pointer,camera)
    const hit=ray.intersectObjects(targets.filter(o=>nodes[o.userData.unit].visible),false)[0]
    const hits=ray.intersectObjects(models.filter(o=>nodes[o.userData.unit].visible&&ray.ray.intersectsBox(boxes[o.userData.unit])),false)
    return (hits[0]??hit)?.object.userData.unit??0
  }
  canvas.onpointerdown=e=>{down=[e.clientX,e.clientY];hover(0);anim=null}
  canvas.onpointermove=e=>{
    if(down||e.buttons)return
    const id=pick(e);hover(id)
    if(id)callbacks.hover(units[id],e)
  }
  canvas.onpointerleave=()=>{hover(0);down=null}
  canvas.onpointerup=e=>{
    if(down&&Math.hypot(e.clientX-down[0],e.clientY-down[1])<4){
      const id=pick(e)
      if(id&&state.id!==id)callbacks.select(id)
    }
    down=null
  }
  const proj=vector()
  function project(id){
    const u=units[id],[x,z]=position(u),p=proj.set(x,heights[id]*.8,z).project(camera)
    return [(1+p.x)*el.clientWidth/2,(1-p.y)*el.clientHeight/2,p.z]
  }
  function tick(now){
    frame=requestAnimationFrame(tick)
    const elapsed=now-previous,dt=Math.min(.08,elapsed/1000);previous=now
    if(state.view!=='model'||document.hidden)return
    if(anim){
      const p=Math.min(1,(now-anim.time)/780),a=p*p*(3-2*p)
      camera.position.lerpVectors(anim.from,anim.to,a)
      controls.target.lerpVectors(anim.start,anim.center,a)
      if(p>=1)anim=null
    }
    controls.autoRotate=state.orbit&&!anim
    controls.autoRotateSpeed=1.26
    controls.update(dt)
    if(state.running)pipes.clock.value+=dt*state.speed
    riskUpdate(dt,state,visible,controls.getDistance()*.61/el.clientHeight)
    renderer.render(scene,camera)
    callbacks.label(project)
    slow=elapsed>27?slow+1:Math.max(0,slow-1)
    if(slow>30&&quality>.85){quality=Math.max(.85,quality-.25);renderer.setPixelRatio(quality);slow=0}
  }
  tick(performance.now())
  const ready=decode(high).then(meshes=>{
    if(disposed){meshes.forEach(m=>m.geometry.dispose());return}
    close=meshes
    close.forEach((m,i)=>{m.material=models[i].material;m.castShadow=m.receiveShadow=true;nodes[i].add(m)})
    selection()
  })
  function dispose(){
    disposed=true;cancelAnimationFrame(frame);ro.disconnect();controls.dispose()
    const resources=new Set()
    for(const root of [scene,...targets])root.traverse(o=>{
      if(o.geometry)resources.add(o.geometry)
      if(o.material){resources.add(o.material);if(o.material.map)resources.add(o.material.map)}
    })
    for(const r of resources)r.dispose()
    scene.environment.dispose();world.sun.shadow.dispose();renderer.dispose();renderer.forceContextLoss()
  }
  return {ready,pose,dispose,zoom(factor){
    anim=null
    const v=camera.position.sub(controls.target)
    v.setLength(T.MathUtils.clamp(v.length()*factor,controls.minDistance,controls.maxDistance)).add(controls.target)
    controls.update()
  },navigate(){hover(0);pose()}}
}
