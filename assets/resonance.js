// Saxena et al., Fractal Fract. 4(2), 11 (2020), Figure 3, panels c, b, a.
// Scan ranges in Hz. The paper does not identify the endpoints as peaks.
function resonanceView(){
 const scans=[
  [[30e6,450e6],[1e9,250e9],[20e12,350e12]],
  [[10e3,300e3],[10e6,230e6],[1e9,20e9]],
  [[50,2500],[2500,250e3],[1e6,30e6]]
 ]
 const labels=[
  ['30–450 MHz','1–250 GHz','20–350 THz'],
  ['10–300 kHz','10–230 MHz','1–20 GHz'],
  ['50 Hz–2.5 kHz','2.5–250 kHz','1–30 MHz']
 ]
 const {sin,cos,PI,log,sqrt,exp}=Math
 function pitch(hz){
  const degree=Math.round(15*log(hz/50)/log(350e12/50))
  return 110*2**(Math.floor(degree/5)+[0,2,4,7,9][degree%5]/12)
 }
 const scores=scans.map(row=>row.flatMap(([lo,hi])=>[lo,sqrt(lo*hi),hi].map(pitch)))
 const chord=[110,165,220,277.18,329.63,440,493.88,554.37,659.25]
 const voices=chord.map((_,i)=>({phase:(i*.382)%1,level:0}))
 let stage=0
 function connect(ac,out){
  for(const v of voices){
   const osc=ac.createOscillator(),gain=ac.createGain()
   gain.gain.value=0
   osc.connect(gain).connect(out);osc.start()
   v.gain=gain.gain;v.pitch=osc.frequency
  }
 }
 function advance(dt,z){
  stage=Math.round(z)
  let pulse=0
  voices.forEach((v,i)=>{
   // Hand the new harmony to one strand at a time, high voices first.
   const scene=Math.min(9,Math.floor(z+.32+i*.045))
   const hz=scores[scene]?.[i]??chord[i]*[1,1,1,1,.75,1,.5,.75,.5,1][scene]
   if(v.scene!==scene){v.phase=.002+i*.018;v.scene=scene}
   v.hz=hz
   v.phase=(v.phase+dt*(.105+.065*Math.log2(1+hz/90)+.017*i+.017*(scene%4)))%1
   const attack=1-exp(-v.phase*95)
   v.level=attack*exp(-5*v.phase)
   pulse+=v.level
  })
  return Math.min(1,pulse/3)
 }
 function audio(ac,enabled){
  for(const v of voices){
   if(enabled)v.pitch.setTargetAtTime(v.hz,ac.currentTime,.04)
   const level=(.005+.085*v.level)*Math.min(1,sqrt(310/v.hz))
   v.gain.setTargetAtTime(enabled?level:0,ac.currentTime,.026)
  }
 }
 function describe(index){
  return 'Three strings with three strands each. '+(labels[index]?.join(', ')||'Illustrative musical layers')
 }
 function draw(c,w,z,colors,fg){
  const ranges=labels[stage]
  const left=w<420?98:126
  const spread=3+10*exp(-z*.58)+6*sin(PI*z)**2
  c.save();c.textAlign='center';c.fillStyle=fg;c.font='12px system-ui'
  c.fillText(ranges?'Reported frequency ranges · Figure 3':'Musical layers',w/2,322)
  c.textAlign='left'
  for(let g=0;g<3;g++){
   const y=366+g*76
   c.fillStyle=colors[g];c.globalAlpha=1
   c.fillText(ranges?ranges[g]:['Low','Middle','High'][g],2,y+4,left-8)
   const main=voices[g*3+1]
   for(let k=0;k<3;k++){
    const v=voices[g*3+k],phase=2*PI*v.phase
    c.strokeStyle=colors[g];c.lineWidth=k===1?2:1.25
    c.globalAlpha=(k===1?.78:.42)+v.level*.26
    c.beginPath()
    for(let x=left;x<=w-6;x+=2){
     const u=(x-left)/(w-6-left),a=PI*u
     const carrier=9*sin(a)*cos((2+g)*a-2*PI*main.phase)
     const ripple=(3+6*v.level)*sin(a)*sin((6+g*3+k)*a-phase)
     c.lineTo(x,y+carrier+ripple+(k-1)*spread*sin(a))
    }
    c.stroke()
   }
  }
  c.restore()
 }
 return {advance,connect,audio,draw,describe}
}
