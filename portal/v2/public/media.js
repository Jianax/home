import {S,esc,icon,seconds} from './ui.js';
export const slot=id=>S.items[id].media||{};
export function visual(id,exhibit){
  const m=slot(id);
  if(m.video)return '<div class="player" data-media="'+id+'"><video playsinline preload="metadata" src="'+esc(m.video)+'" '+
    (m.poster||m.image?'poster="'+esc(m.poster||m.image)+'"':'')+' aria-label="'+esc(S.items[id].name)+'介绍">'+
    (m.captions?'<track kind="captions" label="中文" srclang="zh" src="'+esc(m.captions)+'" default>':'')+'</video>'+
    '<button class="movie-play" aria-label="播放'+esc(S.items[id].name)+'介绍">'+icon('play')+'</button>'+
    '<span class="duration">'+icon('play')+'产品介绍 <i></i> <time>'+seconds(m.duration||0)+'</time></span></div>';
  return picture(id,exhibit);
}
function picture(id,exhibit){
  const m=slot(id);
  if(m.image)return '<figure class="photo"><img data-image="'+id+'" src="'+esc(m.image)+'" alt="'+esc(m.alt||S.items[id].name+'介绍图')+'"></figure>';
  return exhibit(id);
}
export function wirePlayer(scope,exhibit){
  function monitor(){
    scope.querySelectorAll('img[data-image]').forEach(img=>{
      const failed=()=>{if(img.isConnected)img.closest('figure').outerHTML=exhibit(img.dataset.image)};
      img.addEventListener('error',failed,{once:true});
      if(img.complete&&!img.naturalWidth)failed();
    });
  }
  monitor();
  for(const frame of scope.querySelectorAll('[data-media]')){
    const v=frame.querySelector('video'),t=frame.querySelector('time'),play=frame.querySelector('.movie-play');
    const failed=()=>{if(frame.isConnected){frame.outerHTML=picture(frame.dataset.media,exhibit);monitor()}};
    v.addEventListener('error',failed,{once:true});if(v.error){failed();continue}
    const meta=()=>{if(Number.isFinite(v.duration))t.textContent=seconds(Math.round(v.duration))};
    v.onloadedmetadata=meta;meta();
    play.onclick=()=>{v.play().catch(()=>{if(v.error)failed();else v.controls=true})};
    v.onplay=()=>{v.controls=true;frame.classList.add('started')};
    v.onended=()=>{v.controls=false;v.currentTime=0;frame.classList.remove('started')};
  }
}
