// No membership, group count or frequency ratios enter the dynamics.
function network(seed, size=32, mode='adaptive', strength=.85){
 const tau=2*Math.PI, dt=1/30
 let state=seed>>>0,tick=0
 function random(){
  state=(Math.imul(1664525,state)+1013904223)>>>0
  return state/4294967296
 }
 const clocks=Array.from({length:size},()=>({
  rate:.05+.28*random(),phase:tau*random(),pull:0
 }))
 const weights=new Float64Array(size*size).fill(1)
 const x=new Float64Array(size),y=new Float64Array(size)
 function step(){
  for(let i=0;i<size;i++){
   x[i]=Math.cos(clocks[i].phase);y[i]=Math.sin(clocks[i].phase)
   clocks[i].pull=0
  }
  let budget=0
  for(let i=0;i<size;i++)for(let j=i+1;j<size;j++){
   const k=i*size+j
   // Symmetric plasticity: alignment strengthens a connection over ~12 s.
   if(mode==='adaptive')weights[k]+=(1+.95*(x[i]*x[j]+y[i]*y[j])-weights[k])*dt/12
   const force=weights[k]*(y[j]*x[i]-x[j]*y[i])
   clocks[i].pull+=force;clocks[j].pull-=force
   budget+=weights[k]
  }
  // Match the total interaction budget to the fixed-weight control.
  const scale=mode==='off'?0:strength*(size-1)/(2*budget)
  for(const o of clocks){
   o.pull*=scale
   o.phase+=dt*(tau*o.rate+o.pull)
  }
  tick++
  if(tick%10===0){
   samples.push(clocks.map(o=>o.phase))
   if(samples.length>181)samples.shift()
  }
 }
 const samples=[]
 function disturb(){
  const id=Math.floor(random()*size)
  clocks[id].phase+=Math.PI
  samples.length=0
  return id
 }
 return {clocks,step,disturb,samples,get time(){return tick*dt}}
}

// Read-only analysis. Retain isolated, mutually locked sets; exclude
// ambiguous chains where A locks to B and B to C but A does not lock to C.
function measure(samples,tolerance=.65){
 if(samples.length<61)return {groups:[],triplets:0,links:[],nested:false}
 const n=samples[0].length
 function partition(rows){
  const edges=Array.from({length:n},()=>[])
  for(let i=0;i<n;i++)for(let j=0;j<i;j++){
   let low=Infinity,high=-Infinity
   for(const row of rows){
    const d=row[i]-row[j]
    low=Math.min(low,d);high=Math.max(high,d)
    if(high-low>tolerance)break
   }
   if(high-low<=tolerance){edges[i].push(j);edges[j].push(i)}
  }
  const seen=new Set(),sets=[]
  for(let i=0;i<n;i++){
   if(seen.has(i))continue
   const set=[i];seen.add(i)
   for(const a of set)for(const b of edges[a])if(!seen.has(b)){seen.add(b);set.push(b)}
   if(set.length>1&&set.every(a=>edges[a].length===set.length-1))sets.push(set)
  }
  return sets
 }
 const groups=partition(samples.slice(-61)),links=[]
 const result={groups,triplets:groups.filter(a=>a.length===3).length,links,nested:false}
 if(samples.length<181)return result
 // Require the same membership in three successive 20-second windows.
 const cache={}
 const persistent=groups.filter(g=>[0,60].every(start=>
  partitionCache(start).some(a=>a.join()===g.join())))
 function partitionCache(start){
  return cache[start]??=partition(samples.slice(start,start+61))
 }
 result.persistent=persistent
 const paths=persistent.map(g=>samples.map(row=>g.reduce((s,i)=>s+row[i],0)/g.length))
 // Screen for low-order m:n phase locking between distinct groups.
 // This is a candidate relationship, not proof of a higher oscillator.
 for(let i=0;i<paths.length;i++)for(let j=0;j<i;j++){
  const a=paths[i],b=paths[j]
  if(Math.abs(a.at(-1)-a[0]-b.at(-1)+b[0])<2*Math.PI)continue
  let found=false
  for(let m=1;m<=5&&!found;m++)for(let k=1;k<=5;k++){
   if(m===k)continue
   const gap=a.map((v,t)=>m*v-k*b[t])
   if(Math.max(...gap)-Math.min(...gap)<=tolerance){
    links.push({a:persistent[i],b:persistent[j],m,k});found=true;break
   }
  }
 }
 const linked=(a,b)=>links.some(l=>l.a===a&&l.b===b||l.a===b&&l.b===a)
 const triples=persistent.filter(g=>g.length===3)
 result.nested=triples.some(a=>triples.some(b=>linked(a,b)&&triples.some(c=>linked(a,c)&&linked(b,c))))
 return result
}
if(typeof module!=='undefined')module.exports={network,measure}
