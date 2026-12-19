// 2.5D depth-sorted canvas renderer (arena background, hero, enemies, shadows, VFX).
'use strict';

/* ===================== RENDER LOOP (TRUE 2.5D DEPTH SORT) ===================== */
let _biomeTransition = null;

function startBiomeCrossfade(fromBiome, toBiome, duration = 1450) {
  if (!fromBiome || !toBiome || fromBiome === toBiome) return;
  _biomeTransition = {
    fromBiome,
    toBiome,
    startedAt: performance.now(),
    duration: Math.max(400, duration || 1450),
    sweepColor: toBiome.emberColor || '#ffd95a'
  };
}

const _skyBloomCache = Object.create(null);
function _getSkyBloomSprite(hexColor) {
  const key = hexColor || '#ff7a2f';
  if (_skyBloomCache[key]) return _skyBloomCache[key];
  const sz = 128;
  const c = document.createElement('canvas');
  c.width = sz;
  c.height = sz;
  const g = c.getContext('2d');
  const cx = sz * 0.5;
  const grad = g.createRadialGradient(cx, cx, 0, cx, cx, cx);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.18, key);
  grad.addColorStop(0.52, key + '55');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, sz, sz);
  _skyBloomCache[key] = c;
  return c;
}

function _drawLayer3SkyAtmosphere(now, bandH, opts, alpha = 1.0) {
  const mainCol = (opts && opts.bloomColor) || '#ff7a2f';
  const secCol = (opts && opts.particleColor) || '#ffd266';
  const falling = !!(opts && opts.falling);
  const intensity = (opts && opts.intensity) || 1.0;
  const bloomMain = _getSkyBloomSprite(mainCol);
  const bloomSec = _getSkyBloomSprite(secCol);
  const hBand = Math.max(120, bandH || ch * 0.54);

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, cw, Math.min(ch, hBand + 40));
  ctx.clip();
  ctx.globalCompositeOperation = 'lighter';

  // 1. Atmospheric Horizon & Sky Bloom Halos (cached radial sprites, zero shadowBlur)
  const pulse = 1 + Math.sin(now * 0.0014) * 0.09;
  const swayX = Math.sin(now * 0.00045) * Math.min(48, cw * 0.045);
  const coreW = cw * 0.72 * pulse;
  const coreH = hBand * 0.92 * pulse;
  ctx.globalAlpha = Math.min(0.42, 0.24 * intensity * alpha);
  ctx.drawImage(bloomMain, (cw - coreW) * 0.5 + swayX, hBand * 0.74 - coreH * 0.5, coreW, coreH);

  const cloudW = cw * 0.46;
  const cloudH = hBand * 0.68;
  const driftA = Math.sin(now * 0.00038 + 0.7) * (cw * 0.14);
  const driftB = Math.cos(now * 0.00031 + 2.1) * (cw * 0.16);
  ctx.globalAlpha = Math.min(0.28, 0.14 * intensity * alpha);
  ctx.drawImage(bloomSec, cw * 0.24 - cloudW * 0.5 + driftA, hBand * 0.34 - cloudH * 0.5, cloudW, cloudH);
  ctx.drawImage(bloomMain, cw * 0.76 - cloudW * 0.5 + driftB, hBand * 0.38 - cloudH * 0.5, cloudW, cloudH);

  // 2. Volumetric Diagonal God-Ray Shimmer Shafts
  for (let r = 0; r < 3; r++) {
    const rayPhase = now * (0.00042 + r * 0.00011) + r * 2.15;
    const rayAlpha = (0.032 + 0.036 * (0.5 + 0.5 * Math.sin(rayPhase))) * intensity * alpha;
    const rx = cw * (0.20 + r * 0.30) + Math.sin(rayPhase * 0.7) * (cw * 0.05);
    const rw = cw * (0.08 + (r % 2) * 0.04);
    const skew = cw * 0.11;
    ctx.globalAlpha = rayAlpha;
    const rg = ctx.createLinearGradient(rx, 0, rx + skew * 0.5, hBand);
    rg.addColorStop(0, mainCol);
    rg.addColorStop(0.55, secCol);
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.moveTo(rx - rw * 0.45, 0);
    ctx.lineTo(rx + rw * 0.45, 0);
    ctx.lineTo(rx + rw * 0.95 + skew, hBand);
    ctx.lineTo(rx - rw * 0.15 + skew, hBand);
    ctx.closePath();
    ctx.fill();
  }

  const _lowFx = Boolean(state.gfx && state.gfx.lowFx);

  // 3. Soft Bokeh Bloom Motes (skipped in Low FX)
  if (!_lowFx) {
    for (let i = 0; i < 10; i++) {
      const seed = i * 131.7 + 19.3;
      const spdY = (falling ? 0.014 : 0.018) * (0.65 + (i % 4) * 0.22);
      const travel = (seed * 21 + now * spdY) % hBand;
      const py = falling ? travel : (hBand - travel);
      const curl = Math.sin(now * 0.0009 + i * 1.7) * 26;
      const px = ((seed * 37 + now * 0.009 * (i % 2 === 0 ? 1 : -0.7) + curl) % cw + cw) % cw;
      const sz = 16 + (i % 4) * 7;
      const edgeFade = Math.sin(Math.max(0, Math.min(1, py / hBand)) * Math.PI);
      const twinkle = 0.55 + 0.45 * Math.sin(now * 0.0026 + i * 2.1);
      ctx.globalAlpha = Math.min(0.44, 0.28 * intensity * edgeFade * twinkle * alpha);
      ctx.drawImage(i % 2 === 0 ? bloomMain : bloomSec, px - sz * 0.5, py - sz * 0.5, sz, sz);
    }
  }

  // 4. Shader-Style Dual-Pass Glowing Sparks / Embers / Snowflakes (reduced in Low FX)
  const count = _lowFx ? 10 : (falling ? 32 : 24);
  for (let i = 0; i < count; i++) {
    const seed = i * 89.3 + 7.1;
    const speedY = (falling ? 0.024 : 0.030) * (0.60 + (i % 5) * 0.20);
    const travel = (seed * 19 + now * speedY) % hBand;
    const py = falling ? travel : (hBand - travel);
    const vxWave = Math.sin(now * (falling ? 0.0016 : 0.0022) + i * 1.37) * (falling ? 24 : 18);
    const px = ((seed * 29 + now * (falling ? 0.011 : 0.015) * (0.55 + (i % 3) * 0.28) + vxWave) % cw + cw) % cw;
    const normY = py / hBand;
    const fade = falling ? (1 - normY * 0.35) : Math.sin(Math.max(0, Math.min(1, normY)) * Math.PI);
    const pulseP = 0.5 + 0.5 * Math.sin(now * 0.0045 + i * 1.9);
    const haloSz = (i % 4 === 0 ? 15 : 10);

    // Outer bloom halo (skipped in Low FX)
    if (!_lowFx) {
      ctx.globalAlpha = Math.max(0.06, 0.42 * intensity * fade * pulseP * alpha);
      ctx.drawImage(i % 3 === 0 ? bloomSec : bloomMain, px - haloSz * 0.5, py - haloSz * 0.5, haloSz, haloSz);
    }

    // Crisp bright shader core (stretched spark or snowflake diamond)
    ctx.globalAlpha = Math.max(0.14, 0.85 * fade * (0.6 + 0.4 * pulseP) * alpha);
    ctx.fillStyle = (i % 3 === 0) ? '#ffffff' : secCol;
    if (falling) {
      const s = (i % 4 === 0) ? 3.5 : 2.5;
      ctx.fillRect(Math.round(px - s * 0.5), Math.round(py - s * 0.5), s, s);
    } else {
      const w = (i % 3 === 0) ? 2.5 : 2;
      const h = (i % 3 === 0) ? 6.5 : 4.5;
      ctx.fillRect(Math.round(px - w * 0.5), Math.round(py - h * 0.5), w, h);
    }
  }

  // 5. High-Altitude 4-Point Shimmer Glints (skipped in Low FX)
  if (!_lowFx) {
    for (let i = 0; i < 12; i++) {
      const seed = i * 173.1 + 41;
      const tw = Math.sin(now * (0.0028 + (i % 3) * 0.0009) + seed);
      if (tw <= 0.15) continue;
      const gx = ((seed * 47) % (cw * 0.92)) + cw * 0.04;
      const gy = ((seed * 23) % (hBand * 0.62)) + hBand * 0.06;
      const arm = (3 + (i % 3) * 2) * tw;
      ctx.globalAlpha = 0.55 * tw * intensity * alpha;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(Math.round(gx - arm), Math.round(gy - 0.7), Math.round(arm * 2), 1.4);
      ctx.fillRect(Math.round(gx - 0.7), Math.round(gy - arm), 1.4, Math.round(arm * 2));
    }
  }

  ctx.restore();
}

