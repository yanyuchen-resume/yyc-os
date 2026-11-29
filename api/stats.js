export const config = { runtime: 'edge' };

export default async function handler(req) {
  const headers = { 
    "Access-Control-Allow-Origin": "*", 
    "Content-Type": "application/json" 
  };

  // 处理跨域预检
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers });
  }

  const UPSTASH_URL = process.env.UPSTASH_REDIS_REST_URL;
  const UPSTASH_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN;

  if (!UPSTASH_URL || !UPSTASH_TOKEN) {
    return new Response(JSON.stringify({ error: "未配置 Upstash" }), { status: 500, headers });
  }

  try {
    if (req.method === 'POST') {
      // 接收 chat.js 发来的 token 数量，并累加
      const body = await req.json();
      const { tokens } = body;
      
      await fetch(`${UPSTASH_URL}/incrby/yyc_total_tokens/${tokens || 0}`, {
        headers: { Authorization: `Bearer ${UPSTASH_TOKEN}` }
      });
      return new Response(JSON.stringify({ success: true }), { status: 200, headers });
    }

    if (req.method === 'GET') {
      // 获取真实数据
      const res = await fetch(`${UPSTASH_URL}/get/yyc_total_tokens`, {
        headers: { Authorization: `Bearer ${UPSTASH_TOKEN}` }
      });
      const json = await res.json();
      return new Response(JSON.stringify({ tokens: json.result || 0 }), { status: 200, headers });
    }
    
    return new Response("Method Not Allowed", { status: 405, headers });
  } catch (error) {
    return new Response(JSON.stringify({ error: error.message }), { status: 500, headers });
  }
}