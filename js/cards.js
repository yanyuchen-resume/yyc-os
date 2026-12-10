/* ============================================================
   首屏横向卡片 · 光效控制器
   ・一条全局进度曲线：太阳沿弧线连续走完整个轨道（连续，不跳）
   ・不写任何 !important，不与旧样式打架
   ============================================================ */
(function () {
  'use strict';

  /* 一天的三个色标：日出 → 正午 → 日落 */
  var AMB  = [[255, 180, 140, .5], [0, 160, 255, .4], [255, 90, 0, .6]];
  var TEXT = [[255, 255, 255],     [17, 17, 17],      [255, 255, 255]];
  var AMB_GAIN = 1.3;

  function lerpRGB(a, b, t, withAlpha) {
    var r = Math.round(a[0] + (b[0] - a[0]) * t);
    var g = Math.round(a[1] + (b[1] - a[1]) * t);
    var bl = Math.round(a[2] + (b[2] - a[2]) * t);
    if (!withAlpha) return 'rgb(' + r + ',' + g + ',' + bl + ')';
    var al = (a[3] + (b[3] - a[3]) * t) * AMB_GAIN;
    return 'rgba(' + r + ',' + g + ',' + bl + ',' + Math.max(0, Math.min(1, al)).toFixed(2) + ')';
  }

  function blend(set, p, withAlpha) {
    if (p < .5) return lerpRGB(set[0], set[1], p * 2, withAlpha);
    return lerpRGB(set[1], set[2], (p - .5) * 2, withAlpha);
  }

  function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }

  function init() {
    var track = document.getElementById('skills-track');
    var sticky = document.getElementById('pin-sticky');
    if (!track) return;

    var cards = Array.prototype.slice.call(track.querySelectorAll('.card'));
    if (!cards.length) return;

    /* 首帧：把 data-* 写进真实样式 */
    cards.forEach(function (card) {
      var bg = card.querySelector('.card__bg');
      if (bg && card.dataset.bg) bg.style.backgroundImage = 'url("' + card.dataset.bg + '")';
    });

    function progress() {
      var wrapper = document.getElementById('pin-wrapper');
      var sticky = document.getElementById('pin-sticky');
      if (!wrapper || !sticky) return 0;
      var top = window.innerHeight * 0.05;
      var scrolled = Math.max(0, top - wrapper.getBoundingClientRect().top);
      var span = wrapper.offsetHeight - sticky.offsetHeight;
      return span > 0 ? clamp01(scrolled / span) : 0;
    }

    /* 太阳沿弧线连续走完整个轨道 */
    /* ---- 性能：每帧只算一次，且只在数值变化时写样式 ---- */
    var last = { amb: '', text: '', bright: -1, glowO: '', glowS: '', drift: '' };
    var rafId = 0, pending = false;

    function frame() {
      pending = false;
      var p = progress();

      /* 亮度量化到 0.02 一档：样式写入从每帧 60 次降到十来次 */
      var brightRaw = 0.4 + Math.sin(p * Math.PI) * 0.6;
      var brightness = Math.round(brightRaw * 50) / 50;
      var ambColor = blend(AMB, p, true);
      var textColor = blend(TEXT, p, false);

      var rise = p <= .25 ? p / .25 : (p >= .75 ? (1 - p) / .25 : 1);
      var glowO = (0.35 + rise * 0.55).toFixed(2);
      var glowS = (0.86 + rise * 0.34).toFixed(2);
      var drift = ((p - 0.5) * 5).toFixed(1);

      var ambChanged = ambColor !== last.amb;
      var textChanged = textColor !== last.text;
      var brightChanged = brightness !== last.bright;
      var glowChanged = glowO !== last.glowO || glowS !== last.glowS || drift !== last.drift;

      if (!ambChanged && !textChanged && !brightChanged && !glowChanged) return;

      last.amb = ambColor; last.text = textColor; last.bright = brightness;
      last.glowO = glowO; last.glowS = glowS; last.drift = drift;

      cards.forEach(function (card) {
        if (ambChanged) {
          var amb = card.querySelector('.card__amb');
          if (amb) amb.style.backgroundColor = ambColor;
        }
        if (glowChanged) {
          var glow = card.querySelector('.card__glow');
          if (glow) {
            glow.style.setProperty('--go', glowO);
            glow.style.setProperty('--gs', glowS);
            glow.style.left = 'calc(var(--gx) + ' + drift + '%)';
          }
        }
        if (brightChanged) {
          var bg = card.querySelector('.card__bg');
          if (bg) bg.style.filter = 'brightness(' + brightness.toFixed(2) + ')';
        }
        if (textChanged) {
          var title = card.querySelector('.card__title');
          var icon = card.querySelector('.card__icon');
          if (title) title.style.color = textColor;
          if (icon) icon.style.fill = textColor;
        }
      });
    }

    function update() {
      if (pending) return;
      pending = true;
      rafId = requestAnimationFrame(frame);
    }

    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    update();
    /* 首屏动画结束后再校一次，避免进场位移造成的误差 */
    setTimeout(update, 400);
    setTimeout(update, 1200);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
