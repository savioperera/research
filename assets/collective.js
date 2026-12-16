// The dynamics never read the measurements below.
function createEnsemble(random=Math.random,mode='full'){
 const clocks=[660,440,550,330,220,275,110,165,82.5].map(pitch=>({
  pitch,rate:.21+.19*random(),phase:2*Math.PI*random(),drift:0,pull:0,weight:1,amplitude:1
 }))
 const trios=[0,3,6].map(i=>({members:clocks.slice(i,i+3)}))
 function couple(){
  for(const g of trios){
   g.x=0;g.y=0
   for(const o of g.members){
    o.x=Math.cos(o.phase);o.y=Math.sin(o.phase)
    g.x+=o.weight*o.x/3;g.y+=o.weight*o.y/3
   }
  }
  for(const g of trios){
   g.pull=0
   if(mode==='full'||mode==='phase')for(const other of trios)if(other!==g)
    g.pull+=.24*(g.x*other.y-g.y*other.x)
   for(const o of g.members){
    // Slower natural phases modulate faster amplitudes and susceptibility.
    // Smoothly suppress contributions from nearly identical rates.
    let slow=0,n=0
    if(mode==='full')for(const a of clocks){
     const distance=Math.min(1,Math.max(0,(o.rate-a.rate)/.09))
     slow+=distance*a.x*a.weight
     n+=distance*a.weight
    }
    o.amplitude=1+.45*slow/Math.max(1,n)
    const local=g.y*o.x-g.x*o.y
    o.pull=mode==='off'?0:o.weight*(.72*local+g.pull)*o.amplitude
   }
  }
 }
 function step(h){
  couple()
  for(const o of clocks){
   o.drift+=.062*Math.sqrt(h)*(2*random()-1)-.28*h*o.drift
   o.phase+=h*(2*Math.PI*o.rate+o.drift+o.pull)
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

// 4 samples/s for 64 s. Hann window; examine 0.03125–1 Hz only.
function analyzeEnsemble(samples){
 const tau=Math.PI*2
 function spectrum(rows,i){
  const N=rows.length,avg=rows.reduce((s,r)=>s+r.row[i],0)/N
  const data=rows.map((r,j)=>(r.row[i]-avg)*(.5-.5*Math.cos(tau*j/(N-1))))
  const power=[0]
  for(let k=1;k<=N/4;k++){
   let x=0,y=0
   for(let j=0;j<N;j++){
    const a=tau*j*k/N
    x+=data[j]*Math.cos(a);y+=data[j]*Math.sin(a)
   }
   power.push(x*x+y*y)
  }
  const peak=power.indexOf(Math.max(...power.slice(2)),2)
  const peaks=[]
  for(let k=2;k<power.length-1;k++)
   if(power[k]>power[k-1]&&power[k]>=power[k+1]&&power[k]>=.1*power[peak])peaks.push(k)
  return {power,peak,hz:peak*4/N,peaks}
 }
 const spectra=Array.from({length:13},(_,i)=>spectrum(samples,i))
 const halves=[samples.slice(0,128),samples.slice(128)]
 const stable=halves.every(rows=>{
  const hz=spectrum(rows,12).hz
  return Math.abs(hz-spectra[12].hz)<=1/32 && [0,1,2].every(i=>{
   const j=(i+1)%3
   let x=0,y=0
   for(const r of rows){
    const d=r.angles[i]-r.angles[j]
    x+=Math.cos(d);y+=Math.sin(d)
   }
   return Math.hypot(x,y)/rows.length>=.9 &&
    rows.reduce((s,r)=>s+r.strength[i],0)/rows.length>=.6 &&
    Math.abs(spectrum(rows,9+i).hz-hz)<=1/32
  })
 })
 // A distinct peak in the composite cannot by itself establish a new clock.
 const distinct=spectra.slice(0,12).every(s=>s.peaks.every(k=>Math.abs(k-spectra[12].peak)>1))
 // Require a rescaled pattern of >=3 peaks in a member, its trio and the whole.
 // The scale must change by at least 25% at each step.
 function resembles(a,b){
  const scale=b.peak/a.peak
  return a.peaks.length>=3&&a.peaks.length===b.peaks.length&&
   (scale>=1.25||scale<=.8)&&a.peaks.every((p,i)=>Math.abs(p*scale-b.peaks[i])<=1)
 }
 const repeated=spectra.slice(0,9).some((a,i)=>{
  const b=spectra[9+Math.floor(i/3)]
  return resembles(a,b)&&resembles(b,spectra[12])
 })
 return {stable,distinct,repeated,spectra}
}
if(typeof module!=='undefined')module.exports={createEnsemble,analyzeEnsemble}
