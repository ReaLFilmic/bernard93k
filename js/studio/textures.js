// textures.js — 고해상도(512px) 절차적 PBR 텍스처 엔진 (알루미늄·ABS·월넛·2x2 카본·티타늄·크리스탈 + PCB·I/O·명판·접지 AO)

function makeCanvas(w = 512, h = 512) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

// 결정론적 해시 노이즈 (매 리빌드 시 텍스처가 깜박이지 않고 일관된 질감을 유지)
function hash2(x, y, seed = 1) {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function clampByte(v) {
  return v < 0 ? 0 : v > 255 ? 255 : v | 0;
}

function hexToRgb(hex, fallback = '#1f2430') {
  const clean = String(hex || fallback).replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean.padEnd(6, '0').slice(0, 6);
  const n = parseInt(full, 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

export function createMaterialParams(THREE, materialKey, primaryHex, maxAniso = 4) {
  const size = 512;
  const rgb = hexToRgb(primaryHex, '#1f2430');
  const mapCanvas = makeCanvas(size, size);
  const roughCanvas = makeCanvas(size, size);
  const bumpCanvas = makeCanvas(size, size);
  const mctx = mapCanvas.getContext('2d');
  const rctx = roughCanvas.getContext('2d');
  const bctx = bumpCanvas.getContext('2d');

  const mImg = mctx.createImageData(size, size);
  const rImg = rctx.createImageData(size, size);
  const bImg = bctx.createImageData(size, size);
  const md = mImg.data;
  const rd = rImg.data;
  const bd = bImg.data;

  let metalness = 0.08;
  let roughness = 1.0; // roughnessMap으로 제어 (Three.js 표준: roughness * roughnessMap.g)
  let bumpScale = 0.005;
  let clearcoat = 0.0;
  let clearcoatRoughness = 0.3;
  let envMapIntensity = 1.1;
  let transparent = false;
  let opacity = 1.0;
  let depthWrite = true;
  let repeatX = 1;
  let repeatY = 1;
  let sheen = 0;
  let sheenRoughness = 0.6;
  let tintColor = 0xffffff;

  if (materialKey === 'aluminum') {
    // 아노다이즈드 브러시드 알루미늄 — 선택한 컬러웨이 톤을 그대로 유지하며 ±3.5% 미세 결만 부여
    for (let y = 0; y < size; y++) {
      const rowNoise = (hash2(11, y, 7) - 0.5) * 0.7 + (hash2(37, y >> 1, 13) - 0.5) * 0.3;
      const macroBand = Math.sin(y * 0.045) * 0.14;
      for (let x = 0; x < size; x++) {
        const idx = (y * size + x) * 4;
        const streak = (hash2(x >> 5, y, 29) - 0.5) * 0.45;
        const fine = (hash2(x, y, 41) - 0.5) * 0.18;
        const v = rowNoise * 10 + streak * 6 + macroBand * 5 + fine * 4;

        md[idx] = clampByte(rgb.r + v);
        md[idx + 1] = clampByte(rgb.g + v);
        md[idx + 2] = clampByte(rgb.b + v * 1.05);
        md[idx + 3] = 255;

        // 거칠기: 0.24 ~ 0.34 범위의 매끈한 아노다이즈드 금속광
        const rv = clampByte(66 + rowNoise * 16 + streak * 10 + fine * 8);
        rd[idx] = rd[idx + 1] = rd[idx + 2] = rv;
        rd[idx + 3] = 255;

        const bv = clampByte(128 + rowNoise * 26 + streak * 18 + fine * 10);
        bd[idx] = bd[idx + 1] = bd[idx + 2] = bv;
        bd[idx + 3] = 255;
      }
    }
    metalness = 0.86;
    roughness = 1.0;
    bumpScale = 0.0032;
    clearcoat = 0.14;
    clearcoatRoughness = 0.32;
    envMapIntensity = 1.38;
  } else if (materialKey === 'titanium') {
    // Grade 5 비드블라스트·헤어라인 티타늄 (따뜻한 메탈릭 톤 + 초미세 결)
    const lum = (rgb.r * 0.299 + rgb.g * 0.587 + rgb.b * 0.114) / 255;
    const warmBlend = lum < 0.25 ? 0.38 : 0.22;
    const br = rgb.r * (1 - warmBlend) + 178 * warmBlend;
    const bg = rgb.g * (1 - warmBlend) + 174 * warmBlend;
    const bb = rgb.b * (1 - warmBlend) + 166 * warmBlend;

    for (let y = 0; y < size; y++) {
      const rowNoise = (hash2(3, y, 101) - 0.5) * 0.55;
      for (let x = 0; x < size; x++) {
        const idx = (y * size + x) * 4;
        const micro = (hash2(x, y, 109) - 0.5) * 0.65;
        const grain = (hash2(x >> 3, y, 127) - 0.5) * 0.45;
        const v = rowNoise * 6 + micro * 5 + grain * 5;

        md[idx] = clampByte(br + v);
        md[idx + 1] = clampByte(bg + v * 0.98);
        md[idx + 2] = clampByte(bb + v * 0.94);
        md[idx + 3] = 255;

        const rv = clampByte(78 + micro * 16 + rowNoise * 12);
        rd[idx] = rd[idx + 1] = rd[idx + 2] = rv;
        rd[idx + 3] = 255;

        const bv = clampByte(128 + micro * 24 + rowNoise * 16);
        bd[idx] = bd[idx + 1] = bd[idx + 2] = bv;
        bd[idx + 3] = 255;
      }
    }
    metalness = 0.92;
    roughness = 1.0;
    bumpScale = 0.0028;
    clearcoat = 0.1;
    clearcoatRoughness = 0.36;
    envMapIntensity = 1.48;
  } else if (materialKey === 'woodgrain') {
    // 오일 마감 아메리칸 월넛 (다중 옥타브 나뭇결 + 도관 미세 홈 + 컬러 틴트)
    const woodR = rgb.r * 0.25 + 98 * 0.75;
    const woodG = rgb.g * 0.25 + 58 * 0.75;
    const woodB = rgb.b * 0.25 + 34 * 0.75;

    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const idx = (y * size + x) * 4;
        const warp = Math.sin(x * 0.011 + y * 0.004) * 14 + Math.cos(x * 0.023 - y * 0.009) * 6;
        const rings = Math.sin((y + warp) * 0.115) * 0.5 + 0.5;
        const fineRing = Math.sin((y + warp * 1.15) * 0.58) * 0.5 + 0.5;
        const pore = hash2(x >> 2, y, 71) > 0.965 ? -0.35 : 0;
        const fiber = (hash2(x >> 3, y, 79) - 0.5) * 0.16;
        const shade = (rings * 0.62 + fineRing * 0.26 + fiber + pore) - 0.42;

        md[idx] = clampByte(woodR + shade * 56);
        md[idx + 1] = clampByte(woodG + shade * 38);
        md[idx + 2] = clampByte(woodB + shade * 24);
        md[idx + 3] = 255;

        // 도관은 무광, 연륜 능선은 새틴 광택
        const rv = clampByte(150 - rings * 34 - pore * 55 + fiber * 20);
        rd[idx] = rd[idx + 1] = rd[idx + 2] = rv;
        rd[idx + 3] = 255;

        const bv = clampByte(128 + rings * 28 + fineRing * 16 + pore * 65);
        bd[idx] = bd[idx + 1] = bd[idx + 2] = bv;
        bd[idx + 3] = 255;
      }
    }
    metalness = 0.04;
    roughness = 1.0;
    bumpScale = 0.009;
    clearcoat = 0.34;
    clearcoatRoughness = 0.38;
    envMapIntensity = 0.95;
  } else if (materialKey === 'carbon') {
    // 2x2 능직(Twill) 카본 파이버 + 클리어코트 에폭시 레진
    const cell = 12;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const idx = (y * size + x) * 4;
        const gx = Math.floor(x / cell);
        const gy = Math.floor(y / cell);
        const lx = (x % cell) / cell; // 0..1
        const ly = (y % cell) / cell;
        const isHoriz = ((gx + gy) & 3) < 2;

        const u = isHoriz ? lx : ly;
        const v = isHoriz ? ly : lx;
        // 각 토우(bundle)의 곡률 음영과 섬유 스트랜드 결
        const arch = Math.sin(v * Math.PI);
        const endFade = Math.sin(u * Math.PI * 0.94 + 0.09);
        const strand = Math.sin(v * cell * 3.14159) * 0.14;
        const sheenTerm = (isHoriz ? 0.65 : 0.38) * arch * endFade + strand;

        const baseR = rgb.r * 0.24 + 22;
        const baseG = rgb.g * 0.24 + 24;
        const baseB = rgb.b * 0.24 + 28;
        const hi = (sheenTerm - 0.3) * 82;

        md[idx] = clampByte(baseR + hi);
        md[idx + 1] = clampByte(baseG + hi);
        md[idx + 2] = clampByte(baseB + hi * 1.06);
        md[idx + 3] = 255;

        const rv = clampByte((isHoriz ? 68 : 98) - arch * 26);
        rd[idx] = rd[idx + 1] = rd[idx + 2] = rv;
        rd[idx + 3] = 255;

        const bv = clampByte(96 + arch * 68 + strand * 22);
        bd[idx] = bd[idx + 1] = bd[idx + 2] = bv;
        bd[idx + 3] = 255;
      }
    }
    metalness = 0.28;
    roughness = 1.0;
    bumpScale = 0.008;
    clearcoat = 0.92;
    clearcoatRoughness = 0.11;
    envMapIntensity = 1.35;
    repeatX = 2;
    repeatY = 2;
  } else if (materialKey === 'crystal') {
    // 스모크 폴리카보네이트 투명 쉘 (내부 PCB/히트파이프가 비치는 리미티드 에디션 감성)
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const idx = (y * size + x) * 4;
        const edge = Math.min(x, size - 1 - x, y, size - 1 - y) / 60;
        const frost = edge < 1 ? (1 - edge) * 0.15 : 0;
        const micro = (hash2(x, y, 211) - 0.5) * 0.06;

        md[idx] = clampByte(rgb.r * 0.6 + 115 + frost * 60 + micro * 25);
        md[idx + 1] = clampByte(rgb.g * 0.6 + 128 + frost * 60 + micro * 25);
        md[idx + 2] = clampByte(rgb.b * 0.6 + 148 + frost * 60 + micro * 25);
        md[idx + 3] = 255;

        const rv = clampByte(26 + frost * 52 + Math.abs(micro) * 18);
        rd[idx] = rd[idx + 1] = rd[idx + 2] = rv;
        rd[idx + 3] = 255;

        const bv = clampByte(128 + micro * 28);
        bd[idx] = bd[idx + 1] = bd[idx + 2] = bv;
        bd[idx + 3] = 255;
      }
    }
    metalness = 0.06;
    roughness = 1.0;
    bumpScale = 0.0018;
    clearcoat = 1.0;
    clearcoatRoughness = 0.04;
    envMapIntensity = 1.75;
    transparent = true;
    opacity = 0.36;
    depthWrite = false;
  } else {
    // abs_matte — 미세 비드블라스트 파우더코트/매트 폴리머 텍스처
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const idx = (y * size + x) * 4;
        const n1 = hash2(x, y, 5) - 0.5;
        const n2 = hash2(x >> 1, y >> 1, 17) - 0.5;
        const n3 = hash2(x >> 3, y >> 3, 23) - 0.5;
        const v = n1 * 9 + n2 * 6 + n3 * 5;

        md[idx] = clampByte(rgb.r + v);
        md[idx + 1] = clampByte(rgb.g + v);
        md[idx + 2] = clampByte(rgb.b + v);
        md[idx + 3] = 255;

        // 거칠기: 0.54 ~ 0.68 범위의 고급스러운 새틴 매트 ABS
        const rv = clampByte(152 + n1 * 24 + n2 * 18);
        rd[idx] = rd[idx + 1] = rd[idx + 2] = rv;
        rd[idx + 3] = 255;

        const bv = clampByte(128 + n1 * 40 + n2 * 22);
        bd[idx] = bd[idx + 1] = bd[idx + 2] = bv;
        bd[idx + 3] = 255;
      }
    }
    metalness = 0.05;
    roughness = 1.0;
    bumpScale = 0.0042;
    clearcoat = 0.08;
    clearcoatRoughness = 0.55;
    envMapIntensity = 0.92;
    sheen = 0.08;
    sheenRoughness = 0.72;
  }

  mctx.putImageData(mImg, 0, 0);
  rctx.putImageData(rImg, 0, 0);
  bctx.putImageData(bImg, 0, 0);

  const map = new THREE.CanvasTexture(mapCanvas);
  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  const bumpMap = new THREE.CanvasTexture(bumpCanvas);

  [map, roughnessMap, bumpMap].forEach((t) => {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeatX, repeatY);
    t.anisotropy = Math.min(8, maxAniso || 4);
    t.needsUpdate = true;
  });
  map.colorSpace = THREE.SRGBColorSpace;

  return {
    map,
    roughnessMap,
    bumpMap,
    bumpScale,
    metalness,
    roughness,
    clearcoat,
    clearcoatRoughness,
    envMapIntensity,
    transparent,
    opacity,
    depthWrite,
    sheen,
    sheenRoughness,
    color: new THREE.Color(tintColor),
  };
}

