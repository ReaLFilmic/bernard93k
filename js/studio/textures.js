// textures.js — 절차적 PBR Canvas 텍스처 생성기 (실사 질감: 알루미늄·ABS·월넛·카본·티타늄·크리스탈)

function makeCanvas(size = 256) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  return c;
}

export function createMaterialParams(THREE, materialKey, primaryHex) {
  const baseColor = new THREE.Color(primaryHex || '#1f2430');
  const mapCanvas = makeCanvas(256);
  const bumpCanvas = makeCanvas(256);
  const mctx = mapCanvas.getContext('2d');
  const bctx = bumpCanvas.getContext('2d');

  // Fill base
  mctx.fillStyle = `#${baseColor.getHexString()}`;
  mctx.fillRect(0, 0, 256, 256);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 256, 256);

  let metalness = 0.2;
  let roughness = 0.55;
  let transparent = false;
  let opacity = 1.0;
  let bumpScale = 0.015;

  if (materialKey === 'woodgrain') {
    const grad = mctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, '#5a361e');
    grad.addColorStop(0.5, '#6e4225');
    grad.addColorStop(1, '#4b2c17');
    mctx.fillStyle = grad;
    mctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 2) {
      const wave = Math.sin(y * 0.14) * 18 + Math.sin(y * 0.43) * 7;
      const shade = 25 + Math.floor((Math.sin(y * 0.21 + wave * 0.06) + 1) * 20);
      mctx.fillStyle = `rgba(28, 14, 6, ${(shade / 100).toFixed(2)})`;
      mctx.fillRect(0, y, 256, 1.5);
      bctx.fillStyle = `rgb(${110 + shade}, ${110 + shade}, ${110 + shade})`;
      bctx.fillRect(0, y, 256, 1.5);
    }
    metalness = 0.05;
    roughness = 0.68;
    bumpScale = 0.025;
  } else if (materialKey === 'aluminum') {
    for (let y = 0; y < 256; y++) {
      const v = 175 + Math.floor(Math.random() * 28);
      mctx.fillStyle = `rgba(${v},${v + 3},${v + 8},0.28)`;
      mctx.fillRect(0, y, 256, 1);
      const bv = 115 + Math.floor(Math.random() * 30);
      bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bctx.fillRect(0, y, 256, 1);
    }
    metalness = 0.88;
    roughness = 0.28;
    bumpScale = 0.008;
  } else if (materialKey === 'titanium') {
    for (let i = 0; i < 650; i++) {
      const y = Math.random() * 256;
      mctx.fillStyle = `rgba(210, 214, 224, ${(Math.random() * 0.1).toFixed(3)})`;
      mctx.fillRect(0, y, 256, 1);
      const bv = 118 + Math.floor(Math.random() * 24);
      bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bctx.fillRect(0, y, 256, 1);
    }
    metalness = 0.92;
    roughness = 0.34;
    bumpScale = 0.01;
  } else if (materialKey === 'carbon') {
    const step = 16;
    for (let y = 0; y < 256; y += step) {
      for (let x = 0; x < 256; x += step) {
        const odd = ((x + y) / step) % 2 === 0;
        mctx.fillStyle = odd ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.32)';
        mctx.fillRect(x, y, step, step);
        bctx.fillStyle = odd ? '#9b9b9b' : '#656565';
        bctx.fillRect(x + 1, y + 1, step - 2, step - 2);
      }
    }
    metalness = 0.35;
    roughness = 0.36;
    bumpScale = 0.022;
  } else if (materialKey === 'crystal') {
    const grad = mctx.createLinearGradient(0, 0, 256, 256);
    grad.addColorStop(0, `rgba(${Math.round(baseColor.r * 255)}, ${Math.round(baseColor.g * 255)}, ${Math.round(baseColor.b * 255)}, 0.55)`);
    grad.addColorStop(1, 'rgba(180, 225, 255, 0.38)');
    mctx.fillStyle = grad;
    mctx.fillRect(0, 0, 256, 256);
    metalness = 0.1;
    roughness = 0.12;
    transparent = true;
    opacity = 0.62;
    bumpScale = 0.004;
  } else {
    // abs_matte micro-grain
    for (let i = 0; i < 6500; i++) {
      const x = Math.random() * 256;
      const y = Math.random() * 256;
      const a = (Math.random() * 0.07).toFixed(3);
      mctx.fillStyle = Math.random() > 0.5 ? `rgba(255,255,255,${a})` : `rgba(0,0,0,${a})`;
      mctx.fillRect(x, y, 2, 2);
      const bv = 112 + Math.floor(Math.random() * 34);
      bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bctx.fillRect(x, y, 2, 2);
    }
    metalness = 0.08;
    roughness = 0.62;
    bumpScale = 0.012;
  }

  const map = new THREE.CanvasTexture(mapCanvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;

  return {
    map,
    bumpMap,
    bumpScale,
    metalness,
    roughness,
    transparent,
    opacity,
    color: materialKey === 'woodgrain' ? new THREE.Color('#ffffff') : new THREE.Color(materialKey === 'aluminum' ? '#d4d9e2' : '#ffffff'),
  };
}
