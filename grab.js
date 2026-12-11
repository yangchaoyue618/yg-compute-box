// sshservers.com 自动抢号 v2 —— 带 cookie、隐藏字段、多服务器轮询
const https = require('https');
const { URL } = require('url');

const USER = process.env.SSH_USER || 'ygauto';
const PASS = process.env.SSH_PASS || 'YgSsh2026!x';
const SERVERS = (process.env.SERVERS || 'JP4,JP3,JP1,JP2,SG1,SG2,HK1,ID1,IN1,VN1').split(',');
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

const jar = {};
function cookieHeader() {
  return Object.entries(jar).map(([k, v]) => `${k}=${v}`).join('; ');
}
function saveCookies(res) {
  const sc = res.headers['set-cookie'] || [];
  for (const c of sc) {
    const [pair] = c.split(';');
    const i = pair.indexOf('=');
    if (i > 0) jar[pair.slice(0, i).trim()] = pair.slice(i + 1).trim();
  }
}

function req(url, opts = {}) {
  return new Promise((resolve, reject) => {
    const u = new URL(url);
    const headers = {
      'User-Agent': UA,
      'Accept': 'text/html,application/xhtml+xml,*/*',
      'Accept-Language': 'en-US,en;q=0.9',
      'Referer': opts.referer || url,
    };
    if (cookieHeader()) headers['Cookie'] = cookieHeader();
    if (opts.body) {
      headers['Content-Type'] = 'application/x-www-form-urlencoded';
      headers['Content-Length'] = Buffer.byteLength(opts.body);
    }
    const r = https.request({
      hostname: u.hostname,
      path: u.pathname + u.search,
      method: opts.method || 'GET',
      headers,
      timeout: 30000,
    }, res => {
      let d = '';
      res.on('data', c => d += c);
      res.on('end', () => { saveCookies(res); resolve({ status: res.statusCode, body: d, headers: res.headers }); });
    });
    r.on('error', reject);
    r.on('timeout', () => { r.destroy(); reject(new Error('timeout')); });
    if (opts.body) r.write(opts.body);
    r.end();
  });
}

// 从 HTML 提取表单字段
function parseForm(html) {
  const fields = {};
  const re = /<input[^>]*name=["']([^"']+)["'][^>]*>/gi;
  let m;
  while ((m = re.exec(html))) {
    const tag = m[0];
    const name = m[1];
    const vm = tag.match(/value=["']([^"']*)["']/i);
    const type = (tag.match(/type=["']([^"']+)["']/i) || [])[1] || 'text';
    if (type === 'submit' || type === 'button') continue;
    fields[name] = vm ? vm[1] : '';
  }
  return fields;
}

(async () => {
  console.log('=== 开始 ' + new Date().toISOString() + ' ===');
  let hit = false;

  for (const id of SERVERS) {
    const url = `https://sshservers.com/ssh/${id}/`;
    try {
      const r = await req(url);
      if (/limit exceeded/i.test(r.body)) {
        console.log(`${id}: 满`);
        continue;
      }
      const hasUser = /name=["']username["']/.test(r.body);
      console.log(`${id}: status=${r.status} 表单=${hasUser} len=${r.body.length}`);
      if (!hasUser) { console.log(`  ${id}: 无表单，跳过`); continue; }

      const fields = parseForm(r.body);
      console.log('  隐藏字段:', JSON.stringify(fields).slice(0, 200));

      const body = new URLSearchParams({
        ...fields,
        username: USER,
        password: PASS,
      }).toString();

      const p = await req(url, { method: 'POST', body, referer: url });
      const txt = p.body.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
      console.log(`  POST status=${p.status} len=${p.body.length}`);
      console.log('  响应:', txt.slice(0, 300));

      // 成功特征：出现 host/port/password 或 "Your SSH account"
      if (/host|port|ssh|created|success|password/i.test(txt) && !/limit exceeded|error|invalid/i.test(txt)) {
        console.log('  >>> 可能成功！');
        const out = process.env.OUT || 'result.txt';
        require('fs').writeFileSync(out, `SERVER=${id}\nTIME=${new Date().toISOString()}\n${txt.slice(0, 2000)}\n`);
        hit = true;
        break;
      }
    } catch (e) {
      console.log(`${id}: ERR ${e.message.slice(0, 60)}`);
    }
  }
  console.log(hit ? '=== 抢到 ===' : '=== 全部满额 ===');
})().catch(e => { console.log('FATAL', e.message); process.exit(1); });
