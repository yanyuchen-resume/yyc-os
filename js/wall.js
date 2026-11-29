/* 足迹墙
   三级存储，自动降级：
     1) api/wall.js  —— 部署到 Vercel + Upstash 后永久保存，所有人可见
     2) ntfy 频道    —— 无需配置，所有人都能看，但只保留 12 小时（临时共享）
     3) localStorage —— 离线兜底，仅本机可见
   前端始终先读最快的能用的那一层，提交时写入同一层并回读刷新。 */
(function () {
  'use strict';

  var form = document.getElementById('wallForm');
  var list = document.getElementById('wallList');
  var hint = document.getElementById('wallHint');
  if (!form || !list) return;

  var KEY = 'yyc-wall';                    // 本地缓存
  var API = ['api/wall.js',                 // 同域部署（推荐）
             'https://www.yycos.com.cn/api/wall.js'];  // 已有线上接口
  var activeApi = null;
  var NTFY = 'https://ntfy.sh';            // 公共频道服务
  var TOPIC = 'yyc-wall-yanyuchen-2026';   // 频道名（别人看不到这个文件就猜不到）
  var MODE = null;                         // 'api' | 'ntfy' | 'local'

  /* ---------- 工具 ---------- */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function fmt(ts) {
    var d = new Date(ts || Date.now());
    if (isNaN(d)) return '';
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function local() {
    try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch (e) { return []; }
  }
  function saveLocal(items) {
    try { localStorage.setItem(KEY, JSON.stringify(items.slice(0, 30))); } catch (e) {}
  }

  /* ---------- 渲染 ---------- */
  function render(items) {
    if (!items || !items.length) {
      list.innerHTML = '<p class="wall__empty">还没有人留言，你来当第一个。</p>';
      return;
    }
    list.innerHTML = items.map(function (m) {
      return '<div class="msg"><div class="msg__h">' + esc(m.name || '匿名') +
        '<span>' + fmt(m.time) + '</span></div>' +
        '<div class="msg__b">' + esc(m.message || '') + '</div></div>';
    }).join('');
  }
  function setHint(text) { if (hint) hint.textContent = text; }

  /* ---------- 1. 自建接口（支持多端点，逐个探测） ---------- */
  function tryApi(i) {
    if (i >= API.length) return Promise.reject(new Error('no api'));
    var url = API[i];
    return fetch(url, { headers: { accept: 'application/json' }, cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw 0; return r.json(); })
      .then(function (d) {
        var items = Array.isArray(d) ? d : (d && d.list) || [];
        if (!Array.isArray(items)) throw 0;
        activeApi = url;
        return items;
      })
      .catch(function () { return tryApi(i + 1); });
  }
  function apiLoad() { return tryApi(0); }
  function apiPost(name, message) {
    var url = activeApi || API[0];
    return fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name: name, message: message })
    }).then(function (r) { if (!r.ok) throw 0; return true; });
  }

  /* ---------- 2. 公共频道（ntfy） ---------- */
  function ntfyLoad() {
    return fetch(NTFY + '/' + TOPIC + '/json?poll=1&since=24h', { cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw 0; return r.text(); })
      .then(function (txt) {
        return txt.trim().split('\n').map(function (line) {
          try { return JSON.parse(line); } catch (e) { return null; }
        }).filter(function (e) { return e && e.event === 'message'; })
          .map(function (e) {
            var parts = String(e.message || '').split('\u0001');
            return { name: parts[0] || '匿名', message: parts[1] || '', time: (e.time || 0) * 1000 };
          })
          .filter(function (m) { return m.message; })
          .reverse()
          .slice(0, 20);
      });
  }
  function ntfyPost(name, message) {
    return fetch(NTFY + '/' + TOPIC, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain' },
      body: name + '\u0001' + message
    }).then(function (r) { if (!r.ok) throw 0; return true; });
  }

  /* ---------- 加载：按优先级探测 ---------- */
  function load() {
    apiLoad().then(function (items) {
      MODE = 'api';
      render(items);
      saveLocal(items);
      setHint('已连接留言接口 · 所有人可见 · 同一 IP 每分钟最多 5 条' + (activeApi && activeApi.indexOf('http') === 0 ? ' · 线上库' : ''));
    }).catch(function () {
      return ntfyLoad().then(function (items) {
        MODE = 'ntfy';
        render(items);
        saveLocal(items);
        setHint('公共频道模式 · 所有人可见 · 留言保留 12 小时');
      });
    }).catch(function () {
      MODE = 'local';
      render(local());
      setHint('离线模式 · 留言只保存在这台设备');
    });
  }

  /* ---------- 提交 ---------- */
  var lastPost = 0;
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var nameEl = document.getElementById('wallName');
    var msgEl = document.getElementById('wallMsg');
    var now = Date.now();
    if (now - lastPost < 8000) { setHint('慢一点，8 秒后再发。'); return; }

    var name = (nameEl.value || '').trim().slice(0, 24) || '匿名访客';
    var message = (msgEl.value || '').trim().slice(0, 120);
    if (!message) { msgEl.focus(); return; }
    lastPost = now;

    var items = local();
    items.unshift({ name: name, message: message, time: now });
    saveLocal(items);

    if (MODE === 'api') {
      apiPost(name, message)
        .then(function () { setTimeout(load, 600); })
        .catch(function () { setHint('发送失败，已暂存在本机。'); });
    } else if (MODE === 'ntfy') {
      ntfyPost(name, message)
        .then(function () { msgEl.value = ''; setTimeout(load, 900); })
        .catch(function () { setHint('发送失败，已暂存在本机。'); });
    } else {
      render(items); msgEl.value = '';
    }
    msgEl.value = '';
    render(items);
  });

  load();
})();
