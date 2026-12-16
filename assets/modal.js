// Illustrative harmonic resonators. Each object's self-sustaining carrier
// drives two damped modes. No prescribed phase, shared tempo or group reset.
function modalEnsemble(random=Math.random,connected=true,config=null){
 const base=multiScale(random,false),{clocks,trios}=base
 const tau=2*Math.PI
 const modes=[]
 clocks.forEach((o,i)=>{
  o.resonance=0
  const orders=config?.orders[i]||[1,2,3]
  o.modes=orders.map(order=>{
   const m={o,order,group:Math.floor(i/3),hz:order*o.rate,
    gain:Math.sqrt(3/orders.length)/Math.sqrt(order),x:0,y:0,neighbors:[]}
   modes.push(m)
   return m
  })
 })
 // A Lorentzian response limits exchange to overlapping modal bands.
 if(connected)for(const a of modes)for(const b of modes){
  if(a.o===b.o)continue
  const mismatch=2*(a.hz-b.hz)/(a.hz+b.hz)
  const gain=(a.group===b.group?1:.65)*b.gain/(1+(mismatch/.065)**2)
  if(gain>.003)a.neighbors.push({b,gain})
 }
 const tree=connected&&config?.recursive?config.build(clocks):null
 function couple(){
  for(const m of modes){
   const p=m.order*m.o.phase
   m.u=Math.cos(p);m.v=Math.sin(p)
  }
  for(const g of trios){
   g.x=g.y=0
   for(const o of g.members){
    o.x=o.modes[0].u;o.y=o.modes[0].v
    g.x+=o.x*o.weight/3;g.y+=o.y*o.weight/3
    let pull=0,drive=0,power=0
    for(const m of o.modes){
     let x=0,y=0
     for(const {b,gain} of m.neighbors){
      const a=gain*b.o.weight*b.o.amplitude
      x+=a*b.u;y+=a*b.v
     }
     m.fx=(x+(m.feedbackX||0))*o.weight;m.fy=(y+(m.feedbackY||0))*o.weight
     // Quadrature changes phase; in-phase energy changes amplitude.
     pull+=m.gain*(m.y*m.u-m.x*m.v)
     drive+=m.gain*(m.x*m.u+m.y*m.v)
     m.energy=Math.hypot(m.x,m.y)
     power+=m.energy*m.gain
    }
    o.pull=.16*Math.tanh(1.6*pull)*o.weight
    o.drive=Math.tanh(drive)
    o.resonance=Math.tanh(power)
   }
  }
 }
 function step(h){
  couple()
  if(tree)tree.update(h)
  // Exact free rotation and decay, midpoint approximation for forcing.
  for(const m of modes){
   const angle=tau*m.hz*h/2,cs=Math.cos(angle),sn=Math.sin(angle)
   const loss=1-Math.exp(-h*(.32+.65*m.hz))
   const u=(1-loss)*(cs*m.x-sn*m.y)+loss*m.fx
   const v=(1-loss)*(sn*m.x+cs*m.y)+loss*m.fy
   m.x=cs*u-sn*v;m.y=sn*u+cs*v
  }
  for(const o of clocks){
   o.drift+=.016*Math.sqrt(h)*(random()*2-1)-.26*h*o.drift
   o.amplitude+=h*o.amplitude*(.48*(1-o.amplitude**2)+.22*o.drive)
   const speed=o.rate*(1+o.pull+o.drift)
   o.phase+=tau*h*speed
   o.speed+=(speed-o.speed)*(1-Math.exp(-h/1.5))
  }
 }
 function sample(){
  couple()
  const row=clocks.map(o=>o.amplitude*o.x)
  for(let i=0;i<9;i+=3)row.push((row[i]+row[i+1]+row[i+2])/3)
  row.push((row[9]+row[10]+row[11])/3)
  return {row,angles:trios.map(g=>Math.atan2(g.y,g.x)),strength:trios.map(g=>Math.hypot(g.x,g.y))}
 }
 return {clocks,trios,couple,step,sample,tree}
}
if(typeof module!=='undefined')module.exports=modalEnsemble
