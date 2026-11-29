/** A fixed-duration scroll rather than browser-dependent smooth scrolling. */
export function scrollToPageTop():()=>void {
  let frame=0,cancelled=false;
  const start=window.scrollY,started=performance.now();
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
  const finish=()=>{
    window.scrollTo({top:0,behavior:'instant'});
    document.querySelector<HTMLAnchorElement>('.site-logo-link')?.focus({preventScroll:true});
  };
  const tick=(now:number)=>{
    if(cancelled)return;
    const progress=reduced.matches?1:Math.min((now-started)/200,1);
    window.scrollTo({top:start*(1-(1-Math.pow(1-progress,3))),behavior:'instant'});
    if(progress<1)frame=requestAnimationFrame(tick);else finish();
  };
  if(reduced.matches||start===0)finish();else frame=requestAnimationFrame(tick);
  return ()=>{cancelled=true;cancelAnimationFrame(frame);};
}