function _drawSingleBiomeLayers(biome, shakeX, shakeY, alpha = 1.0) {
  const skyImg = biome.skyKey ? IMGS[biome.skyKey] : null;
  const floorImg = biome.floorKey ? IMGS[biome.floorKey] : null;
  const now = performance.now();

  if (skyImg && skyImg.complete && skyImg.naturalWidth && floorImg && floorImg.complete && floorImg.naturalWidth) {
    const fiw = floorImg.naturalWidth, fih = floorImg.naturalHeight;
    const fScale = Math.max((cw + 18) / fiw, (ch + 18) / fih);
    const fdw = fiw * fScale, fdh = fih * fScale;
    const fdx = (cw - fdw) * 0.5;
    const fdy = (ch - fdh) * 0.36;
    const horizonY = fdy + fdh * (biome.horizonRatio || 0.384);

    // LAYER 3 (BACK): Panoramic Sky with smooth gentle left-right drift (ZERO shake, ZERO hero jitter)
    const siw = skyImg.naturalWidth, sih = skyImg.naturalHeight;
    const skyAnchor = biome.skyHorizonAnchor || 0.87;
    const sScale = Math.max((cw + 64) / siw, (horizonY + 48) / (sih * skyAnchor));
    const sdw = siw * sScale, sdh = sih * sScale;
    const maxDrift = Math.min(22, Math.max(8, (sdw - cw) * 0.42));
    const skyDriftX = Math.sin(now * 0.00035) * maxDrift;
    const sdx = (cw - sdw) * 0.5 + skyDriftX;
    const sdyBase = Math.min(0, (horizonY + fdh * 0.03) - sdh * skyAnchor);
    const sdy = Math.min(0, Math.max(horizonY + 24 - sdh, sdyBase));

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(skyImg, sdx, sdy, sdw, sdh);
    ctx.restore();

    // Layer 3 Sky Bloom + Volumetric God-Rays + Shader Particle Field
    const bioIdx = Math.max(0, state.chapter - 1) % 3;
    const bioBloom = bioIdx === 1 ? '#6beeff' : (bioIdx === 2 ? '#a855f7' : '#ff5c28');
    _drawLayer3SkyAtmosphere(now, Math.max(120, horizonY + 26), {
      bloomColor: bioBloom,
      particleColor: biome.emberColor || '#ffd266',
      falling: !!biome.emberFall,
      intensity: 1.0
    }, alpha);

    // LAYER 1 (FRONT): Foreground 2.5D Battle Arena Platform (ZERO screen shake)
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(floorImg, Math.round(fdx), Math.round(fdy), Math.round(fdw), Math.round(fdh));
    const wt = typeof getWorldTier === 'function' ? getWorldTier(state.chapter) : null;
    if (wt && wt.tint) {
      ctx.fillStyle = wt.tint;
      ctx.fillRect(0, 0, cw, ch);
    }
    ctx.restore();
    return;
  }

  const img = IMGS[biome.arenaKey] || IMGS.arenaBg;
  ctx.save();
  ctx.globalAlpha = alpha;
  if (!img || !img.complete || !img.naturalWidth) {
    ctx.fillStyle = '#120d22';
    ctx.fillRect(0, 0, cw, ch);
    ctx.restore();
    return;
  }
  const iw = img.naturalWidth, ih = img.naturalHeight;
  const scale = Math.max((cw + 18) / iw, (ch + 18) / ih);
  const dw = iw * scale, dh = ih * scale;
  const dx = (cw - dw) * 0.5;
  const dy = (ch - dh) * 0.36;
  ctx.drawImage(img, dx, dy, dw, dh);
  const wtFb = typeof getWorldTier === 'function' ? getWorldTier(state.chapter) : null;
  if (wtFb && wtFb.tint) {
    ctx.fillStyle = wtFb.tint;
    ctx.fillRect(0, 0, cw, ch);
  }
  ctx.restore();
}

