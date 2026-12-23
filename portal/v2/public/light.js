import {S,sheet,writeValue,icon} from './ui.js';
// Original canvas light field; input observers never consume clicks.
export function ambient(canvas,button,reduce){
 let ctx;
 try{ctx=canvas.getContext('2d',{alpha:false})}catch{button.hidden=true;return ()=>{}}
 if(!ctx){button.hidden=true;return ()=>{}}
 let w=0,h=0,raf=0,t=0,prev=0,enabled=!S.still&&!reduce.matches,mouse={x:.5,y:.4,targetX:.5,targetY:.4,p:0},force=0;
 let c=0;const cos=Math.cos,sin=Math.sin;
 function resize(){
  const r=Math.min(devicePixelRatio||1,1.5);w=innerWidth;h=innerHeight;
  canvas.width=Math.round(w*r);canvas.height=Math.round(h*r);ctx.setTransform(r,0,0,r,0,0);paint();
 }
 function cloud(x,y,rx,ry,color){
  ctx.save();ctx.translate(x*w,y*h);ctx.scale(rx*w,ry*h);
  let g=ctx.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,color);g.addColorStop(1,color.replace(/,[.\d]+\)$/,',0)'));
  ctx.fillStyle=g;ctx.fillRect(-1,-1,2,2);ctx.restore()
 }
 function paint(){
  let hue=Number(getComputedStyle(document.body).getPropertyValue('--hue'))||176;c+=(hue-c)*(enabled && c ? .045 : 1);
  const x=mouse.x,y=mouse.y;
  ctx.fillStyle=S.night?'#091420':'#f9fcfd';ctx.fillRect(0,0,w,h);
  if(S.night){
    cloud(.02+.065*sin(t*.28),.25+.125*cos(t*.47),.60,.73,'hsla('+c+',58%,25%,.58)');
    cloud(.92+.06*sin(t*.52),.62+.08*cos(t*.31),.56,.82,'hsla('+(c+26)+',56%,25%,.62)');
    cloud(.65,.01,.49,.48,'rgba(151,112,74,.14)');
    cloud(.37,.49,.51,.66,'rgba(4,15,26,.78)');
  } else {
    cloud(.02+.11*sin(t*.28),.24+.13*cos(t*.47),.73,.77,'hsla('+c+',65%,86%,.84)');
    cloud(.91+.08*sin(t*.52),.77+.1*cos(t*.31),.62,.78,'hsla('+(c+15)+',77%,83%,.9)');
    cloud(.66,.06,.53,.6,'rgba(255,231,204,.8)');
    cloud(.33,.5,.55,.61,'rgba(255,255,255,.94)');
  }
  if(force>.002)cloud(x,y,.24,.38,'hsla('+c+',77%,72%,'+(force*(S.night ? .17 : .24))+')');
  for(const side of [0,1]){
   ctx.save();if(side){ctx.translate(w,h);ctx.scale(-1,-1)}
   const gx=side?1-x:x,gy=side?1-y:y, phase=t*.56+side*2.9;
   const length=w*.62,gradient=ctx.createLinearGradient(0,0,length,0),height=h*.59;
   gradient.addColorStop(0,'hsla('+c+',67%,44%,.45)');gradient.addColorStop(.55,'hsla('+c+',73%,47%,.12)');gradient.addColorStop(1,'#ffffff00');
   const rows=27;
   for(let i=0;i<rows;i++){
    let v=i/(rows-1),pos=v-.5;ctx.beginPath();
    for(let j=0;j<=92;j++){
     let u=j/92,px=u*length;
     let py=height+h*(.18*u+.018*sin(u*13+phase)+(.12+.08*cos(phase*.43))*sin(u*4+phase*.46+.2)*Math.pow(1-u,3)+pos*(.24+.117*cos(u*6+phase))*Math.pow(1-u,1.3)+.04*sin(3*v+u*10+phase)*Math.pow(1-u,2));
     const dx=px/w-gx,dy=py/h-gy,dist=dx*dx*4+dy*dy;
     py-=h*.07*force*Math.exp(-dist*33)*cos(phase+u*9);
     if(j===0)ctx.moveTo(px,py);else ctx.lineTo(px,py);
     if(j%2===0&&i%2===0){ctx.fillStyle='rgba(122,188,181,'+((1-u)*.81)+')';ctx.fillRect(px,py,1.7,1.7)}
    }
    ctx.strokeStyle=gradient;ctx.lineWidth=i%7===0?1.05:.48;ctx.globalAlpha=1*(.7+.23*cos(i*.6+phase));ctx.stroke()
   }
   ctx.restore()
  }
 }
 const draw=now=>{if(document.hidden||document.body.classList.contains("reading")||sheet.open||!enabled){raf=0;return}raf=requestAnimationFrame(draw);let d=now-prev;if(d<32)return;
  prev=now;t+=Math.min(60,d)/1000;
  mouse.x+=(mouse.targetX-mouse.x)*.15;mouse.y+=(mouse.targetY-mouse.y)*.15;force+=(mouse.p-force)*.14;
  if(!sheet.open)paint()
 };
 function sync(){
  cancelAnimationFrame(raf);document.body.classList.toggle('still',!enabled);
  button.hidden=reduce.matches;button.innerHTML=icon(enabled?'pause':'play');button.title=enabled?'暂停背景动效':'开启背景动效';button.setAttribute('aria-label',button.title);
  if(!document.hidden&&!document.body.classList.contains("reading")&&!sheet.open){if(!enabled)force=0;paint();if(enabled)raf=requestAnimationFrame(draw)}
 }
 const pointer=e=>{mouse.targetX=e.clientX/w;mouse.targetY=e.clientY/h;mouse.p=.8};
 const out=()=>mouse.p=0;
 const update=()=>{enabled=!S.still&&!reduce.matches;sync()};
 const tap=()=>{if(reduce.matches)return;enabled=!enabled;S.still=!enabled;writeValue('jclaw.motion',S.still?'off':'on');sync()};S.themeHook=()=>{c=0;paint()};
 window.addEventListener('resize',resize);document.addEventListener('pointermove',pointer,{passive:true});document.documentElement.addEventListener('pointerleave',out);document.addEventListener('visibilitychange',sync);reduce.addEventListener('change',update);button.onclick=tap;
 const modalObserver=new MutationObserver(sync);modalObserver.observe(sheet,{attributes:true,attributeFilter:['open']});
 document.addEventListener('portal-scene',sync);window.addEventListener('blur',out);
 resize();sync();
 return ()=>{modalObserver.disconnect();document.removeEventListener('portal-scene',sync);window.removeEventListener('blur',out);S.themeHook=()=>{};cancelAnimationFrame(raf);window.removeEventListener('resize',resize);document.removeEventListener('pointermove',pointer);document.documentElement.removeEventListener('pointerleave',out);document.removeEventListener('visibilitychange',sync);reduce.removeEventListener('change',update);document.body.classList.remove('still')}
}
