/* ============================================================
   首页交互
   一、横向轨道：页面滚动驱动卡片横向位移（钉住 250vh）
   二、标题跟手的小图（只对鼠标生效）
   三、PPT 卡片的椭圆堆叠轮播
   四、滚动/resize 的重算节流
   改这一页之前先读第一节的注释——高度是写死的，改 CSS 要同步改这里。
   ============================================================ */
document.addEventListener('DOMContentLoaded', () => {
  'use strict';

  /* ---------------- 一、横向轨道 ---------------- */

  const wrapper = document.getElementById('pin-wrapper');
  const stickyEl = document.getElementById('pin-sticky');
  const track = document.getElementById('skills-track');

  /* 钉住区的高度写在 CSS 里（.scroll-pin-wrapper 是 250vh）。
     这里只负责把「滚了多少」换算成「卡片移了多少」。
     两处必须一致：改 CSS 的高度，要同时改这里的 PIN_HEIGHT_VH。 */
  const PIN_HEIGHT_VH = 250;

  /* 粘住的位置：视口顶部往下 5%，和 CSS 里的 top 对齐 */
  const STICKY_TOP_RATIO = 0.05;

  /* 轨道能移动的最大距离：内容宽 - 可视宽。小于 0 说明装得下，不用移 */
  function maxShift() {
    return Math.max(0, track.scrollWidth - stickyEl.offsetWidth);
  }

  /* 已经滚过钉住区的比例，0 → 1 */
  function scrollProgress(rect) {
    const stickyTop = window.innerHeight * STICKY_TOP_RATIO;
    const scrolled = Math.max(0, stickyTop - rect.top);
    const total = wrapper.offsetHeight - stickyEl.offsetHeight;
    if (total <= 0) return 0;
    return Math.max(0, Math.min(1, scrolled / total));
  }

  function updateScroll() {
    if (!wrapper || !stickyEl || !track) return;

    /* 内容比屏幕窄：不钉住，直接铺开 */
    if (track.scrollWidth <= stickyEl.offsetWidth) {
      wrapper.style.height = 'auto';
      track.style.transform = 'translateX(0px)';
      return;
    }

    wrapper.style.height = PIN_HEIGHT_VH + 'vh';

    const rect = wrapper.getBoundingClientRect();
    const shift = scrollProgress(rect) * maxShift();
    track.style.transform = 'translateX(-' + shift + 'px)';
  }


  /* ---------------- 入场：滚到才出现 ---------------- */

  /* 页面里带 .fade-in-up 的元素初始 opacity 0，
     靠这个观察器加 .visible。漏了它，这些区块会一直空着。 */
  const revealObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add('visible');
      revealObserver.unobserve(entry.target);
    });
  }, { root: null, rootMargin: '0px', threshold: 0.15 });

  document.querySelectorAll('.fade-in-up').forEach((el) => revealObserver.observe(el));

  /* ---------------- 二、标题跟手小图 ---------------- */

  /* 只在有鼠标的设备上建这个元素，触屏留着没意义还多一个 DOM 节点 */
  const hasPointer = window.matchMedia('(pointer: fine)').matches;
  let cursorFollower = null;

  if (hasPointer) {
    cursorFollower = document.createElement('div');
    cursorFollower.className = 'cursor-follower';
    cursorFollower.innerHTML =
      '<img src="" onerror="this.style.display=\'none\'">' +
      '<span class="follower-placeholder"></span>';
    document.body.appendChild(cursorFollower);
  }

  if (cursorFollower) {
    let mouseX = window.innerWidth / 2;
    let mouseY = window.innerHeight / 2;
    let followX = mouseX;
    let followY = mouseY;
    const EASE = 0.15;   /* 越小越飘，0.15 是跟手又不抖的那档 */

    window.addEventListener('mousemove', (e) => {
      mouseX = e.clientX;
      mouseY = e.clientY;
    });

    (function animateFollower() {
      followX += (mouseX - followX) * EASE;
      followY += (mouseY - followY) * EASE;
      cursorFollower.style.left = followX + 'px';
      cursorFollower.style.top = followY + 'px';
      requestAnimationFrame(animateFollower);
    })();

    let hideTimer;
    document.querySelectorAll('.dp-item').forEach((item) => {
      item.addEventListener('mouseenter', () => {
        clearTimeout(hideTimer);
        const targetImg = item.getAttribute('data-hover-img');
        const imgEl = cursorFollower.querySelector('img');
        const spanEl = cursorFollower.querySelector('.follower-placeholder');

        if (imgEl.getAttribute('src') !== targetImg) {
          imgEl.style.animation = 'none';
          void imgEl.offsetWidth;          /* 强制回流，让每张图都重播一次入场 */
          imgEl.src = targetImg;
          spanEl.textContent = targetImg;
          imgEl.style.display = 'block';
          imgEl.style.animation = 'followerImgSpin .5s cubic-bezier(.2,.8,.2,1) forwards';
        }
        cursorFollower.classList.add('active');
      });

      item.addEventListener('mouseleave', () => {
        hideTimer = setTimeout(() => cursorFollower.classList.remove('active'), 50);
      });
    });
  }

  /* ---------------- 三、椭圆堆叠轮播 ---------------- */

  const ellItems = Array.from(document.querySelectorAll('.elliptical-item'));
  const totalEll = ellItems.length;
  let currEllIdx = 0;

  /* 每一档的缩放与横向偏移。档位越远越小、越往外推 */
  const ELL_TIERS = [
    { scale: 1,    z: 10, opacity: 1,   brightness: 1   },
    { scale: 0.85, z: 9,  opacity: 1,   brightness: 0.5 },
    { scale: 0.7,  z: 8,  opacity: 1,   brightness: 0.2 }
  ];

  /* 偏移用 vw，手机上要收回一点，否则两侧会被裁掉 */
  function ellOffsets() {
    const narrow = window.innerWidth < 768;
    return narrow ? [18, 32] : [22, 40];
  }

  window.moveElliptical = function (dir) {
    if (!totalEll) return;
    currEllIdx = (currEllIdx + dir + totalEll) % totalEll;
    updateElliptical();
  };

  function updateElliptical() {
    if (!totalEll) return;

    const [off1, off2] = ellOffsets();

    ellItems.forEach((item, index) => {
      let offset = index - currEllIdx;

      /* 首尾相接：把偏移折到 [-n/2, n/2]，堆叠才会循环 */
      if (offset < -Math.floor(totalEll / 2)) offset += totalEll;
      if (offset > Math.floor(totalEll / 2)) offset -= totalEll;

      item.className = 'elliptical-item';

      const depth = Math.abs(offset);

      if (depth > 2) {
        /* 三档之外：藏起来，但不移出文档流 */
        item.style.transform = 'translate(-50%, -50%) scale(.5)';
        item.style.zIndex = 1;
        item.style.opacity = 0;
        item.style.pointerEvents = 'none';
        return;
      }

      const tier = ELL_TIERS[depth];
      const shift = depth === 0 ? 0 : Math.sign(offset) * (depth === 1 ? off1 : off2);

      item.style.transform =
        'translate(calc(-50% + ' + shift + 'vw), -50%) scale(' + tier.scale + ')';
      item.style.zIndex = tier.z;
      item.style.opacity = tier.opacity;
      item.style.filter = 'brightness(' + tier.brightness + ')';
      item.style.pointerEvents = 'auto';

      if (depth === 0) item.classList.add('active');
    });
  }

  if (totalEll) {
    updateElliptical();

    const btnPrev = document.querySelector('.ell-prev');
    const btnNext = document.querySelector('.ell-next');

    if (btnPrev) btnPrev.addEventListener('click', () => window.moveElliptical(-1));
    if (btnNext) btnNext.addEventListener('click', () => window.moveElliptical(1));

    ellItems.forEach((item) => {
      item.addEventListener('click', () => {
        if (typeof openPPTPage === 'function') openPPTPage();
      });
    });
  }

  /* ---------------- 四、节流与绑定 ---------------- */

  /* 滚动事件可能一帧来好几次，合并成每帧最多算一次 */
  let rafPending = false;
  window.addEventListener('scroll', () => {
    if (rafPending) return;
    rafPending = true;
    requestAnimationFrame(() => {
      rafPending = false;
      updateScroll();
    });
  }, { passive: true });

  window.addEventListener('resize', () => {
    updateScroll();
    updateElliptical();
  });

  window.addEventListener('load', updateScroll);

  updateScroll();
});
