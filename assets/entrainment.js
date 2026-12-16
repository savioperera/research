function frequencyTest(c){
 const ratios=[[2,1],[3,2],[3,1],[4,3],[5,4],[5,3]]
 const tests=[]
 for(let fast=0;fast<8;fast++)for(let slow=fast+1;slow<9;slow++)
  for(const [m,n] of ratios)tests.push({fast,slow,m,n,error:Math.abs(Math.log(c[fast].rate*n/(c[slow].rate*m)))})
 const target=tests.reduce((a,b)=>a.error<b.error?a:b)
 function gap(row){return target.m*row[target.slow]-target.n*row[target.fast]}
 function score(rows,{fast,slow,m,n}=target){
  let min=Infinity,max=-Infinity,x=0,y=0
  for(const row of rows){
   const d=m*row[slow]-n*row[fast]
   min=Math.min(min,d);max=Math.max(max,d)
   if(max-min>1.8)return null
   x+=Math.cos(d);y+=Math.sin(d)
  }
  return Math.hypot(x,y)/rows.length>=.90?Math.atan2(y,x):null
 }
 function shift(clocks,dt){
  const o=clocks[target.fast]
  o.phase+=2*Math.PI*dt*o.rate*.20
 }
 function outcome(before,during,after){
  const initial=score(before),final=score(after)
  const broken=initial!==null&&during.some(r=>Math.cos(gap(r)-initial)<Math.cos(1.8))
  const restored=broken&&final!==null&&Math.cos(initial-final)>=Math.cos(.65)
  return {initial,broken,restored}
 }
 return {tests,target,score,shift,outcome}
}
if(typeof module!=='undefined')module.exports=frequencyTest
