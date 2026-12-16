// Two independent generators with the same seed. Neither uses the audio RNG.
function matchedClocks(create,seed){
 function stream(){
  let state=seed>>>0
  const next=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296)
  next.get=()=>state
  next.set=value=>{state=value}
  return next
 }
 const rng=stream(),live=create(rng,true),control=create(stream(),false)
 function snapshot(){
  const copy=stream(),replay=create(copy,true)
  copy.set(rng.get())
  live.clocks.forEach((o,i)=>{
   const to=replay.clocks[i]
   for(const key of ['phase','amplitude','weight','drift','speed'])to[key]=o[key]
   o.modes?.forEach((m,j)=>{
    for(const key of ['x','y','feedbackX','feedbackY'])to.modes[j][key]=m[key]
   })
  })
  live.tree?.nodes.forEach((n,i)=>{replay.tree.nodes[i].x=n.x;replay.tree.nodes[i].y=n.y})
  return replay
 }
 function step(dt){
  live.clocks.forEach((o,i)=>control.clocks[i].weight=o.weight)
  live.step(dt);control.step(dt)
 }
 return {live,control,step,snapshot}
}

// Read-only comparison at 4 Hz. Test the same pair, ratio and interval
// in both worlds. A shared phase offset need not be zero.
function compareTiming(){
 const frames=[],levels=new Float64Array(9)
 let pairs=[],ticks=0
 const ratios=[[1,1],[2,1],[3,2],[3,1],[4,3],[5,4],[5,3]]
 function reset(){
  frames.length=0;levels.fill(0);pairs=[];ticks=0
 }
 function score(start,fast,slow,m,n,offset){
  let x=0,y=0,low=Infinity,high=-Infinity
  for(let i=start;i<frames.length;i++){
   const row=frames[i],d=m*row[slow+offset]-n*row[fast+offset]
   x+=Math.cos(d);y+=Math.sin(d)
   low=Math.min(low,d);high=Math.max(high,d)
  }
  return {strength:Math.hypot(x,y)/(frames.length-start),span:high-low}
 }
 function sample(live,control){
  if(++ticks%15)return
  frames.push([...live,...control].map(o=>o.weight>=.95?o.phase:NaN))
  if(frames.length>193)frames.shift()
  if(ticks%60!==0)return
  pairs=[];levels.fill(0)
  for(let i=0;i<live.length;i++)for(let j=i+1;j<live.length;j++){
   const [fast,slow]=live[i].rate>live[j].rate?[i,j]:[j,i]
   const seconds=Math.max(24,Math.ceil(3/live[slow].rate))
   const start=frames.length-1-4*seconds
   if(start<0||!Number.isFinite(frames[start][j]+frames.at(-1)[j]))continue
   for(const [m,n] of ratios){
    const a=score(start,fast,slow,m,n,0)
    if(!(a.strength>=.90&&a.span<=1.8))continue
    const b=score(start,fast,slow,m,n,9)
    const lead=a.strength-b.strength
    if(!(lead>=.15))continue
    pairs.push({fast,slow,ratio:m+':'+n,live:a.strength,control:b.strength,seconds})
    const strength=Math.min(1,.55+lead)
    for(const id of [fast,slow])levels[id]=Math.max(levels[id],strength)
   }
  }
 }
 return {sample,reset,levels,get pairs(){return pairs}}
}
if(typeof module!=='undefined')module.exports={matchedClocks,compareTiming}
