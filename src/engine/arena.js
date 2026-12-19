// Canvas setup, 2.5D arena bounds, Titan Raid layout, player entity, and object pools.
'use strict';

/* ===================== CANVAS & 2.5D ARENA ===================== */
const canvas = document.getElementById('arena-canvas');
const ctx = canvas.getContext('2d');
let cw = 1280, ch = 720, canvasDpr = 1;

function resize() {
  cw = window.innerWidth;
  ch = window.innerHeight;
  canvasDpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(cw * canvasDpr);
  canvas.height = Math.round(ch * canvasDpr);
  ctx.setTransform(canvasDpr, 0, 0, canvasDpr, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
}
window.addEventListener('resize', resize);

function getTitanRaidLayout() {
  const iw = 640, ih = 360;
  const scale = Math.max(cw / iw, ch / ih);
  const dw = iw * scale;
  const dh = ih * scale;
  const dx = (cw - dw) * 0.5;
  const dy = (ch - dh) * 0.42;
  return {
    scale, dx, dy, dw, dh,
    parapetY: dy + dh * 0.48,
    waistY: dy + dh * 0.58,
    floorMinY: Math.max(ch * 0.53, dy + dh * 0.56),
    floorMaxY: Math.min(ch * 0.78, dy + dh * 0.88),
    hudSafeTop: Math.max(82, ch * 0.13)
  };
}

function arenaBounds() {
  if (state.activeDungeon && TITAN_RAID_CONFIG[state.activeDungeon.id]) {
    const L = getTitanRaidLayout();
    const minY = Math.max(ch * 0.55, L.floorMinY);
    return {
      minX: Math.max(cw * 0.14, L.dx + L.dw * 0.12),
      maxX: Math.min(cw * 0.86, L.dx + L.dw * 0.88),
      minY,
      maxY: Math.max(minY + 60, L.floorMaxY)
    };
  }
  const biome = typeof getCurrentBiome === 'function' ? getCurrentBiome() : null;
  const minYFrac = Math.max(0.48, (biome && biome.floorMinYRatio) ? biome.floorMinYRatio : 0.48);
  return {
    minX: cw * 0.15,
    maxX: cw * 0.85,
    minY: ch * minYFrac,
    maxY: ch * 0.77
  };
}

/* ===================== ENTITIES ===================== */
const zack = {
  x: cw * 0.5,
  y: ch * 0.56,
  dir: 1,
  hp: 4200,
  shieldHp: 0,
  shieldTimer: 0,
  lifestealTimer: 0,
  boneRingTick: 0,
  shieldKind: 'smoke',
  state: 'idle', // idle | run | burst
  animTimer: 0,
  frame: 0,
  burstTimer: 0,
  autoSkillGcd: 0,
  hitFlash: 0,
  manualTarget: null, // {x, y, life}
  autoDodgeTarget: null,
  iframeTimer: 0,
  dropTimer: 0,
  dropDur: 0.28,
  dropStartH: 0,
  dropHeight: 0,
  landSquash: 0,
  pendingTagEntry: null
};

// Zero-GC Object Pools for 60 FPS Mobile Lock during dense swarm + 2x Speed
const _popupPool = [];
const _vfxPool = [];
const _dustPool = [];
const _lootPool = [];
const _enemyPool = [];
function compactPool(arr, keepFn, pool, maxPool) {
  let w = 0;
  for (let i = 0; i < arr.length; i++) {
    const item = arr[i];
    if (keepFn(item)) {
      arr[w++] = item;
    } else if (pool && pool.length < maxPool) {
      pool.push(item);
    }
  }
  arr.length = w;
}

let enemies = [];
let vfxList = [];
let dustList = [];
let zackDustCd = 0;
let popups = [];
let bossTelegraphs = [];
let bossCraters = [];
