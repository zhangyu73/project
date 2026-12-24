import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {byCode,flows,position} from './areas.js'

const V=(...v)=>new T.Vector3(...v)
const ends={GB:[276,132],DB:[290,132],出厂:[312,159],航煤罐区:[312,132],沥青出厂:[310,154],边界:[-383,154],外购甲醇:[-123,187],外购醋酸:[124,187],各装置:[-358,-164]}
function locate(k){
  if(ends[k])return ends[k]
  return position(byCode[k])
}
const media=[
  [/原油/,0x4c5667],[/渣油|沥青/,0xae4338],[/尾油/,0xf0803e],[/柴油|AGO/,0xf2a73b],
  [/汽油|烷基化/,0x62c995],[/LPG|C4|丙烯/,0x82cbff],[/酸性气/,0xbba535],
  [/苯|PX|C8/,0xbba1e2],[/排放气/,0xeb6243],[/航煤/,0x5cd6dc],[/氢|乙烯/,0xe1f6ff],
  [/蜡油|VGO/,0xbb8559],[/石脑油/,0xffd589]
]
function path(points){
  const curve=new T.CurvePath()
  let prev=points[0]
  for(let i=1;i<points.length-1;i++){
    const a=points[i-1],p=points[i],c=points[i+1]
    const r=Math.min(2.4,p.distanceTo(a)*.35,p.distanceTo(c)*.35)
    const start=p.clone().addScaledVector(a.clone().sub(p).normalize(),r)
    const end=p.clone().addScaledVector(c.clone().sub(p).normalize(),r)
    curve.add(new T.LineCurve3(prev,start))
    curve.add(new T.QuadraticBezierCurve3(start,p,end))
    prev=end
  }
  curve.add(new T.LineCurve3(prev,points.at(-1)))
  return curve
}
export function pipelines(){
  const group=new T.Group(),sections=[],posts=[],clock={value:0}
  function route(pts,hex,r,dash=false){
    const points=pts.map(p=>V(...p)).filter((p,i,a)=>!i||p.distanceToSquared(a[i-1])>.001)
    const curve=path(points),length=curve.getLength()
    const g=new T.TubeGeometry(curve,Math.max(28,Math.ceil(length/1.6)),r,6,false)
    const uv=g.attributes.uv,c=new T.Color(hex),rgb=[]
    for(let j=0;j<uv.count;j++){
      uv.setXY(j,uv.getX(j)*length,dash?1:0)
      rgb.push(c.r,c.g,c.b)
    }
    g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
    sections.push(g)
    for(let i=1;i<points.length;i++){
      const a=points[i-1],b=points[i],dist=a.distanceTo(b)
      if(dist<14||a.y!==b.y)continue
      for(let k=0;k<Math.ceil(dist/25);k++){
        const st=a.clone().lerp(b,(k+.5)/Math.ceil(dist/25))
        posts.push([st.x,(st.y-r)/2,st.z,.44,st.y-r,.44],[st.x,st.y-r-.16,st.z,1.72,.32,1.72])
      }
    }
  }
  const trunk=(a,b,h,t=0)=>{
    const [x,z]=a,[p,q]=b
    const dz=z>170?z:z+23+t
    const dq=q>170?q:q+23+t
    const X=x+(p>x?46:-46)+t
    return [[x,2,z],[x,h,z],[x,h,dz],[X,h,dz],[X,h,dq],[p,h,dq],[p,h,q],[p,2,q]]
  }
  function loop(key,hex){
    const [x,z]=locate(key)
    route([[x,5,z],[x-15,10,z],[x-15,10,z+17],[x+18,10,z+17],[x+18,10,z],[x,5,z]],hex,.83,true)
  }
  for(const [num,src,dst,label,value,phase] of flows){
    const i=+num
    if(i===23){loop('FCC',0xf1ab51);continue}
    if(i===27||i===54)continue
    const from=locate(src.split('/').at(-1)),to=locate(dst.split('/')[0])
    const h=(phase.startsWith('气')?13.6:5.8+(i%3)*2.35)+i%4*.31
    const color=media.find(([re])=>re.test(label))?.[1]??0xb6c4c9
    const amount=value==='—'?53:value.split('/').reduce((a,v)=>a+Number(v),0)
    route(trunk(from,to,h,(i%5-2)*1.12),color,.43+Math.sqrt(amount)*.132,i>=58)
    if(i===38)route(trunk(from,ends.DB,h+.9),color,.51)
  }
  loop('TDP',0xbba1e2);loop('SM',0xffd589)
  route(trunk(locate('BD'),locate('MTBE'),14.9),0x8bd7ff,.63,true)
  route(trunk(locate('BD'),locate('ALK'),14.3),0x8bd7ff,.59,true)
  const h=16
  route([[-159,h,-108],[55,h,-108],[55,h,39],[-159,h,39],[-159,h,-108]],0xeefaff,.86)
  for(const key of ['H2','CCR','DHT','KHT','ARDS','HCU','VGO-HDS']){
    const [x,z]=locate(key)
    const a=[[x,4,z],[x,h,z],[x,h,z< -55?-108:39]]
    if(x>55)a.push([55,h,-108])
    route(key==='H2'||key==='CCR'?a:a.reverse(),0xf1f9ff,.59)
  }
  const mat=new T.ShaderMaterial({uniforms:{t:clock},vertexColors:true,
    vertexShader:`varying vec3 col;varying vec2 along;varying float sun;
      void main(){col=color;along=uv;sun=0.57+0.41*dot(normal,normalize(vec3(-0.6,1.,0.35)));
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform float t;varying vec3 col;varying vec2 along;varying float sun;
      void main(){
        if(along.y>.5 && mod(along.x,8.)>5.)discard;
        float m=mod(along.x-t*14.,43.);
        float a=smoothstep(31.,42.,m);
        gl_FragColor=vec4(col*(sun+a*1.4)+vec3(.55,.65,.64)*a*a,1.);
        #include <colorspace_fragment>
      }`})
  const tubes=new T.Mesh(mergeGeometries(sections),mat)
  sections.forEach(g=>g.dispose());group.add(tubes)
  const supports=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshStandardMaterial({color:0x75838f,metalness:.54}),posts.length)
  posts.forEach(([x,y,z,w,d,l],j)=>supports.setMatrixAt(j,new T.Matrix4().makeScale(w,d,l).setPosition(x,y,z)))
  group.add(supports)
  return {group,clock}
}
