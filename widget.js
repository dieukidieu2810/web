(function(){
var s=document.currentScript,key=s.getAttribute('data-key'),o=new URL(s.src).origin;
var ws,q=[],open=false;
var box=document.createElement('div');
box.style.cssText='position:fixed;right:20px;bottom:20px;z-index:99999;font:14px system-ui,sans-serif';
box.innerHTML='<div id="lc-p" style="display:none;width:300px;height:380px;background:#fff;border:1px solid #dbe4e3;border-radius:12px;box-shadow:0 8px 30px rgba(0,0,0,.18);flex-direction:column;overflow:hidden;margin-bottom:10px"><div style="background:#0b7a75;color:#fff;padding:12px 14px;font-weight:600">Chat với chúng tôi</div><div id="lc-m" style="flex:1;overflow-y:auto;padding:10px;display:flex;flex-direction:column;gap:6px;color:#14282a"></div><div style="display:flex;gap:6px;padding:8px;border-top:1px solid #dbe4e3"><input id="lc-i" placeholder="Nhập tin nhắn..." style="flex:1;padding:8px;border:1px solid #dbe4e3;border-radius:8px;font:inherit;color:#14282a;background:#fff"><button id="lc-s" style="background:#0b7a75;color:#fff;border:0;border-radius:8px;padding:0 12px;cursor:pointer">Gửi</button></div></div><button id="lc-b" aria-label="Mở chat" style="float:right;width:56px;height:56px;border-radius:50%;border:0;background:#0b7a75;color:#fff;font-size:24px;cursor:pointer">💬</button>';
document.body.appendChild(box);
var $=function(i){return document.getElementById(i)};
function add(t,me){var d=document.createElement('div');d.textContent=t;d.style.cssText='max-width:80%;padding:7px 11px;border-radius:12px;word-wrap:break-word;'+(me?'align-self:flex-end;background:#0b7a75;color:#fff':'align-self:flex-start;background:#eef3f2');$('lc-m').appendChild(d);$('lc-m').scrollTop=1e9}
function send(m){if(ws&&ws.readyState===1)ws.send(JSON.stringify(m))}
function connect(){
  ws=new WebSocket(o.replace('http','ws')+'/v?key='+key);
  ws.onopen=function(){send({t:'hello',page:location.pathname,ref:document.referrer})};
  ws.onmessage=function(e){var m=JSON.parse(e.data);if(m.t==='msg'){add(m.text,false);if(!open)$('lc-b').textContent='🔴'}};
  ws.onclose=function(){setTimeout(connect,5000)};
}
$('lc-b').onclick=function(){open=!open;$('lc-p').style.display=open?'flex':'none';$('lc-b').textContent='💬'};
function go(){var t=$('lc-i').value.trim();if(!t)return;add(t,true);send({t:'msg',text:t});$('lc-i').value=''}
$('lc-s').onclick=go;$('lc-i').onkeydown=function(e){if(e.key==='Enter')go()};
var last=location.pathname;setInterval(function(){if(location.pathname!==last){last=location.pathname;send({t:'page',page:last})}},1000);
connect();
})();
