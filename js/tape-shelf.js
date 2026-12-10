/* 无尽磁带库 · 风格化版（极简黑）
   不追写实光照：全场只用无光照材质 + 雾，靠剪影、细线和一条扫光撑住画面。
   · 磁带 = 一条条竖直细线（实例化，亮度随位置微变）
   · 每隔一段浮一枚真实标签（你的 18 盘磁带），作为唯一的“内容亮面”
   · 一条青色扫光从深处往眼前走，作为唯一的时间感
   全部几何、着色、运动都在这里生成。 */

import * as THREE from 'three';

const canvas = document.getElementById('stage');
const veil = document.getElementById('veil');
const veilText = document.getElementById('veilText');
const veilBar = document.getElementById('veilBar');
const posEl = document.getElementById('pos');
const speedBar = document.getElementById('speedBar');
const tapeCountEl = document.getElementById('tapeCount');

const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const isMobile = matchMedia('(max-width: 767px), (max-width: 1024px) and (pointer: coarse)').matches;

/* ---------- 常量 ---------- */
const SEG_LEN = 4.5;
const SEG_COUNT = isMobile ? 9 : 14;
const TOTAL = SEG_LEN * SEG_COUNT;
const AISLE = isMobile ? 0.92 : 1.25;   // 半宽：窄，才像走在架子缝里

const ATLAS_COLS = 6;
const ATLAS_W = 320, ATLAS_H = 200;   // 16:10，贴合磁带盒正面

const BG = '#05070a';

/* ---------- 渲染器 ---------- */
const renderer = new THREE.WebGLRenderer({ canvas, antialias: !isMobile, alpha: false });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, isMobile ? 1.6 : 2));
renderer.setSize(innerWidth, innerHeight, false);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NoToneMapping;

const scene = new THREE.Scene();
scene.add(new THREE.HemisphereLight('#a9d9e8', '#0a1014', 1.1));
const warm = new THREE.DirectionalLight('#ffd7a6', 1.5);
warm.position.set(-2.5, 6, -5);
scene.add(warm);
const rim = new THREE.PointLight('#3ee0ff', 6, 14, 2);
rim.position.set(-0.4, 1.9, -3.2);
scene.add(rim);
scene.background = new THREE.Color(BG);
scene.fog = new THREE.FogExp2(BG, 0.075);

const camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.05, 60);
camera.position.set(0, 1.5, 0);

/* 扫光：一条从深处推过来的柔光带 */
const sweepCanvas = document.createElement('canvas');
sweepCanvas.width = 32; sweepCanvas.height = 256;
{
  const c = sweepCanvas.getContext('2d');
  const g = c.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, 'rgba(34,211,238,0)');
  g.addColorStop(0.45, 'rgba(120,240,255,0.55)');
  g.addColorStop(0.55, 'rgba(120,240,255,0.55)');
  g.addColorStop(1, 'rgba(34,211,238,0)');
  c.fillStyle = g;
  c.fillRect(0, 0, 32, 256);
}
const sweepTex = new THREE.CanvasTexture(sweepCanvas);
sweepTex.colorSpace = THREE.SRGBColorSpace;
const sweepMat = new THREE.MeshBasicMaterial({
  map: sweepTex, transparent: true, opacity: 0.28,
  blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false
});

/* ---------- 标签图集 ---------- */
let tapeList = [];
let atlasTex = null;
const labelMat = new THREE.MeshBasicMaterial({
  color: 0xffffff, transparent: true, side: THREE.DoubleSide, fog: true
});
labelMat.onBeforeCompile = (shader) => {
  shader.uniforms.atlasSize = { value: new THREE.Vector2(1 / ATLAS_COLS, 1) };
  shader.vertexShader = 'attribute vec2 aCell;\nuniform vec2 atlasSize;\nvarying vec2 vCell;\n' +
    shader.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n vCell = aCell;');
  shader.fragmentShader = 'uniform vec2 atlasSize;\nvarying vec2 vCell;\n' +
    shader.fragmentShader.replace('#include <map_fragment>',
      `#ifdef USE_MAP
         vec2 cellUv = vMapUv * atlasSize + vCell;
         diffuseColor *= texture2D(map, cellUv);
       #endif`);
  labelMat.userData.shader = shader;
};

