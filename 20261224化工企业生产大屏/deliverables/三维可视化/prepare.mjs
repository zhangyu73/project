import {NodeIO} from '@gltf-transform/core'
import {ALL_EXTENSIONS} from '@gltf-transform/extensions'
import {meshopt, simplify, weld} from '@gltf-transform/functions'
import {MeshoptEncoder,MeshoptSimplifier} from 'meshoptimizer'
import {readFileSync,writeFileSync} from 'node:fs'
import {marked} from 'marked'

const tables=path=>marked.lexer(readFileSync('../../'+path+'.md','utf8')).filter(t=>t.type==='table').map(t=>t.rows.map(row=>row.map(c=>c.text)))
const [nodes,,...others]=tables('01-装置前后置关系')
const flows=others.find(t=>t.length===61)
const specs=tables('02-产线与设计图清单').find(t=>t.length===36)
const risks=tables('03-风险标注规范').find(t=>t.length===35)
const keys='ALL TK-CRUDE CDU-1 CDU-2 CDU-3 DCU ARDS FCC GFU MTBE ALK HCU VGO-HDS DHT KHT NHT CCR ARE TDP PX PTA ECU PYG BD PE PP EOEG SM OXO LUB H2 AGU SRU FLARE WWT TK-PROD LOAD'.split(' ')
const units=keys.map((key,id)=>{
  if(!id)return {id,key,name:'全厂总览',image:0}
  const image=Math.min(id,35), [,region,title,devices]=specs[image]
  const [,hazard,area,medium,note]=risks[image-1]
  const [,,,,amount,input,output]=nodes.find(n=>n[0]===key)
  return {id,key,image,region,name:id===35?'成品罐区':id===36?'装车与码头':title,
    devices,hazard:['','重大','较大','一般','低'].indexOf(hazard),area:['','一级','二级','三级','四级'].indexOf(area),
    medium,note,amount,input,output}
})
if(!flows||units.slice(1).some(u=>u.area<1||u.hazard<1))throw Error('风险或管线数据不完整')
writeFileSync('src/plant.json',JSON.stringify({units,flows,blends:nodes.filter(n=>['GB','DB'].includes(n[0]))},null,2))
await Promise.all([MeshoptEncoder.ready,MeshoptSimplifier.ready])
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.encoder':MeshoptEncoder})
for(const name of ['overview','close']){
  const doc=await io.read('../../.render/plant.glb')
  if(name==='overview')await doc.transform(weld(),simplify({simplifier:MeshoptSimplifier,ratio:.24,error:.015}))
  await doc.transform(meshopt({encoder:MeshoptEncoder,level:'high',quantizePosition:15}))
  console.log(name,doc.getRoot().listMeshes().reduce((s,m)=>s+m.listPrimitives()[0].getIndices().getCount()/3,0))
  await io.write('src/'+name+'.glb',doc)
}
