/* 磁带库 · 无限画布
   二维取模循环铺满：拖拽退远、lerp 跟随、双指缩放、点击放大。
   素材来自 assets/library/images.json 的作品图，由本文件现场铺到画布上。 */
(function () {
  'use strict';

  var root = document.getElementById('canvasRoot');
  if (!root) return;

  var vp = root.querySelector('.canvas__vp');
  var stage = root.querySelector('.canvas__stage');
  var hint = root.querySelector('.canvas__hint');

  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var mobile = matchMedia('(max-width: 767px)');
  var MIN_SCALE = 0.78;

  var tiles = [];           // 模板卡片
  var items = [];           // 平铺出来的实例
  var currX = 0, currY = 0, targetX = 0, targetY = 0;
  var down = false, moved = false, startX = 0, startY = 0, dragX = 0, dragY = 0;
  var pointerId = null, captured = null, timer = 0;
  var zoom = 1, zoomStart = 1, pinchStart = 0;
  var pointers = new Map();
  var cols = 0, rows = 0, gridW = 0, gridH = 0, wrapLeft = 0, wrapTop = 0;
  var itemW = 0, itemH = 0, gapX = 0, gapY = 0;

  /* ---------- 素材 ---------- */
  fetch('assets/library/images.json')
    .then(function (r) { if (!r.ok) throw 0; return r.json(); })
    .then(function (list) {
      list.forEach(function (t, i) {
        var el = document.createElement('figure');
        el.className = 'canvas__item';
        el.innerHTML = '<img src="' + t.cover + '" alt="' + t.title + '" loading="lazy">' +
                       '<figcaption>' + (t.tag || '') + ' · ' + t.title + '</figcaption>';
        el.__tape = t;
        tiles.push(el);
      });
      initGrid();
      requestAnimationFrame(render);
      if (hint) hint.style.opacity = '';
    })
    .catch(function () {
      if (hint) hint.textContent = '清单没加载上';
    });

  /* ---------- 铺格 ---------- */
  function initGrid() {
    var w = vp.clientWidth, h = vp.clientHeight;
    if (!w || !h || !tiles.length) return;

    var oldStepX = itemW + gapX, oldStepY = itemH + gapY;
    var isMobile = mobile.matches;

    gapX = isMobile ? 12 : 28;
    gapY = isMobile ? 16 : 36;
    itemW = isMobile ? (w - gapX) / 2.1 : Math.max(w / 4.2, h / 3.2 * 0.8);
    itemH = itemW * 0.98;                 // 接近方形：截图和照片都不至于被切太多

    var stepX = itemW + gapX, stepY = itemH + gapY;
    var sourceCols = isMobile ? 2 : 4;
    var sourceRows = Math.ceil(tiles.length / sourceCols);

    cols = Math.ceil((Math.ceil(w / MIN_SCALE / stepX) + 2) / sourceCols) * sourceCols;
    rows = Math.ceil((Math.ceil(h / MIN_SCALE / stepY) + 2) / sourceRows) * sourceRows;
    gridW = cols * stepX;
    gridH = rows * stepY;
    wrapLeft = -w * (1 / MIN_SCALE - 1) / 2 - stepX;
    wrapTop = -h * (1 / MIN_SCALE - 1) / 2 - stepY;

    var count = cols * rows;
    while (items.length < count) {
      var it = tiles[items.length % tiles.length].cloneNode(true);
      stage.appendChild(it);
      items.push(it);
    }
    while (items.length > count) items.pop().remove();

    items.forEach(function (item, index) {
      item.style.width = itemW + 'px';
      item.style.height = itemH + 'px';
      var col = index % cols, row = Math.floor(index / cols);
      var src = tiles[((row % sourceRows) * sourceCols + col % sourceCols) % tiles.length];
      var img = item.querySelector('img');
      var want = src && src.querySelector('img');
      if (img && want && img.getAttribute('src') !== want.getAttribute('src')) {
        img.src = want.getAttribute('src');
        img.alt = want.getAttribute('alt') || '';
      }
      var cap = item.querySelector('figcaption');
      var wantCap = src && src.querySelector('figcaption');
      if (cap && wantCap) cap.textContent = wantCap.textContent;
      item.__tape = src && src.__tape;
    });

    if (oldStepX && oldStepY) {
      currX = targetX = targetX / oldStepX * stepX;
      currY = targetY = targetY / oldStepY * stepY;
    }
  }

  /* ---------- 渲染 ---------- */
  function render() {
    requestAnimationFrame(render);
    currX += (targetX - currX) * 0.085;
    currY += (targetY - currY) * 0.085;
    for (var i = 0; i < items.length; i++) {
      var col = i % cols, row = Math.floor(i / cols);
      var rawX = col * (itemW + gapX);
      var rawY = row * (itemH + gapY);
      if (col % 2) rawY += (itemH + gapY) / 2;
      var x = ((rawX + currX - wrapLeft) % gridW + gridW) % gridW + wrapLeft;
      var y = ((rawY + currY - wrapTop) % gridH + gridH) % gridH + wrapTop;
      items[i].style.transform = 'translate3d(' + x.toFixed(2) + 'px,' + y.toFixed(2) + 'px,0)';
    }
  }

  function activate() {
    root.classList.add('is-active');
    clearTimeout(timer);
    timer = setTimeout(function () {
      if (down) return;
      root.classList.remove('is-active');
    }, 320);
  }

  /* ---------- 手势 ---------- */
  root.addEventListener('pointerdown', function (e) {
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 2) {
      var p = Array.from(pointers.values());
      pinchStart = Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y);
      zoomStart = zoom;
      down = false;
      return;
    }
    if (!e.isPrimary || e.button !== 0) return;
    pointerId = e.pointerId; down = true; moved = false;
    startX = e.clientX; startY = e.clientY;
    targetX = currX; targetY = currY;
    dragX = targetX; dragY = targetY;
    captured = e.target;
    try { captured.setPointerCapture(e.pointerId); } catch (err) {}
    root.classList.add('is-grabbing');
  });

  root.addEventListener('pointermove', function (e) {
    if (pointers.has(e.pointerId)) pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 2 && pinchStart) {
      var p = Array.from(pointers.values());
      var d = Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y);
      zoom = Math.min(1.8, Math.max(0.6, zoomStart * (d / pinchStart)));
      root.style.setProperty('--zoom', zoom.toFixed(3));
      return;
    }
    if (!down || e.pointerId !== pointerId) return;
    var dx = e.clientX - startX, dy = e.clientY - startY;
    if (!moved && Math.sqrt(dx * dx + dy * dy) < 6) return;
    moved = true;
    activate();
    targetX = dragX + dx / zoom;
    targetY = dragY + dy / zoom;
  });

  function up(e) {
    if (e && e.pointerId !== undefined) pointers.delete(e.pointerId);
    if (pointers.size < 2) pinchStart = 0;
    if (!down) return;
    var pid = pointerId;
    down = false; pointerId = null;
    try {
      if (captured && captured.hasPointerCapture(pid)) captured.releasePointerCapture(pid);
    } catch (err) {}
    root.classList.remove('is-grabbing');
    if (moved) activate();
  }
  root.addEventListener('pointerup', up);
  root.addEventListener('pointercancel', up);
  root.addEventListener('lostpointercapture', up);
  window.addEventListener('blur', function () { up(); });

  root.addEventListener('wheel', function (e) {
    if (e.ctrlKey) {
      e.preventDefault();
      zoom = Math.min(1.8, Math.max(0.6, zoom * (e.deltaY > 0 ? 0.94 : 1.06)));
      root.style.setProperty('--zoom', zoom.toFixed(3));
      return;
    }
    e.preventDefault();
    moved = true; activate();
    var unit = e.deltaMode === 1 ? 16 : 1;
    targetX -= (e.deltaX * unit) / zoom;
    targetY -= (e.deltaY * unit) / zoom;
  }, { passive: false });

  /* 点击放大（拖过就不算点击） */
  stage.addEventListener('click', function (e) {
    if (moved) return;
    var item = e.target.closest('.canvas__item');
    if (!item || !item.__tape) return;
    if (window.openTape) window.openTape(item.__tape);
  });

  if ('ResizeObserver' in window) new ResizeObserver(initGrid).observe(vp);
  mobile.addEventListener('change', initGrid);
})();