async function buildAtlas() {
  const res = await fetch('assets/library/images.json');
  if (!res.ok) throw new Error('图片清单加载失败');
  tapeList = await res.json();

  const rows = Math.ceil(tapeList.length / ATLAS_COLS);
  const cvs = document.createElement('canvas');
  cvs.width = ATLAS_COLS * ATLAS_W;
  cvs.height = rows * ATLAS_H;
  const ctx = cvs.getContext('2d');

  let done = 0;
  await Promise.all(tapeList.map(async (tape, i) => {
    const img = new Image();
    img.src = tape.cover;
    const x = (i % ATLAS_COLS) * ATLAS_W;
    const y = Math.floor(i / ATLAS_COLS) * ATLAS_H;
    try {
      await img.decode();
      var sw = img.width, sh = img.height;
      var sRatio = sw / sh, dRatio = ATLAS_W / ATLAS_H;
      if (sRatio > dRatio) { sw = sh * dRatio; } else { sh = sw / dRatio; }
      var sx = (img.width - sw) / 2, sy = (img.height - sh) / 2;
      ctx.drawImage(img, sx, sy, sw, sh, x, y, ATLAS_W, ATLAS_H);
    } catch {
      ctx.fillStyle = '#0f1a20'; ctx.fillRect(x, y, ATLAS_W, ATLAS_H);
      ctx.fillStyle = '#8fe6f7'; ctx.font = '600 24px sans-serif';
      ctx.fillText(tape.title.slice(0, 6), x + 18, y + 70);
    }
    done++;
    if (veilBar) veilBar.style.width = Math.round((done / tapeList.length) * 100) + '%';
    /* 加载文案人格化：不报百分比，报"正在做什么" */
    if (veilText) {
      var lines = ['正在把磁带盒摆上架…', '擦一下柜子上的灰…', '把标签一盒一盒贴好…', '调一下顶灯…', '后退一步看看…'];
      var i = Math.min(lines.length - 1, Math.floor((done / tapeList.length) * lines.length));
      if (veilText.textContent !== lines[i]) veilText.textContent = lines[i];
    }
  }));

  atlasTex = new THREE.CanvasTexture(cvs);
  atlasTex.colorSpace = THREE.SRGBColorSpace;
  atlasTex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  labelMat.map = atlasTex;
  labelMat.needsUpdate = true;

  setTimeout(() => {
    const sh = labelMat.userData.shader;
    if (sh) sh.uniforms.atlasSize.value.set(1 / ATLAS_COLS, 1 / rows);
  }, 0);
  labelMat.userData.rows = rows;
}

/* ---------- 造段：3D 磁带盒 ---------- */
const segments = [];
const dummy = new THREE.Object3D();

const TAPE_W = 0.40, TAPE_H = 0.26, TAPE_D = 0.095;
const boxGeo = new THREE.BoxGeometry(TAPE_W, TAPE_H, TAPE_D);
const labelGeo = new THREE.PlaneGeometry(TAPE_W * 0.9, TAPE_H * 0.86);
const railGeo = new THREE.BoxGeometry(0.02, 0.02, SEG_LEN);
const postGeo = new THREE.BoxGeometry(0.035, 2.3, 0.035);

// 磁带壳：有一点金属感，才看得出厚度
const shellMat = new THREE.MeshStandardMaterial({ color: '#232e37', roughness: 0.52, metalness: 0.35 });
// 层板：深色，吃掉细节，只留轮廓
const railMat = new THREE.MeshStandardMaterial({ color: '#2c3941', roughness: 0.6, metalness: 0.4 });
const postMat = new THREE.MeshStandardMaterial({ color: '#1a232a', roughness: 0.8 });

const ROWS = 3;
const ROW_Y = [1.02, 1.44, 1.86];
const SPACING = 0.36;                 // 每盘沿 z 的间距
const PER_SEG = Math.floor(SEG_LEN / SPACING);

