// Tabulated peaks in https://www.mdpi.com/1660-4601/13/11/1128
// Stored in Hz. Each band has equal analytical weight in the source sweep.
const reportedPeaks=[
 [[37,46,91,137,176,281,430].map(x=>x*1e6),[9,19,78,160,224].map(x=>x*1e9),[28,88,127,340].map(x=>x*1e12)],
 [[120e3,240e3,320e3],[12,20,22,30,101,113,185,204].map(x=>x*1e6),[3,7,13,18].map(x=>x*1e9)]
]
const mappedOrders=reportedPeaks.map(bands=>{
 const f=bands.flat()
 return f.map(hz=>(hz/f[0])**(Math.log(3)/Math.log(f.at(-1)/f[0])))
})
// Same passive filter at each branch. No intrinsic collective frequency.
// Each complex state integrates the mean child response and a weaker parent
// response. Gain < 1 at each stage; silent inputs decay to zero.
function responseTree(clocks){
 const nodes=[]
 function branch(children){
  const n={children,x:0,y:0}
  for(const c of children)c.parent=n
  nodes.push(n)
  return n
 }
 const leaves=clocks.map(o=>branch(o.modes))
 const groups=[0,3,6].map(i=>branch(leaves.slice(i,i+3)))
 const root=branch(groups)
 function update(h){
  const a=1-Math.exp(-h/.18)
  for(const n of nodes){
   let x=0,y=0
   for(const child of n.children){
    const weight=child.o?child.o.weight:1
    x+=weight*child.x;y+=weight*child.y
   }
   n.x+=a*(.8*x/n.children.length+.18*(n.parent?.x||0)-n.x)
   n.y+=a*(.8*y/n.children.length+.18*(n.parent?.y||0)-n.y)
  }
  for(const leaf of leaves)for(const m of leaf.children){
   m.feedbackX=.48*leaf.parent.x
   m.feedbackY=.48*leaf.parent.y
  }
 }
 return {update,groups,root,nodes}
}
function responseModel(random=Math.random,connected=true,recursive=true){
 return modalEnsemble(random,connected,{orders:mappedOrders,recursive,build:responseTree})
}

// External rotating probe, solved at steady state on the damped modal bank.
// Carrier motion held fixed. This is a linear small-signal experiment.
function sweepResponse(clocks,recursive=true){
 const result=[]
 for(let bin=0;bin<=240;bin++){
  const hz=.04*80**(bin/240),w=2*Math.PI*hz
  const feedback=Array.from({length:3},()=>[0,0])
  let leaves,groups,root
  const filter=(x,y,q)=>[(x+q*y)/(1+q*q),(y-q*x)/(1+q*q)]
  const combine=(children,parent)=>{
   let x=0,y=0
   for(const p of children){x+=p[0];y+=p[1]}
   return filter(.8*x/children.length+.18*parent[0],.8*y/children.length+.18*parent[1],w*.18)
  }
  groups=feedback;root=[0,0]
  for(let pass=0;pass<(recursive?16:1);pass++){
   leaves=clocks.map((o,i)=>{
    const g=groups[Math.floor(i/3)],k=recursive?.48:0
    return combine(o.modes.map(m=>filter(1+k*g[0],k*g[1],(w-2*Math.PI*m.hz)/(.32+.65*m.hz))),g)
   })
   groups=[0,3,6].map(i=>combine(leaves.slice(i,i+3),root))
   root=combine(groups,[0,0])
  }
  result.push({hz,levels:[...leaves,...groups,root].map(v=>Math.hypot(...v))})
 }
 return result
}
// Separate physical-frequency reference; linewidths are assumed, not measured.
function sourceResponse(index,hz){
 const bands=reportedPeaks[index]
 return bands.reduce((s,band)=>s+band.reduce((v,f)=>v+1/(1+(20*Math.log(hz/f))**2),0)/band.length,0)/bands.length
}
// Relative-phase trajectory, invariant to a common rotation. Compare the
// shifted trio with all six undisturbed voices, subtracting a matched replay.
function recoveryPoint(live,reference){
 let x=0,y=0
 for(let a=0;a<3;a++)for(let b=3;b<9;b++){
  const d=(live[a].phase-reference[a].phase)-(live[b].phase-reference[b].phase)
  x+=Math.cos(d);y+=Math.sin(d)
 }
 return {similarity:x/18,residual:y/18}
}
function recoveryStats(path){
 const tail=path.slice(-32)
 const returned=tail.every(p=>p.similarity>.90)
 let recovery=null,run=0
 for(let i=0;i<path.length;i++){
  run=path[i].similarity>.90?run+1:0
  if(run===32&&recovery===null)recovery=(i-30)/4
 }
 // Reject one-way relaxation: count alternating excursions beyond a deadband.
 const turns=[]
 let sign=0
 for(let i=0;i<128;i++){
  const v=path[i].residual
  if(Math.abs(v)>.08&&Math.sign(v)!==sign){turns.push(i);sign=Math.sign(v)}
 }
 const periods=turns.slice(2).map((x,i)=>(x-turns[i])/4)
 const mean=periods.reduce((a,b)=>a+b,0)/periods.length
 const rms=a=>Math.sqrt(a.reduce((s,p)=>s+p.residual**2,0)/a.length)
 const regular=periods.length>=5&&periods.every(v=>Math.abs(v-mean)<.25*mean)
 const peak=regular&&rms(path.slice(0,128))>2*rms(path.slice(128))?1/mean:null
 return {returned,recovery,peak,turns:turns.length}
}
if(typeof module!=='undefined')module.exports={responseModel,reportedPeaks,sourceResponse,sweepResponse,recoveryPoint,recoveryStats}
