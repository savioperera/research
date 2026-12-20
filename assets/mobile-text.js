/* On phones the 900px canvas is shown ~350px wide, so canvas text is ~40% size. Scale font sizes up. */
function mobileText(g,cssW){
  const k=Math.min(1.7,Math.max(1,900/cssW*0.62));
  if(k<=1.05)return;
  const d=Object.getOwnPropertyDescriptor(CanvasRenderingContext2D.prototype,'font');
  Object.defineProperty(g,'font',{get(){return d.get.call(g)},set(v){d.set.call(g,String(v).replace(/(\d+(?:\.\d+)?)px/,(m,n)=>(n*k)+'px'))}});
}