function buildSegment(segIndex) {
  const g = new THREE.Group();
  const count = ROWS * PER_SEG * 2;
  const shells = new THREE.InstancedMesh(boxGeo, shellMat, count);
  const labels = new THREE.InstancedMesh(labelGeo, labelMat, count);
  const cells = new Float32Array(count * 2);

  let n = 0;
  for (const side of [-1, 1]) {
    for (let r = 0; r < ROWS; r++) {
      for (let k = 0; k < PER_SEG; k++) {
        const z = -0.3 - k * SPACING;
        const y = ROW_Y[r] + Math.sin(k * 1.7 + r) * 0.006;
        const x = side * AISLE;
        const tilt = (Math.random() - 0.5) * 0.12;   // 每盘微微歪，别像壁纸
        const rotY = (side < 0 ? Math.PI / 2 : -Math.PI / 2) + tilt;

        dummy.position.set(x, y, z);
        dummy.rotation.set(0, rotY, tilt * 0.6);
        dummy.scale.setScalar(0.94 + Math.random() * 0.1);
        dummy.updateMatrix();
        shells.setMatrixAt(n, dummy.matrix);

        // 标签面贴在朝向走廊的一侧
        dummy.position.set(x + side * -(TAPE_D / 2 + 0.004), y, z);
        dummy.updateMatrix();
        labels.setMatrixAt(n, dummy.matrix);

        const idx = (segIndex * 5 + n) % Math.max(tapeList.length, 1);
        cells[n * 2] = (idx % ATLAS_COLS) / ATLAS_COLS;
        cells[n * 2 + 1] = 1 - (Math.floor(idx / ATLAS_COLS) + 1) / (labelMat.userData.rows || 1);
        n++;
      }
    }
  }

  shells.instanceMatrix.needsUpdate = true;
  labels.geometry = labels.geometry.clone();
  labels.geometry.setAttribute('aCell', new THREE.InstancedBufferAttribute(cells, 2));
  labels.instanceMatrix.needsUpdate = true;
  g.add(shells, labels);

  /* 层板 + 端柱 */
  for (const side of [-1, 1]) {
    for (let r = 0; r <= ROWS; r++) {
      const y = 0.88 + r * 0.42;
      const rail = new THREE.Mesh(railGeo, railMat);
      rail.position.set(side * (AISLE - 0.03), y, -SEG_LEN / 2);
      g.add(rail);
    }
    const post = new THREE.Mesh(postGeo, postMat);
    post.position.set(side * (AISLE + 0.03), 1.35, -SEG_LEN + 0.05);
    g.add(post);
  }

  /* 层板下的灯带：唯一的自发光，给每层一条亮线 */
  for (const side of [-1, 1]) {
    for (let r = 0; r < ROWS; r++) {
      const strip = new THREE.Mesh(
        new THREE.BoxGeometry(0.012, 0.006, SEG_LEN * 0.92),
        new THREE.MeshBasicMaterial({ color: '#7fe9ff', transparent: true, opacity: 0.75 })
      );
      strip.position.set(side * (AISLE - 0.09), 0.92 + r * 0.42, -SEG_LEN / 2);
      g.add(strip);
    }
  }

  return g;
}

/* 浮在架子上的真实标签：整条走廊里只有十几枚，作为唯一的内容亮面 */
const heroLabels = [];

function buildHeroLabels() {
  const rows = labelMat.userData.rows || 1;
  const group = new THREE.Group();
  const spacing = isMobile ? 7.5 : 6;
  const count = Math.floor(TOTAL / spacing);

  for (let i = 0; i < count; i++) {
    const z = -1.5 - i * spacing;
    const side = i % 2 === 0 ? -1 : 1;
    const y = 1.32 + (i % 3) * 0.18;
    const idx = i % Math.max(tapeList.length, 1);

    const heroGeo = new THREE.PlaneGeometry(0.52, 0.72);
    const geo = heroGeo;
    const cellX = (idx % ATLAS_COLS) / ATLAS_COLS;
    const cellY = 1 - (Math.floor(idx / ATLAS_COLS) + 1) / rows;
    const verts = geo.attributes.position.count;
    const cells = new Float32Array(verts * 2);
    for (let v = 0; v < verts; v++) { cells[v * 2] = cellX; cells[v * 2 + 1] = cellY; }
    geo.setAttribute('aCell', new THREE.BufferAttribute(cells, 2));

    const mesh = new THREE.Mesh(geo, labelMat);
    mesh.position.set(side * (AISLE - 0.02), y, z);
    mesh.rotation.y = side < 0 ? Math.PI / 2 : -Math.PI / 2;
    mesh.userData.baseY = y;
    group.add(mesh);
    heroLabels.push(mesh);
  }
  return group;
}

