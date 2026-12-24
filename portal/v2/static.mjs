import {order,products} from './products.mjs';
export const moduleFiles=order.flatMap(id=>['detail.js','style.css',...(products[id].status==='planned'?[]:['example.js','example.css'])].map(part=>'modules/'+id+'/'+part));
export const extras=['home/layout.css','home/account.css','home/space.css','home/editor.css','v2/access.js','v2/client.js','v2/space.js','v2/outbox.js',...moduleFiles];
export const paths = [
 'home.js','home.css','practice.js','practice.css','assets/notes.svg','theme-head.js','app.js','light.js','story.js','catalog.js','account.js','directory.js','media.js','ui.js',
 'core.css','story.css','theme.css','portal.css','assets/wordmark.png',...order.map(id=>'assets/'+id+'.svg')
];
export const mime={'.js':'text/javascript;charset=utf-8','.css':'text/css;charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.html':'text/html;charset=utf-8'};
export const security={
 'Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff',
 'Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' blob:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'"
};
export function documentPath(path){
  return path==='/'||path==='/catalog'||order.some(id=>path==='/modules/'+id);
}
export const tvReturn='<a class="portal-back" href="/">← 返回首页</a><style>.portal-back{position:fixed;z-index:10;top:12px;left:16px;background:#fffdf6ed;color:#20362b;border:1px solid #10241522;border-radius:7px;padding:9px 14px;font:500 14px/1.3 "Microsoft YaHei",sans-serif;text-decoration:none}.portal-back:focus-visible{outline:3px solid #014d49;outline-offset:3px}body:has(#menu:not([hidden])) .portal-back{visibility:hidden}</style>';
