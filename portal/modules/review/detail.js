import {icon,esc,button} from '/v2/ui.js';
export function hero(){
 return '<div class="modelpaper"><div class="paper bodycopy"><span class="folio">虚构示例</span><h3>研究报告 · 正文</h3><h4>3　研究方法</h4><div class="doclines"></div><h4>3.2　样品采集</h4><p>计划采样时间见 <mark>表 3</mark>。</p><div class="doclines"></div></div>'+
 '<div class="paper tabcopy"><small>附表</small><h4><mark>表 4</mark>　计划采样时间</h4><table><thead><tr><th>序号</th><th>采样时间</th><th>样本类型</th></tr></thead><tbody>'+['给药前','给药后 0.25 h','给药后 0.5 h','给药后 1 h'].map((s,i)=>'<tr><td>0'+(i+1)+'</td><td>'+s+'</td><td>血浆</td></tr>').join('')+'</tbody></table></div>'+
 '<div class="advice"><b>'+icon('check')+'待核对 · 研究报告 3.2</b><p>正文指向表 3，附表标题为表 4。请核对引用和表号，确认后再修订。</p></div></div>'
}

export function supplement(p){
  return '<details class="release"><summary>版本与获取方式</summary><p>'+esc(p.edition)+'。'+
    (p.canDownload?'可在授权范围内获取。':'安装包分发待接入，当前可阅读审核流程。')+'</p></details>'+
    (p.authorized&&p.capability?button('work:review','我的审核意见','primary'):'');
}
