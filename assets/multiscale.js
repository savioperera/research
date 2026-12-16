// Keep the original narrow-band model in collective.js for comparison.
function multiScale(random=Math.random,connected=true){
 const {cos,sin,PI,exp,log2}=Math,tau=2*PI
 const notes=Array.from({length:21},(_,i)=>55*2**(Math.floor(i/5)+[0,2,4,7,9][i%5]/12))
 const clocks=Array.from({length:9},(_,i)=>{
  const rate=.82*2**(-.43*i+.24*(random()-.5))
  const pitch=notes.reduce((a,b)=>Math.abs(log2(b/(rate*880)))<Math.abs(log2(a/(rate*880)))?b:a)
  return {rate,pitch,phase:tau*random(),amplitude:1,weight:1,drift:0,pull:0,speed:rate}
 })
 const trios=[0,3,6].map(i=>({members:clocks.slice(i,i+3)}))
 function couple(){
  for(const g of trios){
   g.x=g.y=g.signal=0
   for(const o of g.members){
    o.x=cos(o.phase);o.y=sin(o.phase)
    // A rounded pulse with its DC component removed. No target ratios.
    o.signal=o.amplitude*((1+o.x)**3/8-5/16)
    g.x+=o.weight*o.x/3;g.y+=o.weight*o.y/3
    g.signal+=o.weight*o.signal/3
   }
  }
  for(const g of trios){
   const remote=trios.reduce((s,b)=>b===g?s:s+b.signal,0)/2
   for(const o of g.members){
    const near=(3*g.signal-o.weight*o.signal)/2
    const drive=connected?o.weight*(near+.8*remote):0
    const response=-o.y*(1+1.6*o.x)
    // Bound phase pulling to keep distinct timescales even during coincidences.
    o.pull=.21*Math.tanh(4*drive*response)
    o.drive=drive
   }
  }
 }
 function step(h){
  couple()
  for(const o of clocks){
   o.drift+=.016*Math.sqrt(h)*(random()*2-1)-.26*h*o.drift
   const r=o.amplitude
   // Polar limit cycle with radial relaxation and mild amplitude–phase coupling.
   o.amplitude+=h*r*(.48*(1-r*r)+.58*o.drive)
   const speed=o.rate*(1+o.pull+.08*(r-1)+o.drift)
   o.phase+=tau*h*speed
   o.speed+=(speed-o.speed)*(1-exp(-h/1.5))
  }
 }
 function sample(){
  couple()
  const row=clocks.map(o=>o.amplitude*o.x)
  for(let i=0;i<9;i+=3)row.push((row[i]+row[i+1]+row[i+2])/3)
  row.push((row[9]+row[10]+row[11])/3)
  return {row,angles:trios.map(g=>Math.atan2(g.y,g.x)),strength:trios.map(g=>Math.hypot(g.x,g.y))}
 }
 return {clocks,trios,couple,step,sample}
}
if(typeof module!=='undefined')module.exports=multiScale
