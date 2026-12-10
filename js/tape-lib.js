/* 库页：hero + 横向行 + Lattice 拼图墙 + 放大查看
   拼图墙按 Folia 的 12×8 块模板（blockTemplates.ts）落位：
   4 套模板 × 4 种镜像，块的朝向由 (col + row*2) 与坐标哈希决定。 */
(function () {
  'use strict';

  /* ---------- 块模板 ---------- */
  var BLOCK_COLS = 12, BLOCK_ROWS = 8, SLOTS_PER_BLOCK = 12;
  var TEMPLATES = [
    [{x:0,y:0,c:3,r:2},{x:3,y:0,c:6,r:4},{x:9,y:0,c:3,r:2},{x:0,y:2,c:3,r:2},
     {x:9,y:2,c:3,r:4},{x:0,y:4,c:4,r:4},{x:4,y:4,c:2,r:2},{x:6,y:4,c:3,r:2},
     {x:4,y:6,c:2,r:2},{x:6,y:6,c:2,r:2},{x:8,y:6,c:2,r:2},{x:10,y:6,c:2,r:2}],
    [{x:0,y:0,c:2,r:3},{x:2,y:0,c:2,r:3},{x:4,y:0,c:2,r:3},{x:6,y:0,c:6,r:4},
     {x:0,y:3,c:6,r:2},{x:6,y:4,c:2,r:4},{x:8,y:4,c:2,r:4},{x:10,y:4,c:2,r:2},
     {x:0,y:5,c:2,r:3},{x:2,y:5,c:2,r:3},{x:4,y:5,c:2,r:3},{x:10,y:6,c:2,r:2}],
    [{x:0,y:0,c:6,r:4},{x:6,y:0,c:6,r:3},{x:6,y:3,c:4,r:3},{x:10,y:3,c:2,r:2},
     {x:0,y:4,c:4,r:2},{x:4,y:4,c:2,r:2},{x:10,y:5,c:2,r:3},{x:0,y:6,c:2,r:2},
     {x:2,y:6,c:2,r:2},{x:4,y:6,c:2,r:2},{x:6,y:6,c:2,r:2},{x:8,y:6,c:2,r:2}],
    [{x:0,y:0,c:2,r:2},{x:2,y:0,c:2,r:2},{x:4,y:0,c:4,r:3},{x:8,y:0,c:2,r:4},
     {x:10,y:0,c:2,r:4},{x:0,y:2,c:2,r:3},{x:2,y:2,c:2,r:2},{x:4,y:3,c:4,r:3},
     {x:2,y:4,c:2,r:2},{x:8,y:4,c:4,r:4},{x:0,y:5,c:2,r:3},{x:2,y:6,c:6,r:2}]
  ];

  var flipX = function (slots) {
    return slots.map(function (t) { return { x: BLOCK_COLS - t.x - t.c, y: t.y, c: t.c, r: t.r }; });
  };
  var flipY = function (slots) {
    return slots.map(function (t) { return { x: t.x, y: BLOCK_ROWS - t.y - t.r, c: t.c, r: t.r }; });
  };
  var REFLECTIONS = [
    function (s) { return s; }, flipX, flipY,
    function (s) { return flipX(flipY(s)); }
  ];

  var ORIENTED = [];
  TEMPLATES.forEach(function (tpl) {
    REFLECTIONS.forEach(function (re) { ORIENTED.push(re(tpl)); });
  });

  function hash2(a, b) {
    var v = Math.imul(a, 0x9e3779b1) ^ Math.imul(b, 0x85ebca6b);
    v = Math.imul(v ^ (v >>> 15), 0x2c1b3c6d);
    v ^= v >>> 12;
    return v >>> 0;
  }
  function blockTemplate(col, row) {
    var count = TEMPLATES.length;
    var tpl = ((col + row * 2) % count + count) % count;
    var orient = tpl * REFLECTIONS.length + (hash2(col, row) % REFLECTIONS.length);
    return ORIENTED[orient];
  }

  /* ---------- 数据 ---------- */
  fetch('assets/library/images.json')
    .then(function (r) { if (!r.ok) throw 0; return r.json(); })
    .then(render)
    .catch(function () {
      var sub = document.getElementById('heroSub');
      if (sub) sub.textContent = '清单没加载上，画布与走廊仍可进入';
    });

  function render(list) {
    if (!list || !list.length) return;

    var subEl = document.getElementById('heroSub');
    if (subEl) subEl.textContent = list.length + ' 张 · 项目 / 证书 / 现场 · 2026';

    /* 横向行 */
    var row = document.querySelector('.row');
    /* 只留一张卡：磁带库自己的封套 */
    row.innerHTML = '';
    var card = document.createElement('article');
    card.className = 'tcard tcard--solo';
    card.innerHTML =
      '<div class="tcard__shot"><img src="assets/generated/cover-cassette.webp" alt="磁带库封套" loading="lazy" decoding="async"></div>' +
      '<div class="tcard__meta">TRK 00 &nbsp;·&nbsp; ARCHIVE &nbsp;&nbsp;|&nbsp;&nbsp; SIDE A &nbsp;&nbsp;|&nbsp;&nbsp; ' + list.length + ' 盘 · 2026</div>' +
      '<h3 class="tcard__t">磁带库<br>一个人的存档柜</h3>' +
      '<div class="tcard__acts">' +
        '<a class="tcard__btn tcard__btn--solid" href="tape-shelf.html">进 3D 走廊 ↗</a>' +
        '<a class="tcard__btn" href="tape-drop.html">把带子倒出来 ↗</a>' +
      '</div>';
    row.appendChild(card);

    /* 拼图墙（已改为无限画布，这里跳过） */
    var wall = document.querySelector('.lattice');
    if (!wall) return;
    wall.innerHTML = '';
    var blocks = Math.ceil(list.length / SLOTS_PER_BLOCK);

    for (var b = 0; b < blocks; b++) {
      var tpl = blockTemplate(0, b);
      for (var k = 0; k < SLOTS_PER_BLOCK; k++) {
        var idx = b * SLOTS_PER_BLOCK + k;
        if (idx >= list.length) break;
        var t = list[idx];
        var slot = tpl[k];

        var d = document.createElement('div');
        d.className = 'tile' + (slot.c * slot.r >= 6 ? ' tile--roomy' : '');
        d.style.gridColumn = (slot.x + 1) + ' / span ' + slot.c;
        d.style.gridRow = (b * BLOCK_ROWS + slot.y + 1) + ' / span ' + slot.r;
        d.innerHTML =
          '<img src="' + t.cover + '" alt="' + t.title + '" loading="lazy">' +
          '<span class="tile__badge">' + String(idx + 1).padStart(2, '0') + '</span>' +
          '<span class="tile__copy"><strong class="tile__t">' + t.title + '</strong>' +
          '<span class="tile__s">' + (b % 2 ? 'SIDE B' : 'SIDE A') + ' · 2026</span></span>';
        (function (item) {
          d.addEventListener('click', function () { openViewer(item); });
        })(t);
        wall.appendChild(d);
      }
    }
  }

  /* ---------- 放大查看 ---------- */
  var viewer = document.getElementById('viewer');
  var vImg = document.getElementById('viewerImg');
  var vCap = document.getElementById('viewerCap');
  var vX = document.getElementById('viewerX');

  window.openTape = function (t) { openViewer(t); };

  function openViewer(t) {
    if (!viewer) return;
    vImg.src = t.cover;
    vCap.textContent = t.title;
    viewer.classList.add('on');
    if (vX) vX.focus({ preventScroll: true });
  }
  function closeViewer() {
    if (!viewer) return;
    viewer.classList.remove('on');
    vImg.src = '';
  }
  if (vX) vX.addEventListener('click', closeViewer);
  if (viewer) viewer.addEventListener('click', function (e) { if (e.target === viewer) closeViewer(); });
  document.addEventListener('keydown', function (e) {
    if (viewer && viewer.classList.contains('on') && e.key === 'Escape') closeViewer();
  });

  /* ---------- 顶栏滚动加深 ---------- */
  var top = document.querySelector('.top');
  window.addEventListener('scroll', function () {
    if (!top) return;
    top.style.background = window.scrollY > 40
      ? 'rgba(8,9,12,.96)'
      : 'linear-gradient(rgba(8,9,12,.92),rgba(8,9,12,.5) 70%,transparent)';
  }, { passive: true });
})();