/* ---------- 扫光 ---------- */
const sweep = new THREE.Mesh(new THREE.PlaneGeometry(AISLE * 2.6, 2.4), sweepMat);
sweep.rotation.x = -Math.PI / 2;
sweep.position.set(0, 2.25, -TOTAL / 2);

/* ---------- 交互状态 ---------- */
let travel = 0;
let baseSpeed = reduce ? 0 : (isMobile ? 0.62 : 0.82);
let boost = 0;
let down = false, yaw = 0, yawTarget = 0, lastX = 0, pointerId = null;

canvas.addEventListener('pointerdown', (e) => {
  down = true; pointerId = e.pointerId; lastX = e.clientX;
  canvas.classList.add('is-down');
});
canvas.addEventListener('pointermove', (e) => {
  if (!down || e.pointerId !== pointerId) return;
  yawTarget = Math.max(-0.55, Math.min(0.55, yawTarget + (e.clientX - lastX) * 0.0018));
  lastX = e.clientX;
});
function up() { down = false; pointerId = null; canvas.classList.remove('is-down'); }
canvas.addEventListener('pointerup', up);
canvas.addEventListener('pointercancel', up);
window.addEventListener('blur', up);
canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  baseSpeed = Math.max(0, Math.min(6, baseSpeed - e.deltaY * 0.003));
}, { passive: false });

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight, false);
});

/* ---------- 主循环 ---------- */
const clock = new THREE.Clock();

function fmt(t) {
  const s = Math.floor(t);
  return [Math.floor(s / 3600), Math.floor((s % 3600) / 60), s % 60]
    .map((v) => String(v).padStart(2, '0')).join(':');
}

function tick() {
  requestAnimationFrame(tick);
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;

  boost += ((down ? 1 : 0) - boost) * (down ? 0.09 : 0.05);
  travel = (travel + (baseSpeed + boost * 6.5) * dt) % TOTAL;

  for (let i = 0; i < segments.length; i++) {
    segments[i].position.z = -TOTAL + ((i * SEG_LEN + travel) % TOTAL);
  }

  // 浮标：跟着走廊循环，靠近时略微放大
  const spacing = isMobile ? 7.5 : 6;
  const span = heroLabels.length * spacing;
  for (let i = 0; i < heroLabels.length; i++) {
    const local = (i * spacing + travel) % span;
    heroLabels[i].position.z = -1.2 - (span - local);
  }

  // 扫光：从深处推过来，每 9 秒一轮
  const cycle = (t * 0.55) % 1;
  sweep.position.z = -TOTAL * (1 - cycle) * 0.55 - 1;

  yaw += (yawTarget - yaw) * 0.06;
  camera.rotation.y = -yaw * 0.55;
  if (!reduce) {
    camera.position.y = 1.5 + Math.sin(t * 0.55) * 0.012;
    camera.rotation.z = Math.sin(t * 0.28) * 0.003;
  }

  if (posEl) posEl.textContent = fmt(travel * 7.4 + t);
  if (speedBar) speedBar.style.width = Math.min(100, 10 + (baseSpeed + boost * 6.5) * 12) + '%';

  renderer.render(scene, camera);
}

/* ---------- 启动 ---------- */
(async function boot() {
  try {
    await buildAtlas();
    for (let i = 0; i < SEG_COUNT; i++) {
      const seg = buildSegment();
      segments.push(seg);
      scene.add(seg);
    }
    scene.add(buildHeroLabels());
    scene.add(sweep);
    if (tapeCountEl) tapeCountEl.textContent = tapeList.length;

    clock.start();
    tick();
    requestAnimationFrame(() => veil.classList.add('is-gone'));
  } catch (err) {
    console.error(err);
    const box = veil.querySelector('.veil__box');
    if (box) {
      box.innerHTML = '<div class="err">这台设备的 WebGL 没能启动，或者 three.js 没加载上。<br><br>回 <a href="index.html" style="color:#22d3ee">首页</a> 看作品。</div>';
    }
  }
})();
