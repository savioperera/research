// Read-only diagnostics. Time series are sampled at 4 Hz, with unwrapped phases.
function timingStudy(){
 const {cos,sin,atan2,hypot,PI}=Math
 const average=a=>a.reduce((x,y)=>x+y,0)/a.length
 function circular(a){
  const x=average(a.map(cos)),y=average(a.map(sin))
  return {angle:atan2(y,x),strength:hypot(x,y)}
 }
 // A pair must traverse different numbers of cycles and preserve the same
 // generalized phase across both halves, not simply pass near a ratio.
 function ratios(rows){
  const matches=[]
  for(let i=0;i<9;i++)for(let j=i+1;j<9;j++){
   const cycles=k=>(rows.at(-1)[k]-rows[0][k])/(2*PI)
   const [slow,fast]=cycles(i)<cycles(j)?[i,j]:[j,i]
   if(cycles(fast)-cycles(slow)<2)continue
   for(const [m,n] of [[2,1],[3,2],[3,1],[4,3],[5,4],[5,3]]){
    const gaps=rows.map(r=>m*r[slow]-n*r[fast])
    if(Math.max(...gaps)-Math.min(...gaps)>1.6)continue
    const mid=Math.floor(gaps.length/2)
    if([gaps.slice(0,mid),gaps.slice(mid)].every(a=>circular(a).strength>.92))
     matches.push({slow,fast,ratio:m+':'+n})
   }
  }
  return matches
 }
 // Check for a temporary oscillation in relative phase after the disturbance.
 // Remove a linear trend before comparing equal-length 16-second windows.
 function spectrum(signal){
  const mean=average(signal),n=signal.length,center=(n-1)/2
  const slope=signal.reduce((s,v,i)=>s+(i-center)*v,0)/(n*(n*n-1)/12)
  const data=signal.map((v,i)=>(v-mean-(i-center)*slope)*(.5-.5*cos(2*PI*i/(n-1))))
  return Array.from({length:17},(_,k)=>{
   let x=0,y=0
   data.forEach((v,i)=>{x+=v*cos(2*PI*k*i/n);y+=v*sin(2*PI*k*i/n)})
   return 4*hypot(x,y)/n
  })
 }
 function evaluate(before,after){
  const offsets=[]
  for(let a=0;a<3;a++)for(let b=3;b<9;b++){
   const base=circular(before.map(r=>r[a]-r[b]))
   if(base.strength>=.9)offsets.push({a,b,angle:base.angle})
  }
  if(offsets.length<9)return {pairs:offsets.length,returned:null,peak:null}
  const score=r=>average(offsets.map(({a,b,angle})=>cos(r[a]-r[b]-angle)))
  const residual=r=>average(offsets.map(({a,b,angle})=>sin(r[a]-r[b]-angle)))
  const reference=spectrum(before.map(residual))
  const early=spectrum(after.slice(0,64).map(residual))
  const late=spectrum(after.slice(64).map(residual))
  const k=early.indexOf(Math.max(...early.slice(1)),1)
  const transient=k>=3&&k<16&&early[k]>.12&&early[k]>2*Math.max(reference[k],late[k])
  const returned=after.slice(-24).every(r=>score(r)>.9)
  return {pairs:offsets.length,returned,peak:transient?k/16:null}
 }
 const history=[],trials=[]
 let pending=null,matches=null
 function clear(){
  history.length=0;pending=null;matches=null
 }
 function disturb(clocks){
  if(pending||history.length<64)return false
  pending={before:history.slice(-64),after:[]}
  for(const o of clocks.slice(0,3))o.phase+=PI
  history.length=0;matches=null
  return true
 }
 function sample(clocks){
  const row=clocks.map(o=>o.phase)
  history.push(row)
  if(history.length>256)history.shift()
  if(history.length===256)matches=ratios(history)
  if(pending){
   pending.after.push(row)
   if(pending.after.length===128){
    trials.push(evaluate(pending.before,pending.after))
    pending=null
    history.length=0
   }
  }
 }
 function repeat(){
  const peaks=trials.slice(-3).map(t=>t.peak)
  return peaks.length===3&&peaks.every(Boolean)&&Math.max(...peaks)-Math.min(...peaks)<=1/16
 }
 return {sample,clear,disturb,repeat,ratios,evaluate,trials,get matches(){return matches},
  get remaining(){return pending?Math.ceil((128-pending.after.length)/4):0},
  get warmup(){return Math.max(0,Math.ceil((64-history.length)/4))}}
}
if(typeof module!=='undefined')module.exports=timingStudy
