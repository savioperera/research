// Continuous orchestral layers. All envelopes come from the running model.
function createHall(ac,clocks,trios){
 const mix=ac.createGain(),output=ac.createGain(),limiter=ac.createDynamicsCompressor()
 limiter.threshold.value=-15;limiter.knee.value=10;limiter.ratio.value=6
 limiter.attack.value=.008;limiter.release.value=.4
 output.gain.value=0
 mix.connect(limiter);limiter.connect(output);output.connect(ac.destination)
 const room=ac.createConvolver(),wet=ac.createGain(),tone=ac.createBiquadFilter()
 tone.type='lowpass';tone.frequency.value=3400
 const impulse=ac.createBuffer(2,Math.floor(ac.sampleRate*4.6),ac.sampleRate)
 let seed=7261
 for(let ch=0;ch<2;ch++){
  const data=impulse.getChannelData(ch)
  for(let j=0;j<data.length;j++){
   seed=seed*16807%2147483647
   const t=j/ac.sampleRate-.035
   if(t>0)data[j]=(2*seed/2147483647-1)*Math.min(1,t*20)*Math.exp(-1.42*t)
  }
 }
 room.buffer=impulse;wet.gain.value=.36
 mix.connect(tone);tone.connect(room);room.connect(wet);wet.connect(limiter)
 // Harmonics above the fundamental, from the solo flute to the full ensemble.
 const voices=[
  [.09,.035,.006,.002,0], // Tubulin
  [.21,.10,.035,.012,.004], // Microtubule
  [.32,.18,.08,.04,.018], // Neuron
  [.29,.15,.06,.04,.015], // Network
  [.14,.26,.09,.025,.01], // Brain
  [.34,.15,.085,.035,.015], // Human
  [.38,.13,.04,.012,.004], // Earth
  [.25,.10,.05,.02,.01], // Solar system
  [.32,.21,.09,.05,.02] // Milky Way
 ].map(h=>ac.createPeriodicWave(new Float32Array(7),new Float32Array([0,1,...h])))
 const wave=voices[3]
 function part(freq,pan,rich){
  const osc=ac.createOscillator(),gain=ac.createGain(),stereo=ac.createStereoPanner()
  if(rich)osc.setPeriodicWave(rich)
  osc.frequency.value=freq;gain.gain.value=0;stereo.pan.value=pan
  osc.connect(gain);gain.connect(stereo);stereo.connect(mix);osc.start()
  return (level,bend,lag)=>{
   gain.gain.setTargetAtTime(level,ac.currentTime,lag)
   osc.detune.setTargetAtTime(bend,ac.currentTime,.13)
  }
 }
 const strings=clocks.map((o,i)=>{
  const pan=(i%3-1)*.56
  const pitch=i===0?o.pitch/2:o.pitch
  const bell=part(pitch*(pitch<220?6:3),pan,false)
  const harmony=part(pitch*(pitch<220?1.5:.75),-pan*.7,voices[i])
  return [part(pitch,pan,voices[i]),part(pitch/2,-pan,false),part(pitch*2,-pan*.7,false),bell,harmony,part(pitch*3,-pan,false)]
 })
 const bass=trios.map(g=>{
  let pitch=g.members[2].pitch
  while(pitch>110)pitch/=2
  return part(pitch,0,wave)
 })
 function update(mass,glints,coordination,activeTrios=trios){
  activeTrios.forEach((g,i)=>{
   const strength=Math.hypot(g.x,g.y)
   // Low register blooms with local agreement, without a shared gain pulse.
   bass[i](.062*strength*(.65+.35*g.x),0,.38)
   g.members.forEach((o,j)=>{
    const id=3*i+j
    const [body,low,air,bell,harmony,third]=strings[id]
    const flute=id===0
    const level=(flute ? .015+.064*o.beat : .009+.092*o.beat)*o.amplitude*o.weight/Math.sqrt(mass)
    const bend=150*Math.log2(o.speed/o.rate)+(o.shift||0)*600
    const energy=k=>{
     if(!o.modes)return 0
     if(o.modes.length===3)return Math.tanh(o.modes[k].energy)
     const band=o.modes.filter(m=>Math.round(m.order)-1===k)
     return Math.tanh(Math.sqrt(band.reduce((s,m)=>s+m.energy**2,0)/Math.max(1,band.length)))
    }
    body(level*(1+.34*energy(0)),bend,flute ? .145 : .045+.16*(1-o.rate))
    low(level*(flute ? .38 : o.pitch<110?.26:.65),bend-2,.24)
    air(level*(flute ? .22 : 1)*(.12+.28*strength+.56*energy(1)),bend+3,.15)
    third(level*(flute ? .07 : .42)*energy(2),bend,.2)
    // No beat generator: each envelope follows its own visual marker.
    bell((flute ? .012 : .024)*o.weight*glints[id],bend,flute ? .055 : .025)
    harmony(.043*o.weight*coordination[id]*(.72+.28*o.beat),bend,.38)
   })
  })
 }
 return {output,update}
}