function _drawBiomeCrossfadeSweep(p, sweepColor) {
  const env = Math.sin(p * Math.PI);
  if (env <= 0.01) return;
  const sweepW = Math.max(180, cw * 0.34);
  const sweepX = -sweepW + (cw + sweepW * 2) * (1 - Math.pow(1 - p, 1.5));

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const grad = ctx.createLinearGradient(sweepX - sweepW * 0.5, 0, sweepX + sweepW * 0.5, 0);
  grad.addColorStop(0, 'rgba(255, 224, 140, 0)');
  grad.addColorStop(0.35, `rgba(255, 220, 130, ${(0.14 * env).toFixed(3)})`);
  grad.addColorStop(0.5, `rgba(255, 245, 205, ${(0.28 * env).toFixed(3)})`);
  grad.addColorStop(0.65, `rgba(255, 220, 130, ${(0.14 * env).toFixed(3)})`);
  grad.addColorStop(1, 'rgba(255, 224, 140, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, cw, ch);

  for (let i = 0; i < 24; i++) {
    const seed = i * 53.7;
    const mx = sweepX + Math.sin(seed) * sweepW * 0.42 - (i % 5) * 14;
    const my = ((seed * 31) % ch) - p * (36 + (i % 4) * 18);
    const sz = (i % 3 === 0) ? 5 : 3;
    ctx.globalAlpha = Math.max(0, Math.min(0.85, env * (0.45 + 0.4 * Math.sin(seed + p * 8))));
    ctx.fillStyle = i % 2 === 0 ? '#fff2c2' : sweepColor;
    ctx.fillRect(Math.round(mx), Math.round((my + ch) % ch), sz, sz);
  }
  ctx.restore();
}

function drawArenaBg(shakeX = 0, shakeY = 0) {
  const ad = state.activeDungeon;
  const titanCfg = ad ? TITAN_RAID_CONFIG[ad.id] : null;
  const skyImg = titanCfg ? (IMGS[titanCfg.skyKey || 'raidSkyBg'] || IMGS.raidSkyBg) : null;
  if (titanCfg && skyImg && skyImg.complete && skyImg.naturalWidth) {
    const fgImg = IMGS[titanCfg.fgKey || 'raidPlatformFg'] || IMGS.raidPlatformFg;
    const bodyImg = IMGS[titanCfg.bodyKey];
    const L = getTitanRaidLayout();
    const { scale, dx, dy, dw, dh, waistY, hudSafeTop } = L;
    const now = performance.now();

    // LAYER 3 (BACK): Sky with smooth gentle left-right drift + Atmospheric Tint + Embers/Snow (NO shake)
    const skyScale = Math.max(scale * 1.05, (cw + 64) / 640);
    const sdw = 640 * skyScale;
    const sdh = 360 * skyScale;
    const maxSkyDrift = Math.min(20, Math.max(8, (sdw - cw) * 0.42));
    const skyDriftX = Math.sin(now * 0.00035) * maxSkyDrift;
    const sdx = (cw - sdw) * 0.5 + skyDriftX;
    const sdy = (ch - sdh) * 0.42;
    ctx.save();
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(skyImg, sdx, sdy, sdw, sdh);
    ctx.fillStyle = titanCfg.skyTint;
    ctx.fillRect(0, 0, cw, ch);
    ctx.restore();

    // Layer 3 Sky Bloom + Volumetric God-Rays + Shader Particle Field (behind Colossal Boss & Cliff)
    _drawLayer3SkyAtmosphere(now, Math.max(150, waistY + 24), {
      bloomColor: titanCfg.glowColor || '#ff5c3b',
      particleColor: titanCfg.emberColor || '#ffd266',
      falling: !!titanCfg.snowfall,
      intensity: ad && ad.id === 'world_boss' ? 1.28 : 1.12
    }, 1.0);

    // LAYER 2: Colossal Background Titan Boss Looming Behind the Ruined Stone Cliff!
    // Strictly height-fitted between hudSafeTop & waistY so the FULL HEAD/CROWN/HORNS are always visible!
    if (bodyImg && bodyImg.complete && bodyImg.naturalWidth) {
      const bw = bodyImg.naturalWidth, bh = bodyImg.naturalHeight;
      const maxBodyH = Math.max(130, waistY - hudSafeTop);
      const maxBodyW = cw * 0.56;
      const bodyScale = Math.min(maxBodyH / bh, maxBodyW / bw);
      const bdw = Math.round(bw * bodyScale);
      const bdh = Math.round(bh * bodyScale);
      const stunned = (ad.titanStunTimer || 0) > 0;
      const breathAmp = Math.min(6, maxBodyH * 0.022);
      const breathY = stunned
        ? (Math.min(18, maxBodyH * 0.06) + Math.sin(now * 0.006) * 2.5)
        : Math.sin(now * 0.0022) * breathAmp;
      const bx = Math.round(cw * 0.5 - bdw * 0.5);
      const by = Math.round(Math.max(hudSafeTop - 4, waistY - bdh + breathY));

      ctx.save();
      ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
      if (ad.titanHitFlash > 0) {
        ctx.filter = 'brightness(2.15) contrast(1.15)';
      } else if (ad.titanExposed) {
        const pulseB = 1.15 + Math.sin(now * 0.014) * 0.18;
        ctx.filter = `brightness(${pulseB.toFixed(2)}) saturate(1.35)`;
      }
      ctx.drawImage(bodyImg, bx, by, bdw, bdh);
      ctx.restore();
    }

    // LAYER 1 (FRONT): Foreground Ruined Stone Cliff Platform (ZERO screen shake)
    if (fgImg && fgImg.complete && fgImg.naturalWidth) {
      ctx.save();
      ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(fgImg, Math.round(dx), Math.round(dy), Math.round(dw), Math.round(dh));
      ctx.restore();
    }
    return;
  }

  const biome = getCurrentBiome();
  if (_biomeTransition) {
    const elapsed = performance.now() - _biomeTransition.startedAt;
    const p = Math.max(0, Math.min(1, elapsed / _biomeTransition.duration));
    if (p >= 1) {
      _biomeTransition = null;
      _drawSingleBiomeLayers(biome, shakeX, shakeY, 1.0);
    } else {
      const eased = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
      _drawSingleBiomeLayers(_biomeTransition.fromBiome, shakeX, shakeY, 1.0);
      _drawSingleBiomeLayers(_biomeTransition.toBiome, shakeX, shakeY, eased);
      _drawBiomeCrossfadeSweep(p, _biomeTransition.sweepColor);
    }
    return;
  }

  _drawSingleBiomeLayers(biome, shakeX, shakeY, 1.0);
}

function drawVfxItem(v) {
  const map = {
    smoke: IMGS.vfxSmoke4f,
    overdrive: IMGS.vfxOverdrive4f,
    thunder: IMGS.vfxThunder4f,
    kunai: IMGS.vfxKunai4f,
    meteor: IMGS.vfxMeteor4f,
    aegis: IMGS.vfxAegis4f,
    zackSlash: IMGS.vfxZackSlash4f,
    zackPillar: IMGS.vfxZackPillar4f,
    zackRing: IMGS.vfxZackRing4f,
    zackNova: IMGS.vfxZackNova4f,
    kronosDomain: IMGS.vfxKronosDomain4f,
    kronosSlash: IMGS.vfxKronosSlash4f,
    kronosChains: IMGS.vfxKronosChains4f,
    kronosHourglass: IMGS.vfxKronosHourglass4f,
    kronosRewind: IMGS.vfxKronosRewind4f,
    kronosExec: IMGS.vfxKronosExec4f,
    kaelCleave: IMGS.vfxKaelCleave4f,
    kaelSpikes: IMGS.vfxKaelSpikes4f,
    kaelRibcage: IMGS.vfxKaelRibcage4f,
    kaelBreath: IMGS.vfxKaelBreath4f,
    kaelCarapace: IMGS.vfxKaelCarapace4f,
    tamamoArrow: IMGS.vfxTamamoArrow4f,
    tamamoRain: IMGS.vfxTamamoRain4f,
    tamamoTorii: IMGS.vfxTamamoTorii4f,
    tamamoFoxfire: IMGS.vfxTamamoFoxfire4f,
    yomiSlash: IMGS.vfxYomiSlash4f,
    yomiVortex: IMGS.vfxYomiVortex4f,
    yomiDragon: IMGS.vfxYomiDragon4f,
    yomiShroud: IMGS.vfxYomiShroud4f,
    utsuroSlash: IMGS.vfxUtsuroSlash4f,
    utsuroThunder: IMGS.vfxUtsuroThunder4f,
    utsuroRift: IMGS.vfxUtsuroRift4f,
    utsuroAura: IMGS.vfxUtsuroAura4f,
    solarPillar: IMGS.vfxSolarPillar4f,
    seraphSlash: IMGS.vfxSeraphSlash4f,
    seraphPillar: IMGS.vfxSeraphPillar4f,
    seraphAura: IMGS.vfxSeraphAura4f,
    seraphBeam: IMGS.vfxSeraphBeam4f,
    astralisSlash: IMGS.vfxAstralisSlash4f,
    astralisPillar: IMGS.vfxAstralisPillar4f,
    astralisAura: IMGS.vfxAstralisAura4f,
    astralisBeam: IMGS.vfxAstralisBeam4f,
    ignisSlash: IMGS.vfxIgnisSlash4f,
    ignisPillar: IMGS.vfxIgnisPillar4f,
    ignisAura: IMGS.vfxIgnisAura4f,
    ignisNova: IMGS.vfxIgnisNova4f,
    omegaSlash: IMGS.vfxOmegaSlash4f,
    omegaPillar: IMGS.vfxOmegaPillar4f,
    omegaAura: IMGS.vfxOmegaAura4f,
    omegaNova: IMGS.vfxOmegaNova4f,
    wujiSlash: IMGS.vfxWujiSlash4f,
    wujiPillar: IMGS.vfxWujiPillar4f,
    wujiAura: IMGS.vfxWujiAura4f,
    wujiNova: IMGS.vfxWujiNova4f,
    raijinSlash: IMGS.vfxRaijinSlash4f,
    raijinPillar: IMGS.vfxRaijinPillar4f,
    raijinAura: IMGS.vfxRaijinAura4f,
    raijinNova: IMGS.vfxRaijinNova4f,
    lyraSlash: IMGS.vfxLyraSlash4f,
    lyraPillar: IMGS.vfxLyraPillar4f,
    lyraAura: IMGS.vfxLyraAura4f,
    lyraNova: IMGS.vfxLyraNova4f,
    scarletSlash: IMGS.vfxScarletSlash4f,
    scarletPillar: IMGS.vfxScarletPillar4f,
    scarletAura: IMGS.vfxScarletAura4f,
    scarletNova: IMGS.vfxScarletNova4f,
    shuraSlash: IMGS.vfxShuraSlash4f,
    shuraPillar: IMGS.vfxShuraPillar4f,
    shuraAura: IMGS.vfxShuraAura4f,
    shuraNova: IMGS.vfxShuraNova4f,
    vesperSlash: IMGS.vfxVesperSlash4f,
    vesperPillar: IMGS.vfxVesperPillar4f,
    vesperAura: IMGS.vfxVesperAura4f,
    vesperNova: IMGS.vfxVesperNova4f,
    krossSlash: IMGS.vfxKrossSlash4f,
    krossPillar: IMGS.vfxKrossPillar4f,
    krossAura: IMGS.vfxKrossAura4f,
    krossNova: IMGS.vfxKrossNova4f,
    arseneSlash: IMGS.vfxArseneSlash4f,
    arsenePillar: IMGS.vfxArsenePillar4f,
    arseneAura: IMGS.vfxArseneAura4f,
    arseneNova: IMGS.vfxArseneNova4f,
    fenrisSlash: IMGS.vfxFenrisSlash4f,
    fenrisPillar: IMGS.vfxFenrisPillar4f,
    fenrisAura: IMGS.vfxFenrisAura4f,
    fenrisNova: IMGS.vfxFenrisNova4f,
    noelSlash: IMGS.vfxNoelSlash4f,
    noelPillar: IMGS.vfxNoelPillar4f,
    noelAura: IMGS.vfxNoelAura4f,
    noelNova: IMGS.vfxNoelNova4f,
    claireSlash: IMGS.vfxClaireSlash4f,
    clairePillar: IMGS.vfxClairePillar4f,
    claireAura: IMGS.vfxClaireAura4f,
    claireNova: IMGS.vfxClaireNova4f,
    belleSlash: IMGS.vfxBelleSlash4f,
    bellePillar: IMGS.vfxBellePillar4f,
    belleAura: IMGS.vfxBelleAura4f,
    belleNova: IMGS.vfxBelleNova4f,
    voidCollapse: IMGS.vfxVoidCollapse4f,
    genesisBeam: IMGS.vfxGenesisBeam4f,
    resonanceSlash: IMGS.vfxResonanceSlash4f,
    aegisDawn: IMGS.vfxAegisDawn4f,
    starfall: IMGS.vfxStarfall4f,
    hitSpark: IMGS.vfxHitSpark4f
  };
  const img = map[v.kind];
  if (!img || !img.complete || !img.naturalWidth) return;

  const frames = 4;
  const fw = img.naturalWidth / frames;
  const fh = img.naturalHeight;
  const prog = Math.max(0, Math.min(0.999, 1 - (v.life / v.maxLife)));
  const elapsed = Math.max(0, v.maxLife - v.life);
  const isLoopVfx = v.orbitR > 0 || v.boomerang;
  const loopFps = typeof VFX_ANIM_FPS === 'number' ? VFX_ANIM_FPS : 8;
  const frameIdx = v.fixedFrame !== null
    ? v.fixedFrame
    : (isLoopVfx ? (Math.floor(elapsed * loopFps) % frames) : Math.floor(prog * frames));
  const alpha = prog > 0.78 ? Math.max(0, (1 - prog) / 0.22) : 1;

  // Elastic pop-in scale for floor eruptions (torii, spikes, ribcage, breath, chains)
  let popScale = (v.kind === 'smoke' || v.kind === 'overdrive')
    ? (0.82 + prog * 0.28)
    : 1;
  if (v.popIn && prog < 0.18) {
    const t = prog / 0.18;
    popScale *= (0.72 + Math.sin(t * Math.PI * 0.65) * 0.34);
  }

  // Sky-Drop trajectory offset (meteor plunges diagonally, arrow rain & thunder drop from sky!)
  let dropOffX = 0, dropOffY = 0;
  if (v.fallDur > 0 && elapsed < v.fallDur) {
    const ft = Math.max(0, Math.min(1, elapsed / v.fallDur));
    const easeIn = 1 - (ft * ft); // Accelerates smoothly into impact!
    dropOffX = v.fallFromX * easeIn;
    dropOffY = v.fallFromY * easeIn;
  }

  // Exact per-kind ground sink compensates for PNG transparent bottom margins & plants radial blasts squarely ON the floor!
  let groundSinkFrac = 0;
  if (v.kind === 'meteor') {
    groundSinkFrac = 0.24;
  } else if (v.isPillar) {
    groundSinkFrac = 0.12;
  }

  const sq = v.squishY || 1;
  let fitScale = 1;
  let rx = v.x + dropOffX;
  let ry = v.y + dropOffY;

  // Smart Viewport & HUD Safe Auto-Fit (prevents tall pillars & wide rings from clipping off-screen or behind HUD!)
  const rawDw = fw * v.scale * popScale;
  const rawDh = fh * v.scale * popScale * sq;
  if (v.anchor === 'bottom' && dropOffY === 0) {
    const safeTop = 74;
    const topReach = rawDh * (1 - groundSinkFrac);
    const availTop = Math.max(96, ry - safeTop);
    if (topReach > availTop) {
      fitScale = Math.max(0.62, availTop / topReach);
    }
  } else if (v.isFloorRing) {
    const maxAllowW = cw * 0.72;
    if (rawDw > maxAllowW) fitScale = Math.max(0.66, maxAllowW / rawDw);
    const halfW = (rawDw * fitScale) * 0.44;
    rx = Math.max(halfW + 8, Math.min(cw - halfW - 8, rx));
  }

  const dw = fw * v.scale * popScale * fitScale;
  const dhRaw = fh * v.scale * popScale * fitScale;
  const dh = dhRaw * sq;

  // Pure Pixel-Art Ghost Afterimages for moving projectiles (Tamamo Arrow, Zack Kunai, Kronos Slash)
  if (v.trailCount > 0 && (Math.abs(v.vx) > 25 || Math.abs(v.vy) > 25)) {
    for (let g = v.trailCount; g >= 1; g--) {
      const gAlpha = alpha * (0.34 / g);
      const gx = rx - v.vx * (0.022 * g);
      const gy = ry - v.vy * (0.022 * g);
      const gScale = Math.max(0.74, 1 - g * 0.08);
      ctx.save();
      ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
      ctx.globalAlpha = Math.max(0, Math.min(1, gAlpha));
      if (v.additive) ctx.globalCompositeOperation = 'lighter';
  if (v.filter) ctx.filter = v.filter;
      ctx.translate(Math.round(gx), Math.round(gy));
      if (v.rot) ctx.rotate(v.rot);
      if (v.flipX || v.flipY) ctx.scale(v.flipX ? -1 : 1, v.flipY ? -1 : 1);
      const gdw = dw * gScale, gdh = dh * gScale;
      ctx.drawImage(img, frameIdx * fw, 0, fw, fh, Math.round(-gdw / 2), Math.round(-gdh / 2), Math.round(gdw), Math.round(gdh));
      ctx.restore();
    }
  }

  ctx.save();
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  if (v.additive) ctx.globalCompositeOperation = 'lighter';
  if (v.filter) ctx.filter = v.filter;
  ctx.translate(Math.round(rx), Math.round(ry));
  if (v.isFloorRing && sq < 0.99) {
    // Rotate INSIDE the flattened 2.5D floor plane so spinning cleaves/rings lie completely flat on tiles!
    ctx.scale(v.flipX ? -1 : 1, sq);
    if (v.rot) ctx.rotate(v.rot);
    const drawY = v.anchor === 'bottom' ? (-dhRaw * (1 - groundSinkFrac)) : (-dhRaw / 2);
    ctx.drawImage(img, frameIdx * fw, 0, fw, fh, Math.round(-dw / 2), Math.round(drawY), Math.round(dw), Math.round(dhRaw));
  } else {
    if (v.rot) ctx.rotate(v.rot);
    if (v.flipX || v.flipY) ctx.scale(v.flipX ? -1 : 1, v.flipY ? -1 : 1);
    const drawY = v.anchor === 'bottom' ? (-dh * (1 - groundSinkFrac)) : (-dh / 2);
    ctx.drawImage(img, frameIdx * fw, 0, fw, fh, Math.round(-dw / 2), Math.round(drawY), Math.round(dw), Math.round(dh));
  }
  ctx.restore();
}

function drawPixelContactShadow(x, y, baseW, baseH, lift = 0, baseAlpha = 0.92) {
  const shImg = IMGS.pixelShadow;
  if (!shImg || !shImg.complete || !shImg.naturalWidth) return;
  // Shadow shrinks & softens smoothly as entity hops/hovers above ground!
  const factor = Math.max(0.55, 1 - lift * 0.018);
  const alpha = Math.max(0.45, baseAlpha - lift * 0.015);
  const sw = Math.round(baseW * factor);
  const sh = Math.round(baseH * factor);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.drawImage(shImg, Math.round(x - sw / 2), Math.round(y - sh / 2), sw, sh);
  ctx.restore();
}

const HERO_FLOOR_CIRCLE_CFG = {
  zack:       { imgKey: 'vfxZackRing4f',      frame: 2, size: 126, rotSpeed:  0.0011, alpha: 0.80 },
  kronos:     { imgKey: 'vfxKronosRewind4f',  frame: 2, size: 124, rotSpeed: -0.0012, alpha: 0.82 },
  kael:       { imgKey: 'vfxKaelCarapace4f',  frame: 2, size: 128, rotSpeed:  0.0013, alpha: 0.84 },
  tamamo:     { imgKey: 'vfxTamamoFoxfire4f', frame: 2, size: 126, rotSpeed:  0.0014, alpha: 0.82 },
  yomi:       { imgKey: 'vfxYomiShroud4f',    frame: 2, size: 126, rotSpeed: -0.0011, alpha: 0.84 },
  utsuro:     { imgKey: 'vfxUtsuroAura4f',    frame: 2, size: 128, rotSpeed:  0.0012, alpha: 0.84 },
  seraphina:  { imgKey: 'vfxSeraphAura4f',    frame: 2, size: 130, rotSpeed:  0.0011, alpha: 0.82 },
  astralis:   { imgKey: 'vfxAstralisAura4f',  frame: 2, size: 126, rotSpeed: -0.0012, alpha: 0.84 },
  omega_zero: { imgKey: 'vfxOmegaAura4f',     frame: 2, size: 132, rotSpeed:  0.0012, alpha: 0.86 },
  ignis:      { imgKey: 'vfxIgnisAura4f',     frame: 2, size: 126, rotSpeed:  0.0014, alpha: 0.84 },
  wuji:       { imgKey: 'vfxWujiAura4f',      frame: 2, size: 132, rotSpeed: -0.0012, alpha: 0.86 },
  raijin:     { imgKey: 'vfxRaijinAura4f',    frame: 2, size: 132, rotSpeed:  0.0014, alpha: 0.86 },
  lyra:       { imgKey: 'vfxLyraAura4f',      frame: 2, size: 128, rotSpeed: -0.0012, alpha: 0.84 },
  scarlet:    { imgKey: 'vfxScarletAura4f',   frame: 2, size: 130, rotSpeed:  0.0012, alpha: 0.86 },
  shura:      { imgKey: 'vfxShuraAura4f',     frame: 2, size: 128, rotSpeed: -0.0013, alpha: 0.86 },
  vesper:     { imgKey: 'vfxVesperAura4f',    frame: 2, size: 128, rotSpeed: -0.0012, alpha: 0.86 },
  kross:      { imgKey: 'vfxKrossAura4f',     frame: 2, size: 126, rotSpeed:  0.0013, alpha: 0.85 },
  arsene:     { imgKey: 'vfxArseneAura4f',    frame: 2, size: 128, rotSpeed:  0.0012, alpha: 0.86 },
  fenris:     { imgKey: 'vfxFenrisAura4f',    frame: 2, size: 128, rotSpeed: -0.0012, alpha: 0.85 },
  noel:       { imgKey: 'vfxNoelAura4f',      frame: 2, size: 128, rotSpeed:  0.0012, alpha: 0.85 },
  claire:     { imgKey: 'vfxClaireAura4f',    frame: 2, size: 128, rotSpeed: -0.0012, alpha: 0.86 },
  belle:      { imgKey: 'vfxBelleAura4f',     frame: 2, size: 128, rotSpeed:  0.0012, alpha: 0.86 }
};

const _heroFootAnchorCache = new Map();

// Measure exact boot horizontal midpoint & bottom baseline (matching modalShell.js altar alignment)
// so every hero stands dead-center on their signature floor circle across idle, run, burst, and facing flips.
function _getHeroSpriteFootAnchor(sheet, frames, stKey) {
  if (!sheet || !sheet.complete || !sheet.naturalWidth || !sheet.naturalHeight) {
    return { footCxRatio: 0.5, footBottomRatio: null };
  }
  const fCount = Math.max(1, frames || 4);
  const mode = stKey === 'idle' ? 'idle' : 'motion';
  const key = `${sheet.currentSrc || sheet.src}|${fCount}|${mode}`;
  if (_heroFootAnchorCache.has(key)) return _heroFootAnchorCache.get(key);

  const sw = sheet.naturalWidth;
  const sh = sheet.naturalHeight;
  const fw = Math.max(1, Math.floor(sw / fCount));
  let cxSum = 0, cxCnt = 0;
  let botSum = 0, botCnt = 0;

  try {
    const probe = document.createElement('canvas');
    probe.width = fw;
    probe.height = sh;
    const pctx = probe.getContext('2d', { willReadFrequently: true });
    for (let fi = 0; fi < fCount; fi++) {
      pctx.clearRect(0, 0, fw, sh);
      pctx.drawImage(sheet, fi * fw, 0, fw, sh, 0, 0, fw, sh);
      const pd = pctx.getImageData(0, 0, fw, sh).data;
      let maxY = 0;
      for (let y = sh - 1; y >= 0; y--) {
        let hit = false;
        for (let x = 0; x < fw; x++) {
          if (pd[(y * fw + x) * 4 + 3] > 30) { hit = true; break; }
        }
        if (hit) { maxY = y; break; }
      }
      if (maxY <= 0) continue;
      botSum += (maxY + 1) / sh;
      botCnt++;

      let bandTop = Math.max(0, maxY - 10);
      if (mode !== 'idle') {
        let minY = maxY;
        for (let y = 0; y <= maxY; y++) {
          let hit = false;
          for (let x = 0; x < fw; x++) {
            if (pd[(y * fw + x) * 4 + 3] > 30) { hit = true; break; }
          }
          if (hit) { minY = y; break; }
        }
        bandTop = Math.max(0, maxY - Math.round((maxY - minY) * 0.30));
      }

      let sx = 0, cnt = 0;
      for (let y = bandTop; y <= maxY; y++) {
        for (let x = 0; x < fw; x++) {
          if (pd[(y * fw + x) * 4 + 3] > 48) { sx += x; cnt++; }
        }
      }
      if (cnt > 0) {
        cxSum += (sx / cnt) / fw;
        cxCnt++;
      }
    }
  } catch (_) {}

  const entry = {
    footCxRatio: cxCnt > 0 ? (cxSum / cxCnt) : 0.5,
    footBottomRatio: botCnt > 0 ? (botSum / botCnt) : null
  };
  _heroFootAnchorCache.set(key, entry);
  return entry;
}

function drawHeroSignatureCircle(targetCtx, heroId, x, y, nowMs, opts = {}) {
  const heroObj = typeof HERO_ROSTER !== 'undefined' ? HERO_ROSTER.find(h => h && h.id === heroId) : null;
  const cfg = (heroObj && heroObj.floorCircle) || HERO_FLOOR_CIRCLE_CFG[heroId] || HERO_FLOOR_CIRCLE_CFG.zack;
  const img = cfg && IMGS[cfg.imgKey];
  if (!img || !img.complete || !img.naturalWidth) return;
  const fw = img.naturalWidth / 4;
  const fh = img.naturalHeight;
  const shieldActive = Boolean(opts.shieldActive);
  const scaleMult = (opts.scaleMult || 1) * (shieldActive ? 1.16 : 1);
  const pulse = 1 + Math.sin(nowMs * (shieldActive ? 0.0085 : 0.0032)) * (shieldActive ? 0.04 : 0.024);
  const drawSize = cfg.size * scaleMult * pulse;
  const squishY = opts.squishY || 0.46;
  const rot = nowMs * cfg.rotSpeed * (shieldActive ? 2.4 : 1);
  const alpha = Math.min(1, (shieldActive ? 0.96 : cfg.alpha) * (opts.alphaMult || 1));

  targetCtx.save();
  targetCtx.imageSmoothingEnabled = true;
  targetCtx.imageSmoothingQuality = 'high';
  targetCtx.translate(x, y);
  targetCtx.scale(1, squishY);
  if (shieldActive) {
    // Counter-rotating inner empowerment ring when shield/ward is active
    targetCtx.save();
    targetCtx.rotate(-rot * 1.35);
    targetCtx.globalAlpha = alpha * 0.42;
    const inner = drawSize * 0.84;
    targetCtx.drawImage(img, 1 * fw, 0, fw, fh, -inner / 2, -inner / 2, inner, inner);
    targetCtx.restore();
  }
  targetCtx.rotate(rot);
  targetCtx.globalAlpha = alpha;
  targetCtx.drawImage(img, cfg.frame * fw, 0, fw, fh, -drawSize / 2, -drawSize / 2, drawSize, drawSize);
  targetCtx.restore();
}

function drawSkyDropStreak(x, actorY, height, width, color) {
  if (height <= 8) return;
  const streakLen = Math.min(240, 72 + height * 0.42);
  const topY = actorY - streakLen;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  // Outer glow pass (no shadowBlur — potato-safe)
  const gOuter = ctx.createLinearGradient(x, topY, x, actorY);
  gOuter.addColorStop(0, 'rgba(255,255,255,0)');
  gOuter.addColorStop(0.55, color || 'rgba(93, 242, 255, 0.55)');
  gOuter.addColorStop(1, color || 'rgba(93, 242, 255, 0.85)');
  ctx.globalAlpha = 0.42;
  ctx.fillStyle = gOuter;
  ctx.beginPath();
  ctx.moveTo(x - width * 0.16, topY);
  ctx.lineTo(x + width * 0.16, topY);
  ctx.lineTo(x + width * 0.5, actorY);
  ctx.lineTo(x - width * 0.5, actorY);
  ctx.closePath();
  ctx.fill();
  // Core white plunge beam
  const gCore = ctx.createLinearGradient(x, topY + streakLen * 0.25, x, actorY);
  gCore.addColorStop(0, 'rgba(255,255,255,0)');
  gCore.addColorStop(1, 'rgba(255,255,255,0.92)');
  ctx.globalAlpha = 0.65;
  ctx.fillStyle = gCore;
  ctx.beginPath();
  ctx.moveTo(x - width * 0.06, topY + streakLen * 0.25);
  ctx.lineTo(x + width * 0.06, topY + streakLen * 0.25);
  ctx.lineTo(x + width * 0.20, actorY);
  ctx.lineTo(x - width * 0.20, actorY);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawZack() {
  const activeH = getActiveHero();
  const nowMs = performance.now();
  const isDropping = zack.dropTimer > 0;
  const dropProg = isDropping ? Math.max(0, Math.min(1, 1 - zack.dropTimer / Math.max(0.01, zack.dropDur || 0.28))) : 1;

  // Permanent 2.5D signature magic circle underneath EVERY hero (scales in as landing target during sky-drop)
  drawHeroSignatureCircle(ctx, activeH.id, zack.x, zack.y + 2, nowMs, {
    shieldActive: zack.shieldHp > 0,
    scaleMult: isDropping ? (0.58 + 0.42 * dropProg) : 1,
    alphaMult: isDropping ? (0.48 + 0.52 * dropProg) : 1
  });
  if (isDropping) {
    drawPixelContactShadow(zack.x, zack.y + 2, 64 * (0.34 + 0.66 * dropProg), 18 * (0.34 + 0.66 * dropProg), 0, 0.28 + 0.62 * dropProg);
    drawSkyDropStreak(zack.x, zack.y - (zack.dropHeight || 0) - 24, zack.dropHeight || 0, 34, activeH.auraColor || 'rgba(93, 242, 255, 0.85)');
  }

  // Choose Active Hero Spritesheet (lazy-loaded via IMGS Proxy) + calibrated foot baseline from hero.scaleCfg!
  const hSpr = activeH.sprites;
  const sIdle = hSpr ? IMGS[hSpr.idle] : IMGS.zackIdle;
  const sRun  = hSpr ? IMGS[hSpr.run] : IMGS.zackRun;
  const sBurst = hSpr ? IMGS[hSpr.burst] : IMGS.zackBurst;
  const hFC = activeH.frameCounts || { idle: 4, run: 6, burst: 4 };
  const scCfg = activeH.scaleCfg || DEFAULT_HERO_SCALE;
  const stKey = (zack.state === 'run' || zack.state === 'burst') ? zack.state : 'idle';
  let sheet = stKey === 'run' ? sRun : (stKey === 'burst' ? sBurst : sIdle);
  let frames = hFC[stKey] || 4;
  let drawScale = scCfg[stKey] || 0.66;
  let footPad = (scCfg.footPad && scCfg.footPad[stKey]) || 6;

  if (sheet && sheet.complete && sheet.naturalWidth) {
    const fw = sheet.naturalWidth / frames;
    const fh = sheet.naturalHeight;
    const pingPong4 = [0, 1, 2, 3, 2, 1];
    const f = (stKey === 'idle' && frames === 4) ? pingPong4[zack.frame % 6] : (zack.frame % frames);
    const dw = fw * drawScale;
    const dh = fh * drawScale;
    const footOffset = footPad * drawScale;
    const anchor = _getHeroSpriteFootAnchor(sheet, frames, stKey);
    const drawOffsetX = -dw * anchor.footCxRatio;
    const drawOffsetY = anchor.footBottomRatio !== null ? (-dh * anchor.footBottomRatio) : (-dh + footOffset);
    let sx = stKey === 'idle' ? (1 - Math.sin(nowMs * 0.0042) * 0.006) : 1;
    let sy = stKey === 'idle' ? (1 + Math.sin(nowMs * 0.0042) * 0.013) : 1;
    if (isDropping) {
      sx = 0.86;
      sy = 1.18;
    } else if (zack.landSquash > 0) {
      const sp = Math.min(1, zack.landSquash / 0.24);
      sx = 1 + sp * 0.24;
      sy = 1 - sp * 0.22;
    }
    const strideY = (!isDropping && stKey === 'run') ? (-Math.abs(Math.sin(nowMs * 0.014)) * 2.2) : 0;
    const dropLift = isDropping ? (zack.dropHeight || 0) : 0;

    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.translate(zack.x, zack.y + 2 + strideY - dropLift);
    ctx.scale(zack.dir * sx, sy);
    if (zack.hitFlash > 0) ctx.filter = 'brightness(2.2) saturate(0.4)';
    else if (activeH.tintFilter) ctx.filter = activeH.tintFilter;
    ctx.drawImage(sheet, f * fw, 0, fw, fh, drawOffsetX, drawOffsetY, dw, dh);
    ctx.restore();
  }
}

function drawDyingEnemy(d) {
  if (!d.img || !d.img.complete || !d.img.naturalWidth) return;
  const prog = Math.max(0, Math.min(1, 1 - d.life / d.maxLife));
  const fw = d.is4f ? Math.floor(d.img.naturalWidth / 4) : d.img.naturalWidth;
  const fh = d.img.naturalHeight;
  const dw = Math.round(fw * d.scale);
  const dh = Math.round(fh * d.scale);
  const alpha = Math.max(0, 1 - Math.pow(prog, 1.4));
  const rot = (d.vx >= 0 ? 1 : -1) * prog * (d.isBoss ? 0.85 : 1.35);

  drawPixelContactShadow(d.x, d.y + 1, d.isBoss ? 140 : 48, d.isBoss ? 40 : 15, 0, 0.72 * alpha);
  ctx.save();
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  ctx.globalAlpha = alpha;
  ctx.translate(Math.round(d.x), Math.round(d.y + 2 - (d.isPhantom ? 10 : 0)));
  ctx.rotate(rot);
  const shrink = 1 - prog * 0.22;
  ctx.scale(d.dir * shrink, shrink);
  if (prog < 0.25) ctx.filter = 'brightness(3.0) contrast(1.2)';
  else ctx.filter = 'brightness(0.75) saturate(0.45)';
  if (d.is4f) {
    ctx.drawImage(d.img, d.frame * fw, 0, fw, fh, Math.round(-dw / 2), Math.round(-dh), dw, dh);
  } else {
    ctx.drawImage(d.img, Math.round(-dw / 2), Math.round(-dh), dw, dh);
  }
  ctx.restore();
}

function drawEnemy(e) {
  if (e.isTitanCore) {
    const ad = state.activeDungeon;
    const exposed = ad && ad.titanExposed;
    const now = performance.now();
    const pulse = 0.85 + Math.sin(now * 0.012) * 0.15;
    // Subtle 16-bit Pixel Core Lock-on Rune at the cliff ledge so Hero & Player see the Titan's weakspot
    const rImg = IMGS.vfxBossTelegraph4f;
    if (rImg && rImg.complete && rImg.naturalWidth) {
      const fw = Math.floor(rImg.naturalWidth / 4), fh = rImg.naturalHeight;
      const dw = Math.round((exposed ? 156 : 112) * pulse);
      const dh = Math.round((exposed ? 62 : 44) * pulse);
      ctx.save();
      ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
      ctx.globalAlpha = exposed ? 0.88 : 0.36;
      if (exposed) ctx.filter = 'hue-rotate(155deg) brightness(1.45)';
      ctx.drawImage(rImg, (exposed ? 2 : 0) * fw, 0, fw, fh, Math.round(e.x - dw / 2), Math.round(e.y - dh / 2), dw, dh);
      ctx.restore();
    }
    return;
  }
  if (e.isTitanHand) {
    const cfg = TITAN_RAID_CONFIG[e.titanModeId] || TITAN_RAID_CONFIG.boss_tower;
    const hImg = IMGS[e.handSide === 'L' ? cfg.handLKey : cfg.handRKey];
    if (!hImg || !hImg.complete || !hImg.naturalWidth) return;
    const dw = Math.round(hImg.naturalWidth * e.scale);
    const dh = Math.round(hImg.naturalHeight * e.scale);
    let lift = 26 + Math.sin(e.bobPhase) * 8;
    let sx = 1, sy = 1;
    if (e.slamAnim > 0) {
      const sp = Math.min(1, e.slamAnim / 0.48);
      lift = 0;
      sx = 1 + sp * 0.18;
      sy = 1 - sp * 0.16;
    } else if (e.telegraphing > 0) {
      lift = e.leapLift || 48;
      sx = 1.06; sy = 1.06;
    }
    drawPixelContactShadow(e.x, e.y + 6, 192, 48, lift * 0.40, 0.92);
    ctx.save();
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    ctx.translate(Math.round(e.x), Math.round(e.y + 8 - lift));
    ctx.scale(sx, sy);
    if (e.hitFlash > 0) ctx.filter = 'brightness(2.6) contrast(1.2)';
    else if (state.timeStopTimer > 0) ctx.filter = 'sepia(0.85) hue-rotate(-45deg) saturate(2.2) brightness(0.82)';
    else if (e.telegraphing > 0) ctx.filter = 'brightness(1.28) saturate(1.35)';
    ctx.drawImage(hImg, Math.round(-dw / 2), Math.round(-dh), dw, dh);
    ctx.restore();

    // Cyber Neo-Pixel Glow Mini HP Bar above the 2x Giant Titan Hand (hidden in Xmas Tower until Mini-Boss falls)
    const by = Math.max(76, Math.round(e.y - dh - lift - 10));
    const showHandHpBar = !e.isWorldBossHand && (typeof isXmasHandVulnerable !== 'function' || isXmasHandVulnerable(e));
    if (showHandHpBar) {
      const hpRatio = Math.max(0, Math.min(1, e.hp / Math.max(1, e.maxHp)));
      const bw = 126, bh = 16;
      const bx = Math.round(e.x - bw / 2);
      const mfImg = IMGS.hpBarMiniFrame;
      const flImg = IMGS.hpFillBoss;
      ctx.save();
      ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
      if (mfImg && mfImg.complete && mfImg.naturalWidth) {
        ctx.drawImage(mfImg, bx, by, bw, bh);
        const ix = bx + Math.round(bw * 0.07);
        const iy = by + Math.round(bh * 0.28);
        const iw = Math.round(bw * 0.86);
        const ih = Math.max(4, Math.round(bh * 0.44));
        const fillW = Math.round(iw * hpRatio);
        if (fillW > 0) {
          if (flImg && flImg.complete && flImg.naturalWidth) {
            ctx.drawImage(flImg, 0, 0, Math.max(1, Math.round(flImg.naturalWidth * hpRatio)), flImg.naturalHeight, ix, iy, fillW, ih);
          } else {
            ctx.fillStyle = cfg.glowColor;
            ctx.fillRect(ix, iy, fillW, ih);
          }
        }
      } else {
        ctx.fillStyle = '#140c1e';
        ctx.fillRect(bx - 2, by - 2, bw + 4, 10);
        ctx.fillStyle = cfg.glowColor;
        ctx.fillRect(bx, by, Math.round(bw * hpRatio), 6);
      }
      ctx.restore();
    }

    if (e.telegraphing > 0 && IMGS.icoWarnBang && IMGS.icoWarnBang.complete && IMGS.icoWarnBang.naturalWidth) {
      const pulse = 1 + Math.sin(performance.now() * 0.025) * 0.14;
      const sz = Math.round(38 * pulse);
      ctx.save();
      ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(IMGS.icoWarnBang, Math.round(e.x - sz / 2), by - sz - 4, sz, sz);
      ctx.restore();
    }
    return;
  }
  const bio = getCurrentBiome();
  const walkKey = e.walkKey || (e.isBoss ? bio.bossWalkKey : (e.type === 'phantom' ? bio.hoverWalkKey : bio.meleeWalkKey));
  const atkKey  = e.atkKey  || (e.isBoss ? bio.bossAtkKey  : (e.type === 'phantom' ? bio.hoverAtkKey  : bio.meleeAtkKey));
  const staticKey = e.staticKey || (e.isBoss ? bio.bossKey : (e.type === 'phantom' ? bio.hoverKey : bio.meleeKey));
  const walkImg = e.isTamamoRival ? IMGS.tamamoRun : (e.isYomiRival ? IMGS.yomiRun : (walkKey ? IMGS[walkKey] : null));
  const atkImg  = e.isTamamoRival ? IMGS.tamamoBurst : (e.isYomiRival ? IMGS.yomiBurst : (atkKey ? IMGS[atkKey] : null));
  const hasAnimWalk = !!(walkImg && walkImg.complete && walkImg.naturalWidth);
  const hasAnimAtk  = !!(atkImg  && atkImg.complete  && atkImg.naturalWidth);

  let img = e.isTamamoRival ? IMGS.tamamoIdle : (e.isYomiRival ? IMGS.yomiIdle : (staticKey && IMGS[staticKey] ? IMGS[staticKey] : (e.isBoss ? IMGS.bossOverlord : (e.type === 'phantom' ? IMGS.enemyPhantom : IMGS.enemyImp))));
  let is4f = false;
  let totalFrames = 4;
  let frameIdx = 0;

  if (hasAnimAtk && e.isBoss && e.dropTimer > 0) {
    // Airborne Boss sky-drop slam pose
    img = atkImg;
    is4f = true;
    totalFrames = 4;
    frameIdx = 1;
  } else if (hasAnimAtk && e.isBoss && e.telegraphing > 0) {
    // Boss Telegraph Wind-up: Frame 0 -> Frame 1
    img = atkImg;
    is4f = true;
    totalFrames = 4;
    const tmax = e.telegraphMax || 1.55;
    const p = Math.max(0, Math.min(1, 1 - e.telegraphing / tmax));
    frameIdx = p < 0.58 ? 0 : 1;
  } else if (hasAnimAtk && e.atkAnim > 0) {
    // Active Attack / Burst animation
    img = atkImg;
    is4f = true;
    totalFrames = 4;
    const maxA = e.atkAnimMax || 0.48;
    const prog = Math.max(0, Math.min(0.999, 1 - e.atkAnim / maxA));
    const startF = e.atkStartFrame || 0;
    const span = 4 - startF;
    frameIdx = Math.min(3, startF + Math.floor(prog * span));
  } else if (hasAnimWalk) {
    img = walkImg;
    is4f = true;
    totalFrames = 4;
    frameIdx = (e.animFrame || 0) % totalFrames;
  }

  if (!img || !img.complete || !img.naturalWidth) return;

  const fw = is4f ? Math.floor(img.naturalWidth / totalFrames) : img.naturalWidth;
  const fh = img.naturalHeight;
  const bioIdx = Math.max(0, state.chapter - 1) % 3;
  let sizeAdj = 1.0;
  if (e.isYomiRival && is4f) {
    sizeAdj = (e.atkAnim > 0) ? 1.00 : 1.06; // Rival Boss Yomi consistent height across run & burst
  } else if (e.isTamamoRival && is4f) {
    sizeAdj = (e.atkAnim > 0) ? 1.18 : 1.20; // Rival Boss Tamamo consistent height across run & burst
  } else if (e.isXmasMiniBoss || e.isXmasMob) {
    sizeAdj = 1.0; // Pre-calibrated Christmas Tower 4-frame sprites
  } else if (e.isBoss && is4f) {
    sizeAdj = (bioIdx === 2) ? 1.04 : 1.12; // Omega Cyber Boss calibrated to match Overlord & Frost Titan height
  } else if (!e.isBoss && e.type !== 'phantom' && bioIdx === 1 && is4f) {
    sizeAdj = 1.14; // Frost Stalker calibrated to match Imp & Cyber Striker presence
  }
  const dw = Math.round(fw * e.scale * sizeAdj);
  const dh = Math.round(fh * e.scale * sizeAdj);

  // Height above ground (lift >= 0): Phantom hovers cleanly; animated Walk Imp & Boss plant feet firmly!
  let lift = 0;
  let sx = 1, sy = 1;
  let bossChargingGlow = false;
  if (e.type === 'phantom') {
    lift = 14 + Math.sin(e.bobPhase) * 5;
  } else if (e.isBoss && e.dropTimer > 0) {
    lift = e.dropHeight || 0;
    sx = 0.88;
    sy = 1.16;
  } else if (e.isBoss) {
    if (e.slamAnim > 0) {
      const sp = Math.min(1, e.slamAnim / 0.48);
      lift = 0;
      sx = 1 + sp * 0.18;
      sy = 1 - sp * 0.16;
    } else if (e.telegraphing > 0) {
      const tmax = e.telegraphMax || 1.55;
      const p = Math.max(0, Math.min(1, 1 - e.telegraphing / tmax));
      bossChargingGlow = true;
      if (p < 0.55) {
        const cp = p / 0.55;
        lift = 0;
        sx = 1 + cp * 0.09;
        sy = 1 - cp * 0.09;
      } else {
        lift = e.leapLift || 0;
        sx = 0.94;
        sy = 1.08;
      }
    } else {
      lift = is4f ? 0 : Math.abs(Math.sin(e.bobPhase)) * 3.0;
    }
  } else if (!is4f) {
    // Static fallback mobs (CH2/CH3) keep lively hop until animated
    lift = Math.abs(Math.sin(e.bobPhase)) * 8.5;
    if ((e.prevLift || 0) > 2.2 && lift <= 2.2 && Math.random() < 0.45) {
      spawnDust(e.x, e.y + 1, (Math.random() - 0.5) * 16, 0.65);
    }
    e.prevLift = lift;
  }

  // 16-bit Pixel-Art Contact Shadow pinned directly under the actual boot soles (zero gap!)
  const footPad = (is4f && e.type !== 'phantom') ? Math.round(dh * 0.062) : 0;
  const shW = e.isBoss ? Math.round(136 * (e.slamAnim > 0 ? 1.10 : 1)) : (e.type === 'phantom' ? 58 : 54);
  const shH = e.isBoss ? Math.round(32 * (e.slamAnim > 0 ? 1.10 : 1)) : (e.type === 'phantom' ? 18 : 16);
  const shY = e.isBoss ? (e.y + 2) : (e.y + 1);
  if (e.isBoss && e.dropTimer > 0) {
    const dp = Math.max(0, Math.min(1, 1 - e.dropTimer / Math.max(0.01, e.dropDur || 0.42)));
    const rImg = IMGS.vfxBossTelegraph4f;
    if (rImg && rImg.complete && rImg.naturalWidth) {
      const rfw = Math.floor(rImg.naturalWidth / 4);
      const rfh = rImg.naturalHeight;
      const rw = Math.round(168 * (0.52 + 0.48 * dp));
      const rh = Math.round(74 * (0.52 + 0.48 * dp));
      ctx.save();
      ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
      ctx.globalAlpha = 0.45 + 0.48 * dp;
      ctx.drawImage(rImg, (dp < 0.6 ? 0 : 1) * rfw, 0, rfw, rfh, Math.round(e.x - rw / 2), Math.round(e.y + 4 - rh / 2), rw, rh);
      ctx.restore();
    }
    drawPixelContactShadow(e.x, shY, shW * (0.32 + 0.68 * dp), shH * (0.32 + 0.68 * dp), 0, 0.28 + 0.66 * dp);
    drawSkyDropStreak(e.x, e.y + 2 - lift - dh * 0.35, lift, 56, 'rgba(255, 76, 110, 0.85)');
  } else {
    drawPixelContactShadow(e.x, shY, shW, shH, lift, e.isBoss ? 0.94 : 0.88);
  }

  ctx.save();
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  ctx.translate(Math.round(e.x), Math.round(e.y + 2 + footPad - lift));
  ctx.scale(e.dir * sx, sy);
  if (e.hitFlash > 0) ctx.filter = 'brightness(2.8) contrast(1.2)';
  else if (state.timeStopTimer > 0) ctx.filter = 'sepia(0.85) hue-rotate(-45deg) saturate(2.2) brightness(0.82)';
  else if (bossChargingGlow) ctx.filter = 'brightness(1.32) saturate(1.38) contrast(1.08)';
  if (is4f) {
    ctx.drawImage(img, frameIdx * fw, 0, fw, fh, Math.round(-dw / 2), Math.round(-dh), dw, dh);
  } else {
    ctx.drawImage(img, Math.round(-dw / 2), Math.round(-dh), dw, dh);
  }
  ctx.restore();

  // Pulsing Pixel-Art [!] Warning Emblem above Boss head during Telegraph wind-up
  if (e.isBoss && e.telegraphing > 0 && IMGS.icoWarnBang && IMGS.icoWarnBang.complete && IMGS.icoWarnBang.naturalWidth) {
    const pulse = 1 + Math.sin(performance.now() * 0.025) * 0.14;
    const sz = Math.round(42 * pulse);
    const wx = Math.round(e.x - sz / 2);
    const wy = Math.round(e.y - dh - lift - sz - 6);
    ctx.save();
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(IMGS.icoWarnBang, wx, wy, sz, sz);
    ctx.restore();
  }

  // Pixel-Art Framed Enemy HP Bar (non-boss only; boss has dedicated top strip)
  if (!e.isBoss && e.hp < e.maxHp) {
    const fw = 46, fh = 13;
    const fx = Math.round(e.x - fw / 2), fy = Math.round(e.y - dh - lift - 14);
    const innerW = fw - 10, innerH = 5;
    const pct = Math.max(0, Math.min(1, e.hp / e.maxHp));
    if (IMGS.uiHpBarFrame && IMGS.uiHpBarFrame.complete && IMGS.uiHpBarFrame.naturalWidth) {
      ctx.save();
      ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(IMGS.uiHpBarFrame, fx, fy, fw, fh);
      ctx.fillStyle = '#ff3860';
      ctx.fillRect(fx + 5, fy + 4, Math.round(innerW * pct), innerH);
      ctx.restore();
    }
  }
}

const _renderActorPool = [];
const _renderActors = [];
function _cmpActorY(a, b) { return a.y - b.y; }
function render() {
  // Camera shake disabled across Layer 1, Layer 2, and combat actors for crisp rock-steady rendering
  drawArenaBg(0, 0);

  ctx.save();
  drawBossTelegraphs();

  // Click-to-Move target mark (flattened to 2.5D floor plane, zero vectors)
  if (zack.manualTarget && IMGS.vfxSmoke4f && IMGS.vfxSmoke4f.complete && IMGS.vfxSmoke4f.naturalWidth) {
    const mImg = IMGS.vfxSmoke4f;
    const mfw = mImg.naturalWidth / 4;
    const mfh = mImg.naturalHeight;
    const s = 0.24 + Math.sin(performance.now() * 0.015) * 0.03;
    const w = Math.round(mfw * s);
    const h = Math.round(mfh * s * 0.48);
    ctx.save();
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    ctx.globalAlpha = 0.72;
    ctx.globalCompositeOperation = 'lighter';
    ctx.drawImage(mImg, mfw, 0, mfw, mfh, Math.round(zack.manualTarget.x - w / 2), Math.round(zack.manualTarget.y - h / 2), w, h);
    ctx.restore();
  }

  // 16-bit Footstep Pixel Dust Puffs right on ground contact layer (skipped in Low FX)
  const dustImg = IMGS.pixelDust4f;
  if (!(state.gfx && state.gfx.lowFx) && dustImg && dustImg.complete && dustImg.naturalWidth) {
    const dfw = dustImg.naturalWidth / 4;
    const dfh = dustImg.naturalHeight;
    dustList.forEach(d => {
      const prog = Math.max(0, Math.min(0.999, 1 - d.life / d.maxLife));
      const fi = Math.floor(prog * 4);
      const dw = Math.round(dfw * d.scale);
      const dh = Math.round(dfh * d.scale);
      ctx.drawImage(dustImg, fi * dfw, 0, dfw, dfh, Math.round(d.x - dw / 2), Math.round(d.y - dh + 6), dw, dh);
    });
  }

  // Layer 1: Grounded 2.5D Floor Rings & Auras under all feet (zero-alloc)
  for (let i = 0; i < vfxList.length; i++) {
    if (vfxList[i].layer === 'floor') drawVfxItem(vfxList[i]);
  }
  drawRelicFloorVfx();

  // Layer 2: True 2.5D Y-Depth Sorting using pooled actor slots (zero per-frame closures/allocs)
  let actCount = 0;
  const pushActor = (y, kind, ref) => {
    let slot = _renderActorPool[actCount];
    if (!slot) {
      slot = { y: 0, kind: 0, ref: null };
      _renderActorPool[actCount] = slot;
    }
    slot.y = y; slot.kind = kind; slot.ref = ref;
    actCount++;
  };
  for (let i = 0; i < enemies.length; i++) pushActor(enemies[i].y, 0, enemies[i]);
  for (let i = 0; i < dyingEnemies.length; i++) pushActor(dyingEnemies[i].y - 1, 1, dyingEnemies[i]);
  pushActor(zack.y, 2, null);
  for (let i = 0; i < vfxList.length; i++) {
    const v = vfxList[i];
    if (v.layer === 'ysort') pushActor(v.groundY, 3, v);
  }
  _renderActors.length = actCount;
  for (let i = 0; i < actCount; i++) _renderActors[i] = _renderActorPool[i];
  _renderActors.sort(_cmpActorY);
  for (let i = 0; i < actCount; i++) {
    const a = _renderActors[i];
    if (a.kind === 0) drawEnemy(a.ref);
    else if (a.kind === 1) drawDyingEnemy(a.ref);
    else if (a.kind === 2) drawZack();
    else drawVfxItem(a.ref);
  }

  // Physical Bouncing Gold Coin & Diamond Pickups (100% pure 16-bit pixel-art sprites)
  if (lootDrops.length) {
    const coinImg = IMGS.dropCoin4f;
    const diaImg = IMGS.curDiamond;
    const hasCoin = !!(coinImg && coinImg.complete && coinImg.naturalWidth);
    const hasDia = !!(diaImg && diaImg.complete && diaImg.naturalWidth);
    const cfw = hasCoin ? Math.floor(coinImg.naturalWidth / 4) : 0;
    const cfh = hasCoin ? coinImg.naturalHeight : 0;
    const tick = Math.floor(performance.now() * 0.012);
    ctx.save();
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    lootDrops.forEach(d => {
      if (d.kind === 'diamond' && hasDia) {
        const sz = 22;
        ctx.drawImage(diaImg, Math.round(d.x - sz / 2), Math.round(d.y - d.z - sz), sz, sz);
      } else if (hasCoin) {
        const fi = (tick + d.frameOffset) % 4;
        const sz = 20;
        ctx.drawImage(coinImg, fi * cfw, 0, cfw, cfh, Math.round(d.x - sz / 2), Math.round(d.y - d.z - sz), sz, sz);
      }
    });
    ctx.restore();
  }

  // Layer 3: Overhead Reticle & Crit Hit-Spark VFX (zero-alloc)
  for (let i = 0; i < vfxList.length; i++) {
    if (vfxList[i].layer === 'top') drawVfxItem(vfxList[i]);
  }
  drawRelicTopVfx();

  // Crisp Pixel Damage Numbers (batched ctx state + font cache)
  if (popups.length > 0) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#090814';
    let lastFontSize = -1;
    for (let i = 0; i < popups.length; i++) {
      const p = popups[i];
      ctx.globalAlpha = Math.min(1, p.life / (p.maxLife * 0.45));
      if (p.size !== lastFontSize) {
        lastFontSize = p.size;
        ctx.font = `600 ${p.size}px 'Cinzel', Georgia, serif`;
      }
      const px = Math.round(p.x), py = Math.round(p.y);
      ctx.strokeText(p.text, px, py);
      ctx.fillStyle = p.color;
      ctx.fillText(p.text, px, py);
    }
    ctx.restore();
  }

  ctx.restore();
}
