import data from '../../../plant.json'
export const {units,flows,blends}=data
export const groups=['全厂总览','原油与常减压','焦化与渣油','催化与气体加工','加氢与精制','重整与芳烃','乙烯与化工','调和储运与出厂','公用工程与环保']
export const grade=['','重大风险','较大风险','一般风险','低风险']
export const zone=['','一级区域','二级区域','三级区域','四级区域']
export const colors=['','#ff3b30','#ff9500','#ffd60a','#0a84ff']
export const pad=n=>String(n).padStart(2,'0')
export const rows=[
  [31,32,33,30,28,34,26],
  [2,6,7,11,16,19,23],
  [3,5,8,12,17,21,22],
  [4,13,9,15,18,24,25],
  [1,14,10,29,20,27,35]
]
rows.forEach((row,j)=>row.forEach((id,i)=>Object.assign(units[id],{x:(i-3)*104,z:(j-2)*68})))
Object.assign(units[36],{x:312,z:136})
export const position=u=>[u.x+(u.id===35?-5:0),u.z+(u.id===36?15:u.id===35?-8:0)]
export const byCode=Object.fromEntries(units.map(u=>[u.key,u]))

