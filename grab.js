const https = require('https');
const { URL } = require('url');
const fs = require('fs');

const USER = process.env.SSH_USER || 'ygauto';
const PASS = process.env.SSH_PASS || 'YgSsh2026!x';
// 3天账号(39台) + 7天 + 1月，全部轮询
const SERVERS = (process.env.SERVERS || [
 'JP1','JP2',
 'SG1','SG2','SG3','SG4',
 'ID1','ID2','ID3','ID4','ID5','ID6','ID7','ID8',
 'IN1','IN2','IN3','IN4',
 'HK1','HK2','HK3',
 'VN1','VN2',
 'US1','US2','US3','US4','US5',
 'CA1','CA2','CA3',
 'BR1',
 'NL1','NL2','NL3','NL4',
 'DE1','DE2',
 'JP3','JP4','SG5','SG6'
].join(',')).split(',');

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const jar = {};
const ck = () => Object.entries(jar).map(([k,v]) => `${k}=${v}`).join('; ');
function save(res){
  for (const c of (res.headers['set-cookie']||[])) {
    const [p] = c.split(';'); const i = p.indexOf('=');
    if (i>0) jar[p.slice(0,i).trim()] = p.slice(i+1).trim();
  }
}
function req(url, opts={}) {
  return new Promise((resolve, reject) => {
    const u = new URL(url);
    const h = {'User-Agent':UA,'Accept':'text/html,*/*','Accept-Language':'en-US,en;q=0.9',
      'Referer': opts.referer || url, 'Connection':'close'};
    if (ck()) h['Cookie'] = ck();
    if (opts.body) { h['Content-Type']='application/x-www-form-urlencoded'; h['Content-Length']=Buffer.byteLength(opts.body); }
    const r = https.request({hostname:u.hostname, path:u.pathname+u.search, method:opts.method||'GET', headers:h, timeout:25000}, res => {
      let d=''; res.on('data',c=>d+=c);
      res.on('end', ()=>{ save(res); resolve({status:res.statusCode, body:d}); });
    });
    r.on('error', reject);
    r.on('timeout', ()=>{ r.destroy(); reject(new Error('timeout')); });
    if (opts.body) r.write(opts.body);
    r.end();
  });
}
function fields(html){
  const o={}; const re=/<input[^>]*name=["']([^"']+)["'][^>]*>/gi; let m;
  while((m=re.exec(html))){
    const tag=m[0], name=m[1];
    const type=(tag.match(/type=["']([^"']+)["']/i)||[])[1]||'text';
    if(type==='submit'||type==='button') continue;
    const v=tag.match(/value=["']([^"']*)["']/i);
    o[name]=v?v[1]:'';
  }
  return o;
}

(async () => {
  const ts = new Date().toISOString();
  console.log('=== ' + ts + ' 轮询 ' + SERVERS.length + ' 台 ===');
  let ok = false;
  for (const id of SERVERS) {
    const url = `https://sshservers.com/ssh/${id}/`;
    try {
      const r = await req(url);
      if (/limit exceeded/i.test(r.body)) continue;
      if (!/name=["']username["']/.test(r.body)) { console.log(id+': 无表单'); continue; }
      console.log(id + ': ✅ 有名额，提交中');
      const f = fields(r.body);
      const body = new URLSearchParams({...f, username:USER, password:PASS}).toString();
      const p = await req(url, {method:'POST', body, referer:url});
      const txt = p.body.replace(/<[^>]+>/g,' ').replace(/\s+/g,' ');
      console.log(id+' POST '+p.status+' | '+txt.slice(0,260));
      if (/host|port|password|created|success/i.test(txt) && !/limit exceeded|error|invalid/i.test(txt)) {
        fs.writeFileSync(process.env.OUT||'result.txt', `SERVER=${id}\nTIME=${ts}\n${txt.slice(0,3000)}\n`);
        console.log('>>> 成功 ' + id);
        ok = true; break;
      }
    } catch(e) { /* 静默 */ }
  }
  if (!ok) console.log('=== 全部满额 ===');
  process.exit(ok?0:2);
})();
