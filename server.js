const http=require('http'),fs=require('fs'),path=require('path'),crypto=require('crypto');
const {WebSocketServer}=require('ws');
const PORT=process.env.PORT||3000,DB=path.join(__dirname,'data.json'),PUB=path.join(__dirname,'public');
let db={users:{},blocked:{},stats:{}};
try{db=JSON.parse(fs.readFileSync(DB))}catch{}
const save=()=>fs.writeFileSync(DB,JSON.stringify(db));
const rid=n=>crypto.randomBytes(n).toString('hex');
const hash=(p,s)=>crypto.scryptSync(p,s,32).toString('hex');
const sessions={},live={};
const TZ=+(process.env.TZ_OFFSET||7),vn=()=>new Date(Date.now()+TZ*36e5),today=()=>vn().toISOString().slice(0,10);
const L=k=>live[k]||(live[k]={vis:new Map(),agents:new Set()});
const day=k=>{const s=db.stats[k]||(db.stats[k]={});return s[today()]||(s[today()]={visits:0,chats:0,sec:0,src:{},pg:{}})};
const bump=(o,k)=>o[k]=(o[k]||0)+1;
const cookie=r=>Object.fromEntries((r.headers.cookie||'').split(/;\s*/).map(c=>c.split('=')));
const userOf=r=>{const u=sessions[cookie(r).tk];return u&&db.users[u]?{name:u,...db.users[u]}:null};
const ipOf=r=>(r.headers['x-forwarded-for']||r.socket.remoteAddress||'').split(',')[0].trim().replace('::ffff:','');
const json=(res,o,c=200)=>{res.writeHead(c,{'Content-Type':'application/json'});res.end(JSON.stringify(o))};
const body=r=>new Promise(ok=>{let d='';r.on('data',c=>{d+=c;if(d.length>1e5)r.destroy()});r.on('end',()=>{try{ok(JSON.parse(d))}catch{ok({})}})});
const mime={'.html':'text/html;charset=utf-8','.js':'text/javascript','.css':'text/css'};
const snap=k=>[...L(k).vis.values()].map(v=>({id:v.id,ip:v.ip,dev:v.dev,src:v.src,page:v.page,start:v.start,msgs:v.msgs}));
const push=k=>{const m=JSON.stringify({t:'visitors',list:snap(k)});L(k).agents.forEach(a=>a.send(m))};
const bySite=k=>Object.keys(db.users).find(u=>db.users[u].key===k);

http.createServer(async(req,res)=>{
  const url=new URL(req.url,'http://x'),p=url.pathname;
  if(p.startsWith('/api/')){
    const b=req.method==='POST'?await body(req):{};
    if(p==='/api/register'){
      const n=String(b.username||'').trim().toLowerCase();
      if(!/^[a-z0-9_]{3,20}$/.test(n)||String(b.password||'').length<6)return json(res,{error:'Tên đăng nhập 3-20 ký tự (chữ thường, số, _) và mật khẩu từ 6 ký tự.'},400);
      if(db.users[n])return json(res,{error:'Tên đăng nhập đã tồn tại.'},400);
      const salt=rid(8);db.users[n]={salt,hash:hash(b.password,salt),key:rid(8),domain:String(b.domain||'')};save();
      b.username=n;
    }
    if(p==='/api/login'||p==='/api/register'){
      const n=String(b.username||'').trim().toLowerCase(),u=db.users[n];
      if(!u||hash(String(b.password||''),u.salt)!==u.hash)return json(res,{error:'Sai tên đăng nhập hoặc mật khẩu.'},401);
      const tk=rid(16);sessions[tk]=n;
      res.setHeader('Set-Cookie','tk='+tk+'; HttpOnly; SameSite=Lax; Path=/; Max-Age=2592000');return json(res,{ok:1});
    }
    if(p==='/api/logout'){delete sessions[cookie(req).tk];res.setHeader('Set-Cookie','tk=; Path=/; Max-Age=0');return json(res,{ok:1})}
    const u=userOf(req);if(!u)return json(res,{error:'auth'},401);
    if(p==='/api/me')return json(res,{username:u.name,key:u.key,domain:u.domain});
    if(p==='/api/stats')return json(res,day(u.key));
    if(p==='/api/chart'){
      const r=url.searchParams.get('range'),S=db.stats[u.key]||{},n=vn(),y=n.getUTCFullYear(),mo=n.getUTCMonth(),pad=x=>String(x).padStart(2,'0'),out=[];
      const sum=pre=>{let v=0,c=0;for(const d in S)if(d.startsWith(pre)){v+=S[d].visits||0;c+=S[d].chats||0}return{visits:v,chats:c}};
      if(r==='week'){const dow=(n.getUTCDay()+6)%7;for(let i=0;i<7;i++){const s=S[new Date(n-(dow-i)*864e5).toISOString().slice(0,10)]||{};out.push({label:['T2','T3','T4','T5','T6','T7','CN'][i],visits:s.visits||0,chats:s.chats||0,now:i===dow})}}
      else if(r==='month'){const N=new Date(Date.UTC(y,mo+1,0)).getUTCDate();for(let d=1;d<=N;d++){const s=S[y+'-'+pad(mo+1)+'-'+pad(d)]||{};out.push({label:String(d),visits:s.visits||0,chats:s.chats||0,now:d===n.getUTCDate()})}}
      else if(r==='months'){for(let m=1;m<=12;m++)out.push({label:'T'+m,...sum(y+'-'+pad(m)),now:m===mo+1})}
      else{const ys=Object.keys(S).map(d=>+d.slice(0,4));for(let yr=Math.max(Math.min(...ys,y),y-4);yr<=y;yr++)out.push({label:String(yr),...sum(String(yr)),now:yr===y})}
      return json(res,out);
    }
    if(p==='/api/blocked')return json(res,db.blocked[u.key]||[]);
    if(p==='/api/unblock'){db.blocked[u.key]=(db.blocked[u.key]||[]).filter(i=>i!==b.ip);save();return json(res,{ok:1})}
    if(p==='/api/ips.csv'){res.writeHead(200,{'Content-Type':'text/csv','Content-Disposition':'attachment; filename=ips.csv'});return res.end('ip,thiet_bi,nguon,trang\n'+snap(u.key).map(v=>[v.ip,v.dev,v.src,v.page].join(',')).join('\n'))}
    return json(res,{error:'404'},404);
  }
  let f=path.normalize(path.join(PUB,p==='/'?'index.html':p));
  if(!f.startsWith(PUB)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){res.writeHead(404);return res.end('Not found')}
  const h={'Content-Type':mime[path.extname(f)]||'application/octet-stream'};
  if(p==='/widget.js')h['Access-Control-Allow-Origin']='*';
  res.writeHead(200,h);fs.createReadStream(f).pipe(res);
}).on('upgrade',(req,sock,head)=>{wss.handleUpgrade(req,sock,head,ws=>wss.emit('connection',ws,req))}).listen(PORT,()=>console.log('Chạy tại http://localhost:'+PORT));

