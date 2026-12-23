import {S,esc,icon,seconds} from './ui.js';
export const slot=id=>S.items[id].media||{};
export const trackMarkup=(path,on=true)=>path?'<track kind="captions" label="中文" srclang="zh" src="'+esc(path)+'"'+(on?' default':'')+'>':'';
export const captionButton=()=>'<button class="clip-cc" type="button" disabled aria-label="外挂中文字幕"><span aria-hidden="true">CC</span><b>加载字幕</b></button>';
export function connectCaptions(video,button){
  const tag=video.querySelector('track[kind="captions"]');
  if(!tag||!button)return;
  const track=tag.track;
  // Hidden tracks still load cues. Disabled tracks may never fetch WebVTT.
  track.mode=tag.default?'showing':'hidden';
  function sync(){
    const on=track.mode==='showing',loaded=tag.readyState===2&&track.cues?.length>0;
    button.disabled=!loaded;
    button.setAttribute('aria-pressed',String(on&&!!loaded));
    button.title=on?'关闭外挂中文字幕':'开启外挂中文字幕';
    button.querySelector('b').textContent=loaded?(on?'字幕已开':'字幕已关'):(tag.readyState>=2?'字幕不可用':'加载字幕');
  }
  button.onclick=()=>{track.mode=track.mode==='showing'?'hidden':'showing';sync()};
  tag.addEventListener('load',sync);tag.addEventListener('error',sync);
  video.textTracks.addEventListener('change',sync);
  sync();
}
export function visual(id,exhibit){
  const m=slot(id);
  if(m.video)return '<div class="player" data-media="'+id+'"><video playsinline preload="metadata" src="'+esc(m.video)+'" '+
    (m.poster||m.image?'poster="'+esc(m.poster||m.image)+'"':'')+' aria-label="'+esc(S.items[id].name)+'介绍">'+
    trackMarkup(m.captions,m.captionsDefault!==false)+'</video>'+
    '<button class="movie-play" aria-label="播放'+esc(S.items[id].name)+'介绍">'+icon('play')+'</button>'+
    '<span class="duration">'+icon('play')+'产品介绍 <i></i> <time>'+seconds(m.duration||0)+'</time></span></div>'+
    '<div class="clip-meta"><span>'+(m.sourceEdition?'v'+esc(m.sourceEdition)+' 版本演示':'产品介绍')+'</span>'+(m.captions?captionButton():'')+'</div>';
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
    const metaBar=frame.nextElementSibling;
    if(metaBar?.matches('.clip-meta'))connectCaptions(v,metaBar.querySelector('.clip-cc'));
    const failed=()=>{if(frame.isConnected){if(metaBar?.matches('.clip-meta'))metaBar.remove();frame.outerHTML=picture(frame.dataset.media,exhibit);monitor()}};
    v.addEventListener('error',failed,{once:true});if(v.error){failed();continue}
    const meta=()=>{if(Number.isFinite(v.duration))t.textContent=seconds(Math.round(v.duration))};
    v.onloadedmetadata=meta;meta();
    play.onclick=()=>{v.play().catch(()=>{if(v.error)failed();else v.controls=true})};
    v.onplay=()=>{v.controls=true;frame.classList.add('started')};
    v.onended=()=>{v.controls=false;v.currentTime=0;frame.classList.remove('started')};
  }
}
