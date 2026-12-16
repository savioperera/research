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
 const wave=ac.createPeriodicWave(new Float32Array(7),new Float32Array([0,1,.29,.15,.06,.04,.015]))
 function part(freq,pan,rich){
  const osc=ac.createOscillator(),gain=ac.createGain(),stereo=ac.createStereoPanner()
  if(rich)osc.setPeriodicWave(wave)
  osc.frequency.value=freq;gain.gain.value=0;stereo.pan.value=pan
  osc.connect(gain);gain.connect(stereo);stereo.connect(mix);osc.start()
  return (level,bend,lag)=>{
   gain.gain.setTargetAtTime(level,ac.currentTime,lag)
   osc.detune.setTargetAtTime(bend,ac.currentTime,.13)
  }
 }
 const strings=clocks.map((o,i)=>{
  const pan=(i%3-1)*.56
  const bell=part(o.pitch*(o.pitch<220?6:3),pan,false)
  const harmony=part(o.pitch*(o.pitch<220?1.5:.75),-pan*.7,true)
  return [part(o.pitch,pan,true),part(o.pitch/2,-pan,false),part(o.pitch*2,-pan*.7,false),bell,harmony,part(o.pitch*3,-pan,false)]
 })
 const bass=trios.map(g=>{
  let pitch=g.members[2].pitch
  while(pitch>110)pitch/=2
  return part(pitch,0,true)
 })
 function update(mass,glints,coordination,activeTrios=trios){
  activeTrios.forEach((g,i)=>{
   const strength=Math.hypot(g.x,g.y)
   // Low register blooms with local agreement, without a shared gain pulse.
   bass[i](.062*strength*(.65+.35*g.x),0,.38)
   g.members.forEach((o,j)=>{
    const id=3*i+j
    const [body,low,air,bell,harmony,third]=strings[id]
    const level=(.009+.092*o.beat)*o.amplitude*o.weight/Math.sqrt(mass)
    const bend=150*Math.log2(o.speed/o.rate)+(o.shift||0)*600
    const energy=k=>{
     if(!o.modes)return 0
     if(o.modes.length===3)return Math.tanh(o.modes[k].energy)
     const band=o.modes.filter(m=>Math.round(m.order)-1===k)
     return Math.tanh(Math.sqrt(band.reduce((s,m)=>s+m.energy**2,0)/Math.max(1,band.length)))
    }
    body(level*(1+.34*energy(0)),bend,.045+.16*(1-o.rate))
    low(level*(o.pitch<110?.26:.65),bend-2,.24)
    air(level*(.12+.28*strength+.56*energy(1)),bend+3,.15)
    third(level*.42*energy(2),bend,.2)
    // No beat generator: each envelope follows its own visual marker.
    bell(.024*o.weight*glints[id],bend,.025)
    harmony(.043*o.weight*coordination[id]*(.72+.28*o.beat),bend,.38)
   })
  })
 }
 return {output,update}
}