// ── 스튜디오 바닥/페데스탈 미세 슬레이트 질감 ──
export function createPedestalTextures(THREE, maxAniso = 4) {
  const size = 512;
  const mapC = makeCanvas(size, size);
  const rghC = makeCanvas(size, size);
  const mctx = mapC.getContext('2d');
  const rctx = rghC.getContext('2d');

  const mImg = mctx.createImageData(size, size);
  const rImg = rctx.createImageData(size, size);
  const md = mImg.data;
  const rd = rImg.data;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const dx = x - size * 0.5;
      const dy = y - size * 0.5;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const radial = Math.sin(dist * 0.38) * 1.6;
      const grit = (hash2(x, y, 307) - 0.5) * 6;
      const broad = (hash2(x >> 3, y >> 3, 311) - 0.5) * 5;
      const v = clampByte(24 + radial + grit + broad);

      md[idx] = v;
      md[idx + 1] = clampByte(v + 2);
      md[idx + 2] = clampByte(v + 6);
      md[idx + 3] = 255;

      const rv = clampByte(138 + grit * 4 + radial * 6 + broad * 4);
      rd[idx] = rd[idx + 1] = rd[idx + 2] = rv;
      rd[idx + 3] = 255;
    }
  }
  mctx.putImageData(mImg, 0, 0);
  rctx.putImageData(rImg, 0, 0);

  const map = new THREE.CanvasTexture(mapC);
  map.colorSpace = THREE.SRGBColorSpace;
  const roughnessMap = new THREE.CanvasTexture(rghC);
  [map, roughnessMap].forEach((t) => {
    t.anisotropy = Math.min(8, maxAniso || 4);
    t.needsUpdate = true;
  });
  return { map, roughnessMap };
}

