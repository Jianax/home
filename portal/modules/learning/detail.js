import {icon,esc} from '/v2/ui.js';
export function hero(){
 return '<div class="demo-panel academy"><div class="figure-top"><b>临床研究证据链</b><small>学习示例</small></div><div class="evidence">'+['原始记录','试验实施','一致性核查'].map((x,i)=>'<div><div class="academyArt a'+i+'">'+icon(['book','layers','check'][i])+'</div><strong>'+x+'</strong></div>').join('')+'</div></div>'
}
