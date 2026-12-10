// sshservers.com 自动抢号脚本 —— 跑在 GitHub Actions
const https = require('https');

const USER = process.env.SSH_USER || 'ygauto';
const PASS = process.env.SSH_PASS || 'YgSsh2026!x';
const SERVERS = ['JP4','JP3','JP1','JP2','SG1','SG2','HK1','ID1','IN1','VN1'];
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0';

function req(url, opts={}) {
  return new Promise((resolve, reject) => {
    const u = new URL(url);
    const o = {
      hostname: u.hostname, path: u.pathname + u.search,
      method: opts.method || 'GET',
      headers: Object.assign({'User-Agent': UA, 'Accept': 'text/html,*/*'}, opts.headers || {})
    };
    const r = https.request(o, res => {
      let d = '';
      res.on('data', c => d += c);
      res.on('end', () => resolve({status: res.statusCode, body: d, headers: res.headers}));
    });
    r.on('error', reject);
    if (opts.body) r.write(opts.body);
    r.end();
  });
}

(async () => {
  console.log('=== 开始探测 ' + new Date().toISOString() + ' ===');
  for (const id of SERVERS) {
    try {
      const r = await req(`https://sshservers.com/ssh/${id}/`);
      const limited = /limit exceeded/i.test(r.body);
      const hasForm = /name=["']username["']/.test(r.body);
      console.log(`${id}: status=${r.status} limited=${limited} form=${hasForm}`);
      if (!limited && hasForm) {
        console.log(`>>> ${id} 有名额！`);
        // 提取隐藏字段
        const tokens = {};
        const re = /<input[^>]+name=["']([^"']+)["'][^>]*value=["']([^"']*)["']/gi;
        let m;
        while ((m = re.exec(r.body))) tokens[m[1]] = m[2];
        console.log('hidden fields:', JSON.stringify(tokens).slice(0, 300));
        // 尝试提交
        const body = new URLSearchParams({
          username: USER, password: PASS,
          ...Object.fromEntries(Object.entries(tokens).filter(([k]) => !['username','password'].includes(k)))
        }).toString();
        const post = await req(`https://sshservers.com/ssh/${id}/`, {
          method: 'POST',
          headers: {'Content-Type': 'application/x-www-form-urlencoded', 'Referer': `https://sshservers.com/ssh/${id}/`, 'Content-Length': Buffer.byteLength(body)},
          body
        });
        console.log(`POST ${id}: status=${post.status}`);
        const ok = /success|created|account details|host/i.test(post.body);
        console.log(`结果: ${ok ? '可能成功' : '失败'}`);
        console.log(post.body.replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').slice(0, 600));
        if (ok) {
          console.log('=== 成功，退出 ===');
          process.exit(0);
        }
      }
    } catch (e) {
      console.log(`${id}: ERR ${e.message.slice(0,60)}`);
    }
  }
  console.log('=== 全部满额，等明天 ===');
})();