const wss=new WebSocketServer({noServer:true});
wss.on('connection',(ws,req)=>{
  const url=new URL(req.url,'http://x');
  if(url.pathname==='/a'){
    const u=userOf(req);if(!u)return ws.close();
    const k=u.key;L(k).agents.add(ws);ws.send(JSON.stringify({t:'visitors',list:snap(k)}));
    ws.on('close',()=>L(k).agents.delete(ws));
    ws.on('message',d=>{let m;try{m=JSON.parse(d)}catch{return}
      const v=L(k).vis.get(m.vid);if(!v)return;
      if(m.t==='msg'){const x={me:1,text:String(m.text).slice(0,1000),at:Date.now()};v.msgs.push(x);v.ws.send(JSON.stringify({t:'msg',text:x.text}));push(k)}
      if(m.t==='block'){(db.blocked[k]=db.blocked[k]||[]).push(v.ip);save();L(k).vis.forEach(o=>{if(o.ip===v.ip)o.ws.close()})}
    });return;
  }
  const k=url.searchParams.get('key'),ip=ipOf(req);
  if(!bySite(k)||(db.blocked[k]||[]).includes(ip))return ws.close();
  const ua=req.headers['user-agent']||'',id=rid(4);let v;
  ws.on('message',d=>{let m;try{m=JSON.parse(d)}catch{return}
    if(m.t==='hello'){
      let src='Trực tiếp';try{const h=new URL(m.ref).hostname.replace('www.','');src=/google/.test(h)?'Google':/facebook|fb\./.test(h)?'Facebook':/zalo/.test(h)?'Zalo':/tiktok/.test(h)?'TikTok':h}catch{}
      v={id,ip,ws,src,dev:/Mobi|Android|iPhone/.test(ua)?'Di động':'Máy tính',page:String(m.page).slice(0,200),start:Date.now(),msgs:[],chat:0};
      L(k).vis.set(id,v);const s=day(k);s.visits++;bump(s.src,src);bump(s.pg,v.page);save();push(k);
    }
    if(!v)return;
    if(m.t==='page'){v.page=String(m.page).slice(0,200);bump(day(k).pg,v.page);push(k)}
    if(m.t==='msg'){
      if(!v.chat){v.chat=1;day(k).chats++}
      const x={me:0,text:String(m.text).slice(0,1000),at:Date.now()};v.msgs.push(x);
      L(k).agents.forEach(a=>a.send(JSON.stringify({t:'msg',vid:id,ip,text:x.text})));push(k);
    }
  });
  ws.on('close',()=>{if(!v)return;L(k).vis.delete(id);day(k).sec+=Math.round((Date.now()-v.start)/1e3);save();push(k)});
});
