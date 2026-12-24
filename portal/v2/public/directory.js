import {$,$$,S,root,art,icon,label,dialog,esc,mast} from './ui.js';

const fold=x=>String(x??'').normalize('NFKC').toLowerCase().trim();
export function match(row,text){
  const corpus=fold([row.name,row.kind,row.short,row.stage,row.summary,row.keywords].join(' '));
  return fold(text).split(/\s+/).every(part=>corpus.includes(part));
}
function result(p){
  return '<a class="result" data-result="'+p.id+'" href="#intro/'+p.id+'">'+art(p.id)+'<span><b>'+esc(p.name)+'</b><small>'+esc(p.short)+'</small></span><em>'+label(p.id)+'</em>'+icon('arrow')+'</a>';
}
const none='<p class="nothing">没有找到匹配的产品。<button class="text-link" id="reset">清空条件</button></p>';

let lastQuery='',lastGroup='全部';
export function search(){
  if(S.homeSearch)return S.homeSearch();
  dialog('搜索产品','<div class="search-field">'+icon('search')+'<input id="query" type="search" autocomplete="off" placeholder="输入产品名或用途" aria-label="搜索产品"></div><div class="filters" id="filters"></div><div id="results"></div>',true);
  const q=$('#query');let filter=lastGroup;q.value=lastQuery;
  const update=()=>{
    const relevant=Object.values(S.items).filter(p=>match(p,q.value));
    const groups={'全部':relevant,'已开放':relevant.filter(p=>p.status!=='planned'),'待上线':relevant.filter(p=>p.status==='planned')};
    $('#filters').innerHTML=Object.keys(groups).map(k=>'<button data-filter="'+k+'" aria-pressed="'+(k===filter)+'">'+k+' '+groups[k].length+'</button>').join('');
    $('#results').innerHTML=groups[filter].map(result).join('')||none;
    if($('#reset'))$('#reset').onclick=()=>{filter='全部';q.value='';update();q.focus()};
    $$('#filters button').forEach(b=>b.onclick=()=>{filter=b.dataset.filter;update();$('[data-filter="'+filter+'"]').focus()});
  };
  $('#results').addEventListener('click',e=>{if(e.target.closest('.result')){lastQuery=q.value;lastGroup=filter}});
  q.oninput=update;update();q.focus();q.select();
}
export function directory(){
  document.title='全部产品 · jclaw';mast('catalog');
  const rows=Object.values(S.items),query=new URLSearchParams(location.hash.split('?')[1]);
  const options=(key,name)=>'<select id="'+key+'" aria-label="'+name+'"><option value="">全部'+name+'</option>'+
    [...new Set(rows.map(p=>p[key==='stageName'?'stage':key]))].map(text=>'<option>'+esc(text)+'</option>').join('')+'</select>';
  root.innerHTML='<section class="shell directory"><h1>全部产品</h1><div class="directory-filters"><div class="search-field">'+icon('search')+
    '<input type="search" id="term" placeholder="搜索产品或用途" aria-label="搜索目录" maxlength="120"></div>'+
    options('stageName','工作环节')+options('kind','类型')+'<button class="text-link" id="clear">重置</button></div>'+
    '<div id="matches" aria-live="polite"></div><div id="entries"></div></section>';
  const term=$('#term'),stage=$('#stageName'),kind=$('#kind');
  term.value=query.get('q')||'';stage.value=query.get('stage')||'';kind.value=query.get('type')||'';
  if(stage.selectedIndex<0)stage.selectedIndex=0;if(kind.selectedIndex<0)kind.selectedIndex=0;
  function reset(){term.value='';stage.value='';kind.value='';update();term.focus()}
  function update(){
    const filter=new URLSearchParams();
    for(const [key,value] of [['q',term.value],['stage',stage.value],['type',kind.value]])if(value)filter.set(key,value);
    history.replaceState(history.state,'','/#catalog'+(filter.size?'?'+filter:''));
    const items=rows.filter(p=>match(p,term.value)&&(!stage.value||p.stage===stage.value)&&(!kind.value||p.kind===kind.value));
    $('#matches').textContent=items.length+' 项产品';
    $('#clear').disabled=!filter.size;
    $('#entries').innerHTML=items.map(p=>'<a href="#intro/'+p.id+'" class="entry" data-result="'+p.id+'">'+art(p.id)+'<div><strong>'+esc(p.name)+'</strong><small>'+esc(p.short)+'</small></div><span>'+esc(p.stage)+'</span><span>'+esc(p.kind)+'</span><em>'+label(p.id)+'</em>'+icon('arrow')+'</a>').join('')||none;
    if($('#reset'))$('#reset').onclick=reset;
  }
  term.oninput=stage.onchange=kind.onchange=update;
  term.onkeydown=e=>{if(e.key==='Enter')$('.entry')?.click();if(e.key==='Escape')term.blur()};
  $('#clear').onclick=reset;update();
}
