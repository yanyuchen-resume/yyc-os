export const config = { runtime: 'edge' };

/* 留言墙 API —— P6 加固版
   1. CORS 从 * 收窄到自有域名（含本地调试端口），不再对全网开放写入；
   2. 输入长度、字符集与空白校验，避免超长/控制字符/空内容刷屏；
   3. 基于 Upstash INCR 的轻量限流（同一 IP 60s 内最多 5 次写入）；
   4. GET 不缓存，避免 CDN 返回旧留言。 */

const ALLOWED_HOSTS = [
  'https://www.yycos.com.cn',
  'https://yycos.com.cn',
];
const DEV_PORTS = /^http:\/\/(localhost|127\.0\.0\.1|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+)(:\d+)?$/;

function pickOrigin(req) {
  const origin = req.headers.get('origin') || '';
  if (!origin) return null;                       // 同源直接访问，无 Origin 头
  if (ALLOWED_HOSTS.includes(origin)) return origin;
  if (DEV_PORTS.test(origin)) return origin;
  return false;                                   // 明确拒绝
}

function clean(value, max) {
  return String(value == null ? '' : value)
    .replace(/[\u0000-\u001F\u007F]/g, '')        // 控制字符
    .replace(/[<>]/g, '')                         // 标签尖括号
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
}

export default async function handler(req) {
  const allow = pickOrigin(req);
  const base = { 'Content-Type': 'application/json; charset=utf-8' };
  const headers = allow
    ? { ...base, 'Access-Control-Allow-Origin': allow, 'Vary': 'Origin',
        'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type',
        'Access-Control-Max-Age': '86400' }
    : base;                                        // 不给陌生来源 CORS 头，浏览器自会拦

  if (req.method === 'OPTIONS') {
    return new Response(null, { status: allow ? 204 : 403, headers });
  }
  if (allow === false) {
    return new Response(JSON.stringify({ error: '来源不在白名单' }), { status: 403, headers });
  }

  const UPSTASH_URL = process.env.UPSTASH_REDIS_REST_URL;
  const UPSTASH_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!UPSTASH_URL || !UPSTASH_TOKEN) {
    return new Response(JSON.stringify({ error: '未配置 Upstash 环境变量' }), { status: 500, headers });
  }
  const auth = { Authorization: `Bearer ${UPSTASH_TOKEN}` };

  try {
    if (req.method === 'POST') {
      const ip = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'anon';
      const rlKey = `rl:wall:${ip}`;
      const rlRes = await fetch(`${UPSTASH_URL}/pipeline`, {
        method: 'POST',
        headers: { ...auth, 'Content-Type': 'application/json' },
        body: JSON.stringify([['INCR', rlKey], ['EXPIRE', rlKey, 60]])
      });
      const rlJson = await rlRes.json().catch(() => []);
      const hits = Number((rlJson[0] || {}).result || 0);
      if (hits > 5) {
        return new Response(JSON.stringify({ error: '今天的话有点多，歇一会儿再来。', limited: true }), {
          status: 429, headers: { ...headers, 'Retry-After': '60' }
        });
      }

      let body = {};
      try { body = await req.json(); } catch (e) { body = {}; }

      const name = clean(body.name, 24) || '匿名访客';
      const message = clean(body.message, 120);
      if (!message) {
        return new Response(JSON.stringify({ error: '留言不能为空' }), { status: 400, headers });
      }

      const data = JSON.stringify({ name, message, time: Date.now() });

      await fetch(`${UPSTASH_URL}/lpush/wall/${encodeURIComponent(data)}`, { headers: auth });
      await fetch(`${UPSTASH_URL}/ltrim/wall/0/19`, { headers: auth });

      return new Response(JSON.stringify({ success: true }), { status: 200, headers });
    }

    if (req.method === 'GET') {
      const res = await fetch(`${UPSTASH_URL}/lrange/wall/0/19`, { headers: auth });
      const json = await res.json();
      const list = (json.result || [])
        .map((item) => { try { return JSON.parse(item); } catch (e) { return null; } })
        .filter(Boolean);
      return new Response(JSON.stringify(list), {
        status: 200,
        headers: { ...headers, 'Cache-Control': 'no-store, max-age=0' }
      });
    }

    return new Response(JSON.stringify({ error: 'Method Not Allowed' }), { status: 405, headers });
  } catch (error) {
    return new Response(JSON.stringify({ error: '服务暂时不可用' }), { status: 500, headers });
  }
}
