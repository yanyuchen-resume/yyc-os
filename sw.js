'use strict';
/* 自毁式 Service Worker
   旧版本在访客浏览器里注册过缓存；这个文件被请求时只做三件事：
   1) 清空所有缓存  2) 注销自己  3) 不再接管任何请求
   访客只要访问一次，旧缓存就彻底消失，之后完全走服务器。 */
self.addEventListener('install', function () { self.skipWaiting(); });

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys()
      .then(function (keys) { return Promise.all(keys.map(function (k) { return caches.delete(k); })); })
      .then(function () { return self.registration.unregister(); })
      .then(function () { return self.clients.matchAll(); })
      .then(function (list) { list.forEach(function (c) { c.navigate(c.url); }); })
  );
});