// ── 부드러운 접지 AO / 컨택트 섀도우 ──
export function createContactShadowTexture(THREE) {
  const c = makeCanvas(256, 256);
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(128, 128, 10, 128, 128, 122);
  g.addColorStop(0.0, 'rgba(0,0,0,0.82)');
  g.addColorStop(0.35, 'rgba(0,0,0,0.52)');
  g.addColorStop(0.7, 'rgba(0,0,0,0.16)');
  g.addColorStop(1.0, 'rgba(0,0,0,0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c);
  t.needsUpdate = true;
  return t;
}

// ── LED 글로우 소프트 할로 스프라이트 ──
export function createGlowSpriteTexture(THREE) {
  const c = makeCanvas(128, 128);
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 60);
  g.addColorStop(0.0, 'rgba(255,255,255,0.95)');
  g.addColorStop(0.22, 'rgba(255,255,255,0.52)');
  g.addColorStop(0.55, 'rgba(255,255,255,0.12)');
  g.addColorStop(1.0, 'rgba(255,255,255,0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.needsUpdate = true;
  return t;
}

// ── 스피커 마이크로 타공 그릴 ──
export function createSpeakerGrilleTexture(THREE) {
  const c = makeCanvas(256, 256);
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 256, 256);
  const step = 18;
  for (let row = 0; row < 16; row++) {
    for (let col = 0; col < 16; col++) {
      const cx = col * step + (row % 2 ? step * 0.5 : 0) + 4;
      const cy = row * step + 4;
      if (cx > 252 || cy > 252) continue;
      ctx.fillStyle = 'rgba(0,0,0,0.92)';
      ctx.beginPath();
      ctx.arc(cx, cy, 4.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.needsUpdate = true;
  return t;
}

// ── 내부 PCB 메인보드 텍스처 (스모크 크리스탈 에디션 및 쿨링 벤트 투시 디테일) ──
export function createPcbTexture(THREE) {
  const c = makeCanvas(512, 512);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#0c1f19';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle substrate grid
  ctx.strokeStyle = 'rgba(32, 92, 68, 0.25)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 512; i += 16) {
    ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 512); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(512, i); ctx.stroke();
  }

  // Gold copper routing traces
  ctx.strokeStyle = 'rgba(182, 152, 78, 0.58)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 42; i++) {
    const sy = 24 + i * 11;
    const x1 = 20 + (i % 5) * 18;
    const mid = 140 + ((i * 37) % 210);
    ctx.beginPath();
    ctx.moveTo(x1, sy);
    ctx.lineTo(mid, sy);
    ctx.lineTo(mid + 18, sy + ((i % 2) ? 12 : -12));
    ctx.lineTo(480, sy + ((i % 2) ? 12 : -12));
    ctx.stroke();
  }

  // SMD pads & via holes
  for (let i = 0; i < 240; i++) {
    const vx = Math.floor(hash2(i, 1, 901) * 480) + 16;
    const vy = Math.floor(hash2(i, 2, 907) * 480) + 16;
    ctx.fillStyle = '#c8aa58';
    ctx.beginPath(); ctx.arc(vx, vy, 2.3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#07110d';
    ctx.beginPath(); ctx.arc(vx, vy, 1.0, 0, Math.PI * 2); ctx.fill();
  }

  // Silkscreen markings & IC footprints
  ctx.strokeStyle = 'rgba(235, 244, 240, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(180, 175, 152, 152);
  ctx.strokeRect(60, 70, 88, 56);
  ctx.strokeRect(365, 340, 96, 70);
  ctx.fillStyle = 'rgba(235, 244, 240, 0.55)';
  ctx.font = '600 13px ui-monospace, monospace';
  ctx.fillText('SILICON ERA REV 2.4 MAINBOARD', 30, 34);
  ctx.fillText('U1 APU-CORE', 208, 166);
  ctx.fillText('CN4 PCIe / NVMe', 360, 428);

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

// ── 섀시 전면 레이저 에칭 명판 텍스처 ──
export function createNameplateTexture(THREE, name, accentHex = '#0a84ff', isLightBody = false) {
  const c = makeCanvas(512, 96);
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 512, 96);

  const fg = isLightBody ? 'rgba(20, 24, 34, 0.88)' : 'rgba(242, 245, 252, 0.90)';
  const sub = isLightBody ? 'rgba(40, 48, 66, 0.62)' : 'rgba(186, 198, 220, 0.64)';

  // Minimal geometric crest icon
  ctx.fillStyle = accentHex;
  ctx.beginPath();
  ctx.roundRect(14, 24, 14, 48, 4);
  ctx.fill();
  ctx.fillStyle = fg;
  ctx.beginPath();
  ctx.roundRect(33, 34, 7, 28, 3);
  ctx.fill();

  const label = String(name || 'AURA ONE').toUpperCase().slice(0, 18);
  ctx.fillStyle = fg;
  ctx.font = '700 38px -apple-system, BlinkMacSystemFont, "SF Pro Display", "Segoe UI", sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 54, 43);

  ctx.fillStyle = sub;
  ctx.font = '600 13px ui-monospace, "SF Mono", monospace';
  ctx.fillText('PRECISION ENTERTAINMENT ARCHITECTURE', 56, 72);

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

// ── 후면 I/O 실크스크린 & 규제 라벨 텍스처 ──
export function createIoPanelTexture(THREE, modelName = 'AURA ONE') {
  const c = makeCanvas(640, 180);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#12151c';
  ctx.fillRect(0, 0, 640, 180);

  // Subtle brushed backplate border
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 3;
  ctx.strokeRect(4, 4, 632, 172);

  ctx.fillStyle = 'rgba(218, 226, 242, 0.72)';
  ctx.font = '600 15px ui-monospace, monospace';
  ctx.fillText('AC IN', 34, 34);
  ctx.fillText('HDMI OUT', 142, 34);
  ctx.fillText('OPTICAL', 260, 34);
  ctx.fillText('LAN 2.5G', 362, 34);
  ctx.fillText('USB-A / C', 476, 34);

  // Bottom regulatory & serial engraving
  ctx.fillStyle = 'rgba(170, 182, 204, 0.45)';
  ctx.font = '500 13px ui-monospace, monospace';
  ctx.fillText(`MODEL ${String(modelName || 'AURA').toUpperCase()}  ·  100-240V ~ 50/60Hz  ·  DESIGNED BY SILICON ERA`, 34, 152);

  // Tiny barcode strip
  let bx = 490;
  for (let i = 0; i < 24; i++) {
    const w = (i % 3 === 0) ? 3 : (i % 2 === 0 ? 2 : 1);
    ctx.fillStyle = 'rgba(210, 218, 232, 0.48)';
    ctx.fillRect(bx, 136, w, 20);
    bx += w + 2;
  }

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}
