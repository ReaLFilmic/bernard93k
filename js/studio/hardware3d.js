// hardware3d.js — 포토리얼리스틱 산업디자인 Three.js r188 3D 하드웨어 스튜디오 (베벨 섀시 · 커스텀 소프트박스 IBL · 실시간 1280x720 OS 연동)
import {
  createMaterialParams,
  createPedestalTextures,
  createContactShadowTexture,
  createGlowSpriteTexture,
  createSpeakerGrilleTexture,
  createPcbTexture,
  createNameplateTexture,
  createIoPanelTexture,
} from './textures.js';
import { renderOsCanvas } from './osBuilder.js';

function hexLuma(hex) {
  const c = String(hex || '#1f2430').replace('#', '');
  const full = c.length === 3 ? c.split('').map((x) => x + x).join('') : c.padEnd(6, '0').slice(0, 6);
  const n = parseInt(full, 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
}

export class Hardware3DStudio {
  constructor(container, fallbackEl) {
    this.container = container;
    this.fallbackEl = fallbackEl;
    this.ready = false;
    this.THREE = null;
    this.RoundedBoxGeometry = null;
    this.renderer = null;
    this.scene = null;
    this.camera = null;
    this.controls = null;
    this.consoleGroup = null;
    this.fanPivots = [];
    this.ledMat = null;
    this.ledSprites = [];
    this.lightingMood = 'dark'; // 'dark' | 'warm' | 'gallery'
    this.lights = {};
    this.stageMeshes = {};
    this.envMaps = {};

    // Persistent high-res OS canvas (1280×720 HD)
    this.osCanvas = document.createElement('canvas');
    this.osCanvas.width = 1280;
    this.osCanvas.height = 720;
    this.osTexture = null;

    // Shared persistent textures
    this.shared = {};
    this.disposables = []; // per-rebuild geometries, materials, textures

    this.turntable = false;
    this.bootActive = false;
    this.bootStart = 0;
    this.lastState = null;
    this.lastTime = performance.now();
    this._rafId = null;
    this._resizeObserver = null;
  }

  async init(state) {
    this.lastState = state;
    try {
      const THREE = await import('three');
      const { OrbitControls } = await import('three/addons/controls/OrbitControls.js');
      const { RoundedBoxGeometry } = await import('three/addons/geometries/RoundedBoxGeometry.js');

      this.THREE = THREE;
      this.RoundedBoxGeometry = RoundedBoxGeometry;
      this.scene = new THREE.Scene();

      const w = Math.max(300, this.container.clientWidth || 640);
      const h = Math.max(240, this.container.clientHeight || 420);

      this.camera = new THREE.PerspectiveCamera(34, w / h, 0.08, 90);
      this.camera.position.set(3.8, 2.25, 4.9);

      this.renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: false,
        powerPreference: 'high-performance',
      });
      this.renderer.setSize(w, h);
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFShadowMap;
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.12;
      this.container.appendChild(this.renderer.domElement);

      this.maxAniso = this.renderer.capabilities.getMaxAnisotropy();

      // Shared textures
      this.shared.contactShadow = createContactShadowTexture(THREE);
      this.shared.glow = createGlowSpriteTexture(THREE);
      this.shared.speaker = createSpeakerGrilleTexture(THREE);
      this.shared.pcb = createPcbTexture(THREE);
      this.shared.pedestal = createPedestalTextures(THREE, this.maxAniso);

      // Build studio softbox IBL environments
      this._buildEnvironments();
      this._buildStudioStage();
      this._buildLights();
      this.setLightingMood(this.lightingMood);

      this.controls = new OrbitControls(this.camera, this.renderer.domElement);
      this.controls.enableDamping = true;
      this.controls.dampingFactor = 0.055;
      this.controls.target.set(0, 0.85, -0.15);
      this.controls.minDistance = 1.6;
      this.controls.maxDistance = 11.5;
      this.controls.maxPolarAngle = Math.PI * 0.492;

      this.osTexture = new THREE.CanvasTexture(this.osCanvas);
      this.osTexture.colorSpace = THREE.SRGBColorSpace;
      this.osTexture.anisotropy = Math.min(8, this.maxAniso);
      renderOsCanvas(this.osCanvas, state, 1.0);
      this.osTexture.needsUpdate = true;

      this.consoleGroup = new THREE.Group();
      this.scene.add(this.consoleGroup);

      // ready를 먼저 켜야 아래 두 호출이 건너뛰어지지 않음
      this.ready = true;
      this.rebuildHardware(this.lastState);
      this.setCameraPreset('hero');

      this._resizeObserver = new ResizeObserver(() => this.resize());
      this._resizeObserver.observe(this.container);

      if (this.fallbackEl) this.fallbackEl.classList.add('hidden');
      this._animate();
    } catch (err) {
      this.ready = false;
      console.warn('3D Studio init fallback:', err);
      if (this.fallbackEl) this.fallbackEl.classList.remove('hidden');
    }
  }

  _buildEnvironments() {
    const THREE = this.THREE;
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    pmrem.compileEquirectangularShader();

    const makeRig = (panels, bgHex) => {
      const envScene = new THREE.Scene();
      envScene.background = new THREE.Color(bgHex);
      const geos = [];
      const mats = [];
      for (const p of panels) {
        const geo = new THREE.PlaneGeometry(p.w, p.h);
        const mat = new THREE.MeshBasicMaterial({
          color: new THREE.Color(p.color).multiplyScalar(p.intensity),
          side: THREE.DoubleSide,
        });
        const mesh = new THREE.Mesh(geo, mat);
        mesh.position.set(...p.pos);
        mesh.lookAt(0, 0, 0);
        envScene.add(mesh);
        geos.push(geo);
        mats.push(mat);
      }
      const rt = pmrem.fromScene(envScene, 0.035);
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
      return rt.texture;
    };

    // 다크 프로덕트 스튜디오 소프트박스 리그 (Apple/Sony 제품 촬영 조명 배치)
    this.envMaps.dark = makeRig([
      { w: 14, h: 4.5, pos: [0, 9.5, 1.5], color: '#f6f8ff', intensity: 2.3 },
      { w: 3.8, h: 10, pos: [-9.5, 3.8, 5.5], color: '#fff3e2', intensity: 2.6 },
      { w: 2.8, h: 9.5, pos: [10.0, 3.2, -3.5], color: '#8ac0ff', intensity: 2.4 },
      { w: 10, h: 2.2, pos: [0, 4.5, -10.5], color: '#b7d7ff', intensity: 1.9 },
      { w: 6, h: 2.5, pos: [6.5, 1.2, 8.5], color: '#d8e4ff', intensity: 0.9 },
    ], '#0b0e15');

    // 웜 갤러리 에디토리얼 소프트박스 리그
    this.envMaps.warm = makeRig([
      { w: 12, h: 5, pos: [0, 9.5, 1], color: '#fff2df', intensity: 2.4 },
      { w: 4.5, h: 9.5, pos: [-9, 4.0, 5.5], color: '#ffe0b8', intensity: 2.5 },
      { w: 3.0, h: 9.0, pos: [9.5, 3.0, -3.0], color: '#a8cbff', intensity: 1.8 },
      { w: 9, h: 2.6, pos: [0, 4.2, -10.5], color: '#ffd5a3', intensity: 1.6 },
    ], '#181310');

    // 화이트 갤러리 호리존(Cyclorama) 소프트박스 리그
    this.envMaps.gallery = makeRig([
      { w: 20, h: 14, pos: [0, 10, 0], color: '#ffffff', intensity: 1.5 },
      { w: 14, h: 10, pos: [-10, 4, 6], color: '#fff9f2', intensity: 1.8 },
      { w: 14, h: 10, pos: [10, 4, 4], color: '#eef4ff', intensity: 1.6 },
      { w: 16, h: 8, pos: [0, 4, -11], color: '#e8eef8', intensity: 1.3 },
      { w: 18, h: 18, pos: [0, -8, 0], color: '#bcc4d2', intensity: 0.65 },
    ], '#cdd4e0');

    pmrem.dispose();
  }

  _buildCycloramaTexture(topHex, midHex, botHex) {
    const THREE = this.THREE;
    const c = document.createElement('canvas');
    c.width = 4;
    c.height = 512;
    const ctx = c.getContext('2d');
    const g = ctx.createLinearGradient(0, 0, 0, 512);
    g.addColorStop(0, topHex);
    g.addColorStop(0.46, midHex);
    g.addColorStop(0.68, botHex);
    g.addColorStop(1, botHex);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 4, 512);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  _buildStudioStage() {
    const THREE = this.THREE;

    // Seamless spherical studio backdrop dome
    this.backdropGeo = new THREE.SphereGeometry(32, 32, 24);
    this.backdropMat = new THREE.MeshBasicMaterial({ side: THREE.BackSide, depthWrite: false });
    this.stageMeshes.backdrop = new THREE.Mesh(this.backdropGeo, this.backdropMat);
    this.scene.add(this.stageMeshes.backdrop);

    // Wide architectural floor plane below plinth
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(30, 64),
      new THREE.MeshStandardMaterial({ color: 0x0b0e14, roughness: 0.85, metalness: 0.08 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.18;
    floor.receiveShadow = true;
    this.stageMeshes.floor = floor;
    this.scene.add(floor);

    // Precision machined turntable pedestal (top strictly at y = 0.0)
    const plinth = new THREE.Mesh(
      new THREE.CylinderGeometry(5.6, 5.78, 0.18, 96),
      new THREE.MeshPhysicalMaterial({
        map: this.shared.pedestal.map,
        roughnessMap: this.shared.pedestal.roughnessMap,
        roughness: 1.0,
        metalness: 0.22,
        clearcoat: 0.08,
        clearcoatRoughness: 0.52,
        envMapIntensity: 0.72,
      })
    );
    plinth.position.y = -0.09;
    plinth.receiveShadow = true;
    this.stageMeshes.plinth = plinth;
    this.scene.add(plinth);

    // Machined brushed-titanium chamfer bevel ring around plinth edge (no loud neon torus!)
    const trimRing = new THREE.Mesh(
      new THREE.TorusGeometry(5.605, 0.014, 16, 128),
      new THREE.MeshStandardMaterial({ color: 0x4b5568, roughness: 0.34, metalness: 0.88 })
    );
    trimRing.rotation.x = Math.PI / 2;
    trimRing.position.y = -0.004;
    this.stageMeshes.trimRing = trimRing;
    this.scene.add(trimRing);

    // Subtle concentric turntable scale line
    const innerRing = new THREE.Mesh(
      new THREE.RingGeometry(2.65, 2.668, 96),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.06, side: THREE.DoubleSide })
    );
    innerRing.rotation.x = -Math.PI / 2;
    innerRing.position.y = 0.001;
    this.stageMeshes.innerRing = innerRing;
    this.scene.add(innerRing);
  }

  _buildLights() {
    const THREE = this.THREE;
    const hemi = new THREE.HemisphereLight(0xcde0ff, 0x151822, 0.55);
    this.scene.add(hemi);

    const key = new THREE.DirectionalLight(0xfff8ee, 2.5);
    key.position.set(4.5, 8.2, 5.2);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.camera.near = 1;
    key.shadow.camera.far = 22;
    key.shadow.camera.left = -5.5;
    key.shadow.camera.right = 5.5;
    key.shadow.camera.top = 5.5;
    key.shadow.camera.bottom = -5.5;
    key.shadow.bias = -0.0004;
    key.shadow.normalBias = 0.025;
    key.shadow.radius = 3.5;
    this.scene.add(key);

    const fill = new THREE.DirectionalLight(0xcbdcff, 0.65);
    fill.position.set(-5.8, 3.2, 3.5);
    this.scene.add(fill);

    const rim = new THREE.DirectionalLight(0x78b6ff, 1.45);
    rim.position.set(-4.2, 4.4, -5.8);
    this.scene.add(rim);

    const kicker = new THREE.DirectionalLight(0xffead2, 0.7);
    kicker.position.set(5.2, 2.4, -4.6);
    this.scene.add(kicker);

    this.lights = { hemi, key, fill, rim, kicker };
  }

  setLightingMood(mood = 'dark') {
    this.lightingMood = mood;
    if (!this.scene || !this.lights.key) return;
    if (this.backdropMat.map) {
      this.backdropMat.map.dispose();
    }

    if (mood === 'gallery') {
      this.scene.environment = this.envMaps.gallery;
      this.backdropMat.map = this._buildCycloramaTexture('#d8dee8', '#e6ebf2', '#cfd6e2');
      this.stageMeshes.floor.material.color.set('#cfd6e2');
      this.stageMeshes.plinth.material.color.set('#eceff4');
      this.stageMeshes.plinth.material.metalness = 0.04;
      this.stageMeshes.plinth.material.envMapIntensity = 0.45;
      this.stageMeshes.trimRing.material.color.set('#8d97a8');
      this.stageMeshes.innerRing.material.color.set('#1a2030');
      this.stageMeshes.innerRing.material.opacity = 0.08;
      this.lights.hemi.color.set(0xffffff);
      this.lights.hemi.groundColor.set(0xcfd6e2);
      this.lights.hemi.intensity = 0.9;
      this.lights.key.color.set(0xffffff);
      this.lights.key.intensity = 2.0;
      this.lights.fill.intensity = 0.85;
      this.lights.rim.color.set(0xddeaff);
      this.lights.rim.intensity = 0.95;
      this.lights.kicker.intensity = 0.6;
      this.renderer.toneMappingExposure = 1.02;
    } else if (mood === 'warm') {
      this.scene.environment = this.envMaps.warm;
      this.backdropMat.map = this._buildCycloramaTexture('#110e0c', '#211915', '#120e0b');
      this.stageMeshes.floor.material.color.set('#14100d');
      this.stageMeshes.plinth.material.color.set('#7a6c63');
      this.stageMeshes.plinth.material.metalness = 0.16;
      this.stageMeshes.plinth.material.envMapIntensity = 0.65;
      this.stageMeshes.trimRing.material.color.set('#8d7864');
      this.stageMeshes.innerRing.material.color.set('#ffd9b0');
      this.stageMeshes.innerRing.material.opacity = 0.07;
      this.lights.hemi.color.set(0xffe7c8);
      this.lights.hemi.groundColor.set(0x1f1712);
      this.lights.hemi.intensity = 0.58;
      this.lights.key.color.set(0xffebd1);
      this.lights.key.intensity = 2.8;
      this.lights.fill.color.set(0xc6d8ff);
      this.lights.fill.intensity = 0.65;
      this.lights.rim.color.set(0xffbc78);
      this.lights.rim.intensity = 1.35;
      this.lights.kicker.intensity = 0.8;
      this.renderer.toneMappingExposure = 1.15;
    } else {
      // 'dark' — Keynote Dark Product Studio
      this.scene.environment = this.envMaps.dark;
      this.backdropMat.map = this._buildCycloramaTexture('#06080d', '#141926', '#090c13');
      this.stageMeshes.floor.material.color.set('#0a0d14');
      this.stageMeshes.plinth.material.color.set('#ffffff');
      this.stageMeshes.plinth.material.metalness = 0.22;
      this.stageMeshes.plinth.material.envMapIntensity = 0.72;
      this.stageMeshes.trimRing.material.color.set('#556074');
      this.stageMeshes.innerRing.material.color.set('#ffffff');
      this.stageMeshes.innerRing.material.opacity = 0.055;
      this.lights.hemi.color.set(0xcde0ff);
      this.lights.hemi.groundColor.set(0x151822);
      this.lights.hemi.intensity = 0.52;
      this.lights.key.color.set(0xfff8ee);
      this.lights.key.intensity = 2.65;
      this.lights.fill.color.set(0xbcd3ff);
      this.lights.fill.intensity = 0.72;
      this.lights.rim.color.set(0x74b6ff);
      this.lights.rim.intensity = 1.55;
      this.lights.kicker.intensity = 0.75;
      this.renderer.toneMappingExposure = 1.14;
    }
    this.backdropMat.needsUpdate = true;
  }

  _track(item) {
    if (item) this.disposables.push(item);
    return item;
  }

  _rbox(w, h, d, r = 0.04, seg = 4) {
    const safeR = Math.max(0.002, Math.min(r, w * 0.45, h * 0.45, d * 0.45));
    return this._track(new this.RoundedBoxGeometry(w, h, d, seg, safeR));
  }

  _geo(g) {
    return this._track(g);
  }

  _mat(m) {
    return this._track(m);
  }

  _addContactShadow(parent, x, z, w, d, opacity = 0.68) {
    const m = new this.THREE.Mesh(
      this._geo(new this.THREE.PlaneGeometry(w, d)),
      this._mat(new this.THREE.MeshBasicMaterial({
        map: this.shared.contactShadow,
        transparent: true,
        opacity,
        depthWrite: false,
      }))
    );
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, 0.003, z);
    parent.add(m);
  }

  _addLedHalo(parent, x, y, z, scaleW, scaleH, colorHex, opacity = 0.5) {
    const sp = new this.THREE.Sprite(
      this._mat(new this.THREE.SpriteMaterial({
        map: this.shared.glow,
        color: colorHex,
        transparent: true,
        opacity,
        blending: this.THREE.AdditiveBlending,
        depthWrite: false,
      }))
    );
    sp.position.set(x, y, z);
    sp.scale.set(scaleW, scaleH, 1);
    parent.add(sp);
    this.ledSprites.push({ sprite: sp, baseOpacity: opacity });
    return sp;
  }

  _clearPrevious() {
    while (this.consoleGroup.children.length > 0) {
      this.consoleGroup.remove(this.consoleGroup.children[0]);
    }
    for (const d of this.disposables) {
      if (d && typeof d.dispose === 'function') d.dispose();
    }
    this.disposables = [];
    this.fanPivots = [];
    this.ledSprites = [];
  }

  resize() {
    if (!this.ready || !this.container) return;
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    if (w < 10 || h < 10) return;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  _makeCommonMaterials(hw) {
    const THREE = this.THREE;
    const matParams = createMaterialParams(THREE, hw.material, hw.primaryColor, this.maxAniso);
    this._track(matParams.map);
    this._track(matParams.roughnessMap);
    this._track(matParams.bumpMap);

    const bodyMat = this._mat(new THREE.MeshPhysicalMaterial(matParams));
    const darkAnodized = this._mat(new THREE.MeshPhysicalMaterial({
      color: 0x161922, roughness: 0.44, metalness: 0.38, clearcoat: 0.08, clearcoatRoughness: 0.45,
    }));
    const matteRubber = this._mat(new THREE.MeshStandardMaterial({
      color: 0x111318, roughness: 0.88, metalness: 0.02,
    }));
    const recessedBlack = this._mat(new THREE.MeshStandardMaterial({
      color: 0x07080b, roughness: 0.92, metalness: 0.05,
    }));
    const machinedSilver = this._mat(new THREE.MeshPhysicalMaterial({
      color: 0xc9d0dc, roughness: 0.22, metalness: 0.94, clearcoat: 0.15, clearcoatRoughness: 0.25,
    }));
    const gunmetal = this._mat(new THREE.MeshPhysicalMaterial({
      color: 0x3b4250, roughness: 0.30, metalness: 0.86,
    }));
    const copperMat = this._mat(new THREE.MeshStandardMaterial({
      color: 0xc47b4e, roughness: 0.26, metalness: 0.92,
    }));
    const pcbMat = this._mat(new THREE.MeshStandardMaterial({
      map: this.shared.pcb, roughness: 0.62, metalness: 0.15,
    }));
    const glassOverlay = this._mat(new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.05,
      metalness: 0.0,
      transparent: true,
      opacity: 0.10,
      clearcoat: 1.0,
      clearcoatRoughness: 0.03,
      envMapIntensity: 1.5,
      depthWrite: false,
    }));
    const glossyButton = this._mat(new THREE.MeshPhysicalMaterial({
      color: 0x1f232c, roughness: 0.18, metalness: 0.12, clearcoat: 0.9, clearcoatRoughness: 0.1,
    }));
    const ledMat = this._mat(new THREE.MeshStandardMaterial({
      color: hw.accentColor,
      emissive: hw.accentColor,
      emissiveIntensity: 2.3,
      roughness: 0.18,
      metalness: 0.1,
    }));
    this.ledMat = ledMat;

    const screenMat = this._mat(new THREE.MeshStandardMaterial({
      map: this.osTexture,
      emissiveMap: this.osTexture,
      emissive: 0xffffff,
      emissiveIntensity: 0.86,
      roughness: 0.16,
      metalness: 0.04,
    }));

    const isLightBody = hw.material !== 'crystal' && hw.material !== 'woodgrain' && hexLuma(hw.primaryColor) > 0.56;
    const npTex = this._track(createNameplateTexture(THREE, hw.name, hw.accentColor, isLightBody));
    const nameplateMat = this._mat(new THREE.MeshStandardMaterial({
      map: npTex, transparent: true, roughness: 0.45, metalness: 0.25, depthWrite: false,
    }));

    const ioTex = this._track(createIoPanelTexture(THREE, hw.name));
    const ioPlateMat = this._mat(new THREE.MeshStandardMaterial({
      map: ioTex, roughness: 0.5, metalness: 0.45,
    }));

    const speakerMat = this._mat(new THREE.MeshStandardMaterial({
      map: this.shared.speaker, transparent: true, roughness: 0.7, metalness: 0.1, depthWrite: false,
    }));

    return {
      bodyMat, darkAnodized, matteRubber, recessedBlack, machinedSilver,
      gunmetal, copperMat, pcbMat, glassOverlay, glossyButton,
      ledMat, screenMat, nameplateMat, ioPlateMat, speakerMat,
    };
  }

  _buildInternalElectronics(parent, w, h, d, mats, coolingTier = 1, vertical = false) {
    const THREE = this.THREE;
    const grp = new THREE.Group();

    const boardW = vertical ? d * 0.72 : w * 0.76;
    const boardD = vertical ? h * 0.72 : d * 0.72;

    const pcb = new THREE.Mesh(this._geo(new THREE.BoxGeometry(boardW, 0.024, boardD)), mats.pcbMat);
    grp.add(pcb);

    // APU / CPU Nickel heatspreader
    const apu = new THREE.Mesh(this._rbox(boardW * 0.26, 0.048, boardW * 0.26, 0.01, 2), mats.machinedSilver);
    apu.position.set(-boardW * 0.08, 0.036, 0);
    grp.add(apu);

    // VRAM modules around APU
    for (let i = 0; i < 4; i++) {
      const mem = new THREE.Mesh(this._geo(new THREE.BoxGeometry(boardW * 0.085, 0.028, boardW * 0.055)), mats.recessedBlack);
      const ang = (i / 4) * Math.PI * 2 + Math.PI / 4;
      mem.position.set(-boardW * 0.08 + Math.cos(ang) * boardW * 0.19, 0.026, Math.sin(ang) * boardW * 0.19);
      grp.add(mem);
    }

    // Copper heatpipes bending to heatsink fin array
    for (const off of [-0.04, 0.04]) {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-boardW * 0.08, 0.056, off * boardD * 1.4),
        new THREE.Vector3(boardW * 0.12, 0.068, off * boardD * 2.1),
        new THREE.Vector3(boardW * 0.28, 0.058, off * boardD * 2.2),
      ]);
      const pipe = new THREE.Mesh(this._geo(new THREE.TubeGeometry(curve, 14, Math.min(0.018, boardW * 0.014), 8, false)), mats.copperMat);
      grp.add(pipe);
    }

    // Layered aluminum heatsink fins
    const finCount = 5 + coolingTier * 2;
    const finLen = boardD * 0.42;
    for (let i = 0; i < finCount; i++) {
      const fin = new THREE.Mesh(
        this._geo(new THREE.BoxGeometry(boardW * 0.18, Math.min(h * 0.24, 0.14), 0.008)),
        mats.machinedSilver
      );
      fin.position.set(boardW * 0.27, 0.055, -finLen / 2 + (i / Math.max(1, finCount - 1)) * finLen);
      grp.add(fin);
    }

    // Spinning axial cooling fan inside shroud
    const fanR = Math.min(boardW * 0.22, boardD * 0.26, 0.26);
    const fanWrap = new THREE.Group();
    fanWrap.position.set(-boardW * 0.22, 0.05, boardD * 0.18);

    const shroud = new THREE.Mesh(this._geo(new THREE.TorusGeometry(fanR, fanR * 0.09, 10, 28)), mats.darkAnodized);
    shroud.rotation.x = Math.PI / 2;
    fanWrap.add(shroud);

    const rotor = new THREE.Group();
    const hub = new THREE.Mesh(this._geo(new THREE.CylinderGeometry(fanR * 0.28, fanR * 0.28, 0.032, 16)), mats.gunmetal);
    rotor.add(hub);
    const blades = 7;
    for (let b = 0; b < blades; b++) {
      const bladePivot = new THREE.Group();
      bladePivot.rotation.y = (b / blades) * Math.PI * 2;
      const blade = new THREE.Mesh(this._geo(new THREE.BoxGeometry(fanR * 0.62, 0.01, fanR * 0.22)), mats.darkAnodized);
      blade.position.set(fanR * 0.56, 0, 0);
      blade.rotation.x = 0.42;
      bladePivot.add(blade);
      rotor.add(bladePivot);
    }
    fanWrap.add(rotor);
    this.fanPivots.push(rotor);
    grp.add(fanWrap);

    if (vertical) grp.rotation.z = Math.PI / 2;
    parent.add(grp);
  }

  _buildRearIO(parent, w, h, zRear, yCenter, mats) {
    const THREE = this.THREE;
    const plateW = Math.min(w * 0.72, 1.48);
    const plateH = Math.min(h * 0.52, 0.34);

    // Recessed bezel surround
    const plate = new THREE.Mesh(this._rbox(plateW, plateH, 0.022, 0.012, 2), mats.ioPlateMat);
    plate.position.set(0, yCenter, zRear - 0.004);
    plate.rotation.y = Math.PI;
    parent.add(plate);

    // Physical port jacks sitting cleanly along lower half of I/O bay
    const py = yCenter - plateH * 0.10;
    const pz = zRear - 0.017;

    const addPort = (px, pw, ph, pd = 0.028, metallic = true) => {
      const frame = new THREE.Mesh(
        this._rbox(pw, ph, pd, 0.006, 2),
        metallic ? mats.machinedSilver : mats.matteRubber
      );
      frame.position.set(px, py, pz);
      parent.add(frame);
      const hole = new THREE.Mesh(
        this._geo(new THREE.BoxGeometry(pw * 0.72, ph * 0.55, 0.012)),
        mats.recessedBlack
      );
      hole.position.set(px, py, pz - pd * 0.38);
      parent.add(hole);
    };

    const s = plateW / 1.48;
    // AC Figure-8 power socket
    addPort(-0.56 * s, 0.16 * s, 0.095 * s, 0.032, false);
    // HDMI 2.1 trapezoidal port
    addPort(-0.27 * s, 0.13 * s, 0.055 * s, 0.026, true);
    // Optical SPDIF
    addPort(-0.02 * s, 0.075 * s, 0.075 * s, 0.024, false);
    // RJ45 LAN
    addPort(0.20 * s, 0.125 * s, 0.105 * s, 0.028, true);
    // Dual USB-A / USB-C
    addPort(0.42 * s, 0.105 * s, 0.048 * s, 0.026, true);
    addPort(0.56 * s, 0.072 * s, 0.032 * s, 0.024, true);

    // 4 Torx corner screws
    const screwGeo = this._geo(new THREE.CylinderGeometry(0.016, 0.016, 0.012, 10));
    for (const sx of [-1, 1]) {
      for (const sy of [-1, 1]) {
        const sc = new THREE.Mesh(screwGeo, mats.gunmetal);
        sc.rotation.x = Math.PI / 2;
        sc.position.set(sx * (plateW * 0.46), yCenter + sy * (plateH * 0.36), zRear - 0.015);
        parent.add(sc);
      }
    }
  }

  _buildThumbstick(parent, x, y, z, radius, mats, accentHex) {
    const THREE = this.THREE;
    const grp = new THREE.Group();
    grp.position.set(x, y, z);

    // Outer recessed bevel ring
    const ring = new THREE.Mesh(
      this._geo(new THREE.TorusGeometry(radius * 1.12, radius * 0.11, 12, 28)),
      mats.gunmetal
    );
    ring.position.z = 0.008;
    grp.add(ring);

    // Dark socket cavity
    const well = new THREE.Mesh(
      this._geo(new THREE.CylinderGeometry(radius * 1.06, radius * 1.06, 0.022, 24)),
      mats.recessedBlack
    );
    well.rotation.x = Math.PI / 2;
    grp.add(well);

    // Inner dome & shaft
    const dome = new THREE.Mesh(
      this._geo(new THREE.SphereGeometry(radius * 0.72, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55)),
      mats.darkAnodized
    );
    dome.rotation.x = Math.PI / 2;
    dome.position.z = 0.015;
    grp.add(dome);

    const stem = new THREE.Mesh(
      this._geo(new THREE.CylinderGeometry(radius * 0.24, radius * 0.28, 0.075, 16)),
      mats.gunmetal
    );
    stem.rotation.x = Math.PI / 2;
    stem.position.z = 0.048;
    grp.add(stem);

    // Rubberized concave cap
    const cap = new THREE.Mesh(
      this._geo(new THREE.CylinderGeometry(radius * 0.86, radius * 0.76, 0.036, 28)),
      mats.matteRubber
    );
    cap.rotation.x = Math.PI / 2;
    cap.position.z = 0.088;
    grp.add(cap);

    const lip = new THREE.Mesh(
      this._geo(new THREE.TorusGeometry(radius * 0.74, radius * 0.08, 10, 28)),
      this._mat(new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.55, metalness: 0.3 }))
    );
    lip.position.z = 0.104;
    grp.add(lip);

    parent.add(grp);
  }

  _buildDpad(parent, x, y, z, size, mats) {
    const THREE = this.THREE;
    const arm = size * 0.36;
    const shape = new THREE.Shape();
    const s = size;
    const a = arm / 2;
    shape.moveTo(-a, s); shape.lineTo(a, s); shape.lineTo(a, a);
    shape.lineTo(s, a); shape.lineTo(s, -a); shape.lineTo(a, -a);
    shape.lineTo(a, -s); shape.lineTo(-a, -s); shape.lineTo(-a, -a);
    shape.lineTo(-s, -a); shape.lineTo(-s, a); shape.lineTo(-a, a);
    shape.closePath();

    const geo = this._geo(new THREE.ExtrudeGeometry(shape, {
      depth: 0.032, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 2,
    }));
    const well = new THREE.Mesh(
      this._geo(new THREE.CylinderGeometry(size * 1.12, size * 1.16, 0.012, 28)),
      mats.recessedBlack
    );
    well.rotation.x = Math.PI / 2;
    well.position.set(x, y, z + 0.004);
    parent.add(well);

    const cross = new THREE.Mesh(geo, mats.matteRubber);
    cross.position.set(x, y, z + 0.008);
    parent.add(cross);
  }

  _buildAbxyButtons(parent, x, y, z, spread, mats, accentHex) {
    const THREE = this.THREE;
    const btnColors = [accentHex, '#ff453a', '#30d158', '#64d2ff']; // top/right/bottom/left subtle tinted legends
    const offsets = [[0, spread], [spread, 0], [0, -spread], [-spread, 0]];
    const btnR = spread * 0.44;
    for (let i = 0; i < 4; i++) {
      const [ox, oy] = offsets[i];
      const collar = new THREE.Mesh(
        this._geo(new THREE.CylinderGeometry(btnR * 1.15, btnR * 1.2, 0.012, 20)),
        mats.recessedBlack
      );
      collar.rotation.x = Math.PI / 2;
      collar.position.set(x + ox, y + oy, z + 0.004);
      parent.add(collar);

      const cap = new THREE.Mesh(
        this._geo(new THREE.CylinderGeometry(btnR * 0.94, btnR, 0.032, 22)),
        mats.glossyButton
      );
      cap.rotation.x = Math.PI / 2;
      cap.position.set(x + ox, y + oy, z + 0.018);
      parent.add(cap);

      const dot = new THREE.Mesh(
        this._geo(new THREE.CircleGeometry(btnR * 0.34, 16)),
        this._mat(new THREE.MeshBasicMaterial({ color: btnColors[i], transparent: true, opacity: 0.78 }))
      );
      dot.position.set(x + ox, y + oy, z + 0.0355);
      parent.add(dot);
    }
  }

  // ── 핸드헬드 전용 포토리얼리스틱 빌드 (충돌 제로 · 충전 크래들 · 인체공학 그립 · 조작계 풀 디테일) ──
  _buildHandheld(hw, mats) {
    const THREE = this.THREE;
    const baseW = 2.95 * hw.width;
    const baseH = 1.26 * hw.height;
    const baseD = Math.max(0.22, 0.27 * hw.depth);

    // 16:9 비율 엄격 유지하며 중앙에 리세스드 배치 (절대 LED/버튼과 겹치지 않음!)
    const maxScrW = baseW * 0.56;
    const maxScrH = baseH * 0.74;
    let scrW = maxScrW;
    let scrH = scrW * (9 / 16);
    if (scrH > maxScrH) {
      scrH = maxScrH;
      scrW = scrH * (16 / 9);
    }
    const bezelPadX = 0.14;
    const bezelPadY = 0.11;
    const wingW = (baseW - (scrW + bezelPadX * 2)) / 2;
    const lx = -(scrW / 2 + bezelPadX + wingW / 2);
    const rx = (scrW / 2 + bezelPadX + wingW / 2);

    const hhUnit = new THREE.Group();
    const tiltAngle = -0.18; // ~10.3° 뒤로 우아하게 기울임

    // Main sculpted anodized rounded chassis
    const chassis = new THREE.Mesh(this._rbox(baseW, baseH, baseD, Math.min(0.16, baseH * 0.16), 5), mats.bodyMat);
    chassis.castShadow = true;
    chassis.receiveShadow = true;
    hhUnit.add(chassis);

    // Machined metallic perimeter mid-frame seam ring
    const midBand = new THREE.Mesh(this._rbox(baseW + 0.012, baseH + 0.008, 0.036, Math.min(0.16, baseH * 0.16), 4), mats.gunmetal);
    hhUnit.add(midBand);

    // Internal PCB visible in smoked crystal edition
    this._buildInternalElectronics(hhUnit, scrW * 1.15, scrH * 0.85, baseD * 0.48, mats, hw.coolingTier, true);

    // Front jet-black laminated OLED display glass frame
    const bezel = new THREE.Mesh(this._rbox(scrW + bezelPadX * 1.9, scrH + bezelPadY * 1.9, 0.022, 0.06, 3), mats.glossyButton);
    bezel.position.set(0, 0.01, baseD / 2 + 0.003);
    hhUnit.add(bezel);

    // Live 1280×720 HD OLED Screen
    const scr = new THREE.Mesh(this._geo(new THREE.PlaneGeometry(scrW, scrH)), mats.screenMat);
    scr.position.set(0, 0.01, baseD / 2 + 0.016);
    hhUnit.add(scr);

    // Anti-reflective cover glass sheen layer
    const glass = new THREE.Mesh(this._geo(new THREE.PlaneGeometry(scrW + bezelPadX * 1.65, scrH + bezelPadY * 1.65)), mats.glassOverlay);
    glass.position.set(0, 0.01, baseD / 2 + 0.019);
    hhUnit.add(glass);

    // Lower bezel subtle brand wordmark
    const frontLogo = new THREE.Mesh(this._geo(new THREE.PlaneGeometry(scrW * 0.42, 0.075)), mats.nameplateMat);
    frontLogo.position.set(0, -(scrH / 2 + bezelPadY * 0.48) + 0.01, baseD / 2 + 0.017);
    hhUnit.add(frontLogo);

    // Subtle hairline accent LED indicators placed cleanly under bezel corners (NEVER across screen!)
    const ledL = new THREE.Mesh(this._rbox(0.08, 0.014, 0.012, 0.005, 2), mats.ledMat);
    ledL.position.set(lx, -baseH * 0.34, baseD / 2 + 0.005);
    hhUnit.add(ledL);
    this._addLedHalo(hhUnit, lx, -baseH * 0.34, baseD / 2 + 0.025, 0.24, 0.14, hw.accentColor, 0.42);

    // Controls only when wings have comfortable width
    const ctrlScale = Math.max(0.65, Math.min(1.05, wingW / 0.48));
    // Left Wing: Thumbstick (top), D-pad (bottom), Select pill, Speaker grille
    this._buildThumbstick(hhUnit, lx, baseH * 0.17, baseD / 2, 0.115 * ctrlScale, mats, hw.accentColor);
    this._buildDpad(hhUnit, lx, -baseH * 0.14, baseD / 2, 0.115 * ctrlScale, mats);
    const selBtn = new THREE.Mesh(this._rbox(0.072 * ctrlScale, 0.026, 0.022, 0.01, 2), mats.darkAnodized);
    selBtn.position.set(lx + wingW * 0.28, baseH * 0.36, baseD / 2 + 0.005);
    hhUnit.add(selBtn);

    // Right Wing: ABXY (top), Right Thumbstick (bottom), Menu pill, Home/Power button below
    this._buildAbxyButtons(hhUnit, rx, baseH * 0.17, baseD / 2, 0.105 * ctrlScale, mats, hw.accentColor);
    this._buildThumbstick(hhUnit, rx, -baseH * 0.14, baseD / 2, 0.115 * ctrlScale, mats, hw.accentColor);
    const menuBtn = new THREE.Mesh(this._rbox(0.072 * ctrlScale, 0.026, 0.022, 0.01, 2), mats.darkAnodized);
    menuBtn.position.set(rx - wingW * 0.28, baseH * 0.36, baseD / 2 + 0.005);
    hhUnit.add(menuBtn);

    const homeBtn = new THREE.Mesh(this._geo(new THREE.CylinderGeometry(0.036 * ctrlScale, 0.038 * ctrlScale, 0.02, 20)), mats.gunmetal);
    homeBtn.rotation.x = Math.PI / 2;
    homeBtn.position.set(rx, -baseH * 0.34, baseD / 2 + 0.006);
    hhUnit.add(homeBtn);

    // Stereo speaker micro-perforation grilles on both bottom corners
    for (const sx of [lx - wingW * 0.22, rx + wingW * 0.22]) {
      const spk = new THREE.Mesh(this._geo(new THREE.PlaneGeometry(0.14 * ctrlScale, 0.075)), mats.speakerMat);
      spk.position.set(sx, -baseH * 0.35, baseD / 2 + 0.006);
      hhUnit.add(spk);
    }

    // Top Edge: L1/R1 Bumpers, L2/R2 Triggers, Exhaust Vent Grille, Power, Volume, USB-C, Audio Jack
    for (const sx of [-1, 1]) {
      const bumper = new THREE.Mesh(this._rbox(0.46 * ctrlScale, 0.068, baseD * 0.62, 0.028, 3), mats.darkAnodized);
      bumper.position.set(sx * (baseW * 0.38), baseH / 2 + 0.016, -baseD * 0.08);
      bumper.castShadow = true;
      hhUnit.add(bumper);

      const trigger = new THREE.Mesh(this._rbox(0.36 * ctrlScale, 0.14, 0.085, 0.03, 3), mats.matteRubber);
      trigger.position.set(sx * (baseW * 0.38), baseH / 2 - 0.06, -baseD / 2 - 0.032);
      trigger.rotation.x = -0.22;
      hhUnit.add(trigger);
    }

    // Top cooling exhaust cavity + fins
    const ventW = Math.min(0.68, baseW * 0.28);
    const ventCav = new THREE.Mesh(this._rbox(ventW, 0.016, baseD * 0.42, 0.006, 2), mats.recessedBlack);
    ventCav.position.set(0, baseH / 2 + 0.002, -0.01);
    hhUnit.add(ventCav);
    for (let i = 0; i < 6; i++) {
      const slat = new THREE.Mesh(this._geo(new THREE.BoxGeometry(0.014, 0.018, baseD * 0.38)), mats.copperMat);
      slat.position.set(-ventW * 0.4 + (i / 5) * ventW * 0.8, baseH / 2 + 0.004, -0.01);
      hhUnit.add(slat);
    }

    // Top power button + tiny status ring + volume rocker + ports
    const pwrTop = new THREE.Mesh(this._rbox(0.11, 0.026, 0.065, 0.01, 2), mats.machinedSilver);
    pwrTop.position.set(-baseW * 0.24, baseH / 2 + 0.008, 0);
    hhUnit.add(pwrTop);
    const volTop = new THREE.Mesh(this._rbox(0.22, 0.026, 0.06, 0.01, 2), mats.darkAnodized);
    volTop.position.set(-baseW * 0.14, baseH / 2 + 0.008, 0);
    hhUnit.add(volTop);
    const usbcTop = new THREE.Mesh(this._rbox(0.09, 0.018, 0.042, 0.008, 2), mats.machinedSilver);
    usbcTop.position.set(baseW * 0.21, baseH / 2 + 0.004, 0);
    hhUnit.add(usbcTop);
    const jackTop = new THREE.Mesh(this._geo(new THREE.CylinderGeometry(0.024, 0.024, 0.022, 16)), mats.recessedBlack);
    jackTop.position.set(baseW * 0.29, baseH / 2 + 0.004, 0);
    hhUnit.add(jackTop);

    // Rear ergonomic palm grips + dual intake vents + kickstand seam + screws
    for (const sx of [-1, 1]) {
      const grip = new THREE.Mesh(this._rbox(0.46 * ctrlScale, baseH * 0.82, 0.14, 0.09, 4), mats.matteRubber);
      grip.position.set(sx * (baseW * 0.40), -0.02, -baseD / 2 - 0.032);
      grip.castShadow = true;
      hhUnit.add(grip);

      const intake = new THREE.Mesh(this._geo(new THREE.PlaneGeometry(0.32, 0.28)), mats.speakerMat);
      intake.rotation.y = Math.PI;
      intake.position.set(sx * 0.34, 0.04, -baseD / 2 - 0.005);
      hhUnit.add(intake);
    }

    // Rear laser-etched badge
    const backBadge = new THREE.Mesh(this._geo(new THREE.PlaneGeometry(0.82, 0.145)), mats.nameplateMat);
    backBadge.rotation.y = Math.PI;
    backBadge.position.set(0, 0.14, -baseD / 2 - 0.005);
    hhUnit.add(backBadge);

    // Tilt handheld & seat cleanly inside CNC anodized desktop charging cradle
    hhUnit.rotation.x = tiltAngle;
    const dockBaseH = 0.095;
    const yLift = dockBaseH + (baseH / 2) * Math.cos(tiltAngle) + (baseD / 2) * Math.sin(Math.abs(tiltAngle)) - 0.02;
    hhUnit.position.set(0, yLift, 0.42);
    this.consoleGroup.add(hhUnit);

    // CNC Anodized Desktop Charging Cradle / Dock
    const dockW = baseW * 0.56;
    const dockBase = new THREE.Mesh(this._rbox(dockW, dockBaseH, 0.68, 0.032, 4), mats.darkAnodized);
    dockBase.position.set(0, dockBaseH / 2, 0.34);
    dockBase.castShadow = true;
    dockBase.receiveShadow = true;
    this.consoleGroup.add(dockBase);

    // Front anodized retainer lip
    const dockLip = new THREE.Mesh(this._rbox(dockW * 0.96, 0.09, 0.075, 0.02, 3), mats.gunmetal);
    dockLip.position.set(0, dockBaseH + 0.022, 0.60);
    this.consoleGroup.add(dockLip);

    // Tiny dock charging status LED dot
    const dockLed = new THREE.Mesh(this._rbox(0.11, 0.014, 0.012, 0.005, 2), mats.ledMat);
    dockLed.position.set(0, dockBaseH * 0.52, 0.68);
    this.consoleGroup.add(dockLed);
    this._addLedHalo(this.consoleGroup, 0, dockBaseH * 0.52, 0.70, 0.24, 0.14, hw.accentColor, 0.48);

    // Backrest support arm
    const dockBack = new THREE.Mesh(this._rbox(dockW * 0.72, 0.42, 0.065, 0.022, 3), mats.darkAnodized);
    dockBack.position.set(0, dockBaseH + 0.18, 0.18);
    dockBack.rotation.x = tiltAngle;
    this.consoleGroup.add(dockBack);

    // Contact AO shadow under dock
    this._addContactShadow(this.consoleGroup, 0, 0.38, dockW * 1.45, 1.35, 0.76);
    this._buildDisplayCable(0, 0.06, 0.0, 0, 0.08, -2.28, mats.matteRubber);
  }

  _buildSteppedFeet(parent, w, d, zCenter, mats) {
    const THREE = this.THREE;
    const fTop = 0.052;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const fx = sx * (w * 0.39);
        const fz = zCenter + sz * (d * 0.37);
        const collar = new THREE.Mesh(
          this._geo(new THREE.CylinderGeometry(0.11, 0.125, 0.032, 24)),
          mats.gunmetal
        );
        collar.position.set(fx, 0.036, fz);
        parent.add(collar);
        const pad = new THREE.Mesh(
          this._geo(new THREE.CylinderGeometry(0.105, 0.118, 0.024, 24)),
          mats.matteRubber
        );
        pad.position.set(fx, 0.012, fz);
        parent.add(pad);
      }
    }
    return fTop;
  }

  _buildDesktopConsole(hw, mats) {
    const THREE = this.THREE;
    const zC = 0.38;

    let baseW = 2.65 * hw.width;
    let baseH = 0.68 * hw.height;
    let baseD = 1.92 * hw.depth;
    if (hw.formFactor === 'slim') { baseW = 2.85 * hw.width; baseH = 0.36 * hw.height; baseD = 2.02 * hw.depth; }
    else if (hw.formFactor === 'tower') { baseW = 0.96 * hw.width; baseH = 2.15 * hw.height; baseD = 1.65 * hw.depth; }
    else if (hw.formFactor === 'wedge') { baseW = 2.55 * hw.width; baseH = 0.66 * hw.height; baseD = 1.88 * hw.depth; }
    else if (hw.formFactor === 'monolith') { baseW = 1.24 * hw.width; baseH = 2.38 * hw.height; baseD = 1.26 * hw.depth; }

    const isVertical = hw.formFactor === 'tower' || hw.formFactor === 'monolith';
    let footH = 0.05;

    if (isVertical) {
      // Heavy machined chamfered pedestal plinth for vertical towers/monoliths
      footH = 0.075;
      const plinthW = baseW * 1.28;
      const plinthD = baseD * 1.18;
      const plinth = new THREE.Mesh(this._rbox(plinthW, footH, plinthD, 0.025, 3), mats.darkAnodized);
      plinth.position.set(0, footH / 2, zC);
      plinth.castShadow = true;
      plinth.receiveShadow = true;
      this.consoleGroup.add(plinth);
      this._addContactShadow(this.consoleGroup, 0, zC, plinthW * 1.48, plinthD * 1.42, 0.78);
    } else {
      footH = this._buildSteppedFeet(this.consoleGroup, baseW, baseD, zC, mats);
      this._addContactShadow(this.consoleGroup, 0, zC, baseW * 1.32, baseD * 1.36, 0.74);
    }

    const bodyY = footH + baseH / 2;

    if (hw.formFactor === 'wedge') {
      // Sculpted slanted trapezoidal chassis using beveled ExtrudeGeometry
      const frontH = baseH * 0.56;
      const rearH = baseH;
      const shape = new THREE.Shape();
      shape.moveTo(-baseD / 2, 0);
      shape.lineTo(baseD / 2, 0);
      shape.lineTo(baseD / 2, frontH);
      shape.lineTo(-baseD / 2, rearH);
      shape.closePath();

      const ext = this._geo(new THREE.ExtrudeGeometry(shape, {
        depth: baseW - 0.06,
        bevelEnabled: true,
        bevelThickness: 0.03,
        bevelSize: 0.03,
        bevelSegments: 4,
      }));
      ext.translate(0, 0, -(baseW - 0.06) / 2);
      ext.rotateY(-Math.PI / 2);
      // After rotateY(-PI/2): local shape +X maps to +Z (front!), depth X stays along X!
      const wedgeMesh = new THREE.Mesh(ext, mats.bodyMat);
      wedgeMesh.position.set(0, footH + 0.028, zC);
      wedgeMesh.castShadow = true;
      wedgeMesh.receiveShadow = true;
      this.consoleGroup.add(wedgeMesh);

      // Recessed dark accent belt along slanted sides
      const seam = new THREE.Mesh(this._rbox(baseW + 0.015, 0.028, baseD + 0.01, 0.008, 2), mats.recessedBlack);
      seam.position.set(0, footH + frontH * 0.52, zC);
      this.consoleGroup.add(seam);

      // Subtle hairline front LED light-slit
      const led = new THREE.Mesh(this._rbox(baseW * 0.72, 0.018, 0.016, 0.005, 2), mats.ledMat);
      led.position.set(0, footH + frontH * 0.52, zC + baseD / 2 + 0.034);
      this.consoleGroup.add(led);
      this._addLedHalo(this.consoleGroup, 0, footH + frontH * 0.52, zC + baseD / 2 + 0.05, baseW * 0.78, 0.16, hw.accentColor, 0.42);

      // Front sloped badge & top vents
      const slopeAng = Math.atan2(rearH - frontH, baseD);
      const badge = new THREE.Mesh(this._geo(new THREE.PlaneGeometry(Math.min(1.1, baseW * 0.46), 0.19)), mats.nameplateMat);
      badge.position.set(-baseW * 0.22, footH + frontH + (rearH - frontH) * 0.34 + 0.042, zC + baseD * 0.16);
      badge.rotation.x = -Math.PI / 2 + slopeAng;
      this.consoleGroup.add(badge);

      // Cooling louver ribs along rear half of sloped top
      const ventCount = 4 + hw.coolingTier * 2;
      for (let i = 0; i < ventCount; i++) {
        const t = i / Math.max(1, ventCount - 1);
        const vz = zC - baseD * 0.05 - t * baseD * 0.36;
        const vy = footH + frontH + (rearH - frontH) * ((baseD / 2 - (vz - zC)) / baseD) + 0.034;
        const slat = new THREE.Mesh(this._rbox(baseW * 0.76, 0.014, 0.022, 0.004, 2), mats.recessedBlack);
        slat.position.set(0, vy, vz);
        slat.rotation.x = slopeAng;
        this.consoleGroup.add(slat);
      }

      this._buildInternalElectronics(this.consoleGroup, baseW * 0.85, frontH * 0.9, baseD * 0.76, mats, hw.coolingTier, false);
      this.consoleGroup.children[this.consoleGroup.children.length - 1].position.set(0, footH + 0.07, zC - 0.05);
    } else if (hw.formFactor === 'monolith') {
      // Flagship architectural dual-shell monolith with central dark spine & top exhaust crown
      const core = new THREE.Mesh(this._rbox(baseW * 0.78, baseH, baseD * 0.90, 0.06, 4), mats.darkAnodized);
      core.position.set(0, bodyY, zC);
      core.castShadow = true;
      core.receiveShadow = true;
      this.consoleGroup.add(core);

      // Left & Right chamfered side wing slabs
      for (const sx of [-1, 1]) {
        const wing = new THREE.Mesh(this._rbox(baseW * 0.16, baseH * 0.99, baseD, 0.05, 4), mats.bodyMat);
        wing.position.set(sx * (baseW * 0.44), bodyY + 0.01, zC);
        wing.castShadow = true;
        wing.receiveShadow = true;
        this.consoleGroup.add(wing);
      }

      // Recessed crown exhaust turbine fins on top
      const crownWell = new THREE.Mesh(this._rbox(baseW * 0.72, 0.06, baseD * 0.82, 0.02, 2), mats.recessedBlack);
      crownWell.position.set(0, footH + baseH - 0.02, zC);
      this.consoleGroup.add(crownWell);
      for (let i = 0; i < 6 + hw.coolingTier; i++) {
        const fin = new THREE.Mesh(this._geo(new THREE.BoxGeometry(baseW * 0.66, 0.024, 0.016)), mats.gunmetal);
        fin.position.set(0, footH + baseH + 0.008, zC - baseD * 0.32 + (i / (5 + hw.coolingTier)) * baseD * 0.64);
        this.consoleGroup.add(fin);
      }

      // Vertical spine LED strip
      const led = new THREE.Mesh(this._rbox(0.022, baseH * 0.72, 0.02, 0.008, 2), mats.ledMat);
      led.position.set(0, bodyY + baseH * 0.04, zC + baseD * 0.452);
      this.consoleGroup.add(led);
      this._addLedHalo(this.consoleGroup, 0, bodyY + baseH * 0.04, zC + baseD * 0.48, 0.22, baseH * 0.78, hw.accentColor, 0.36);

      // Internal electronics & spinning fan oriented cleanly
      const intGrp = new THREE.Group();
      intGrp.position.set(0, footH + baseH * 0.48, zC);
      this._buildInternalElectronics(intGrp, baseW * 0.7, baseH * 0.7, baseD * 0.7, mats, hw.coolingTier, true);
      this.consoleGroup.add(intGrp);
    } else {
      // Classic Box / Slim / Mini Tower — Two-piece precision shell with recessed parting seam
      const splitRatio = hw.formFactor === 'tower' ? 0.5 : 0.46;
      const lowerH = baseH * splitRatio;
      const upperH = baseH * (1 - splitRatio) - 0.028;

      const lower = new THREE.Mesh(
        this._rbox(baseW, lowerH, baseD, Math.min(0.055, lowerH * 0.28), 4),
        hw.formFactor === 'tower' ? mats.bodyMat : mats.darkAnodized
      );
      lower.position.set(0, footH + lowerH / 2, zC);
      lower.castShadow = true;
      lower.receiveShadow = true;
      this.consoleGroup.add(lower);

      const seamCore = new THREE.Mesh(
        this._rbox(baseW - 0.06, 0.04, baseD - 0.06, 0.012, 2),
        mats.recessedBlack
      );
      seamCore.position.set(0, footH + lowerH + 0.014, zC);
      this.consoleGroup.add(seamCore);

      const upper = new THREE.Mesh(
        this._rbox(baseW, upperH, baseD, Math.min(0.06, upperH * 0.28), 4),
        mats.bodyMat
      );
      upper.position.set(0, footH + lowerH + 0.028 + upperH / 2, zC);
      upper.castShadow = true;
      upper.receiveShadow = true;
      this.consoleGroup.add(upper);

      // Subtle hairline diffused LED tucked INSIDE the parting shadow gap!
      if (hw.formFactor === 'tower') {
        const led = new THREE.Mesh(this._rbox(0.018, baseH * 0.62, 0.018, 0.005, 2), mats.ledMat);
        led.position.set(baseW * 0.34, bodyY + baseH * 0.08, zC + baseD / 2 + 0.004);
        this.consoleGroup.add(led);
        this._addLedHalo(this.consoleGroup, baseW * 0.34, bodyY + baseH * 0.08, zC + baseD / 2 + 0.03, 0.18, baseH * 0.68, hw.accentColor, 0.38);
      } else {
        const led = new THREE.Mesh(this._rbox(baseW * 0.64, 0.016, 0.016, 0.005, 2), mats.ledMat);
        led.position.set(0, footH + lowerH + 0.014, zC + baseD / 2 - 0.014);
        this.consoleGroup.add(led);
        this._addLedHalo(this.consoleGroup, 0, footH + lowerH + 0.014, zC + baseD / 2 + 0.02, baseW * 0.72, 0.14, hw.accentColor, 0.42);
      }

      // Top Cooling Exhaust Cavity + Fin Array
      const ventW = Math.min(baseW * 0.56, 1.35);
      const ventD = Math.min(baseD * 0.38, 0.72);
      const ventCav = new THREE.Mesh(this._rbox(ventW, 0.018, ventD, 0.008, 2), mats.recessedBlack);
      ventCav.position.set(hw.formFactor === 'tower' ? 0 : baseW * 0.14, footH + baseH + 0.001, zC - baseD * 0.18);
      this.consoleGroup.add(ventCav);

      const slatCount = 5 + hw.coolingTier * 2;
      for (let i = 0; i < slatCount; i++) {
        const slat = new THREE.Mesh(this._geo(new THREE.BoxGeometry(ventW * 0.94, 0.018, 0.016)), mats.gunmetal);
        slat.position.set(
          hw.formFactor === 'tower' ? 0 : baseW * 0.14,
          footH + baseH + 0.004,
          zC - baseD * 0.18 - ventD * 0.42 + (i / Math.max(1, slatCount - 1)) * ventD * 0.84
        );
        this.consoleGroup.add(slat);
      }

      // Internal electronics (PCB, heatpipes, spinning fan)
      const intGrp = new THREE.Group();
      intGrp.position.set(0, footH + Math.min(0.11, baseH * 0.25), zC);
      this._buildInternalElectronics(intGrp, baseW, baseH * 0.7, baseD, mats, hw.coolingTier, hw.formFactor === 'tower');
      this.consoleGroup.add(intGrp);

      // Top laser-etched nameplate badge (horizontal consoles)
      if (hw.formFactor !== 'tower') {
        const topBadge = new THREE.Mesh(this._geo(new THREE.PlaneGeometry(Math.min(1.15, baseW * 0.44), 0.21)), mats.nameplateMat);
        topBadge.rotation.x = -Math.PI / 2;
        topBadge.position.set(-baseW * 0.2, footH + baseH + 0.003, zC + baseD * 0.24);
        this.consoleGroup.add(topBadge);
      }
    }

    // Front Media Bay (Cartridge flap / Slot-load Optical / NVMe Hatch)
    const frontZ = zC + baseD / 2 + (hw.formFactor === 'wedge' ? 0.032 : 0.006);
    const slotY = isVertical ? footH + baseH * 0.56 : footH + baseH * 0.30;
    const slotW = isVertical ? 0.055 : Math.min(baseW * (hw.mediaTier === 1 ? 0.46 : 0.38), 1.15);
    const slotH = isVertical ? 0.56 : (hw.mediaTier === 1 ? 0.095 : 0.036);

    const slotSurround = new THREE.Mesh(this._rbox(slotW + 0.04, slotH + 0.03, 0.022, 0.008, 2), mats.gunmetal);
    slotSurround.position.set(isVertical ? -baseW * 0.24 : 0.08, slotY, frontZ);
    this.consoleGroup.add(slotSurround);

    const slotHole = new THREE.Mesh(this._geo(new THREE.BoxGeometry(slotW, slotH * 0.65, 0.028)), mats.recessedBlack);
    slotHole.position.set(isVertical ? -baseW * 0.24 : 0.08, slotY, frontZ + 0.003);
    this.consoleGroup.add(slotHole);

    // Front machined concentric Power Button + Front USB-C / USB-A ports
    const pwrX = isVertical ? 0 : -baseW * 0.36;
    const pwrY = isVertical ? footH + 0.28 : footH + Math.min(baseH * 0.30, 0.26);
    const pwrRing = new THREE.Mesh(this._geo(new THREE.TorusGeometry(0.055, 0.01, 10, 24)), mats.machinedSilver);
    pwrRing.position.set(pwrX, pwrY, frontZ + 0.006);
    this.consoleGroup.add(pwrRing);

    const pwrCap = new THREE.Mesh(this._geo(new THREE.CylinderGeometry(0.046, 0.046, 0.024, 24)), mats.darkAnodized);
    pwrCap.rotation.x = Math.PI / 2;
    pwrCap.position.set(pwrX, pwrY, frontZ + 0.008);
    this.consoleGroup.add(pwrCap);

    // Front USB-C & USB-A pair
    const usbX = isVertical ? 0.20 : baseW * 0.34;
    const usbY = isVertical ? footH + 0.24 : pwrY;
    for (const [ox, uw] of [[0, 0.08], [0.12, 0.058]]) {
      const port = new THREE.Mesh(this._rbox(uw, 0.028, 0.02, 0.006, 2), mats.machinedSilver);
      port.position.set(usbX + ox - 0.06, usbY, frontZ + 0.004);
      this.consoleGroup.add(port);
      const cav = new THREE.Mesh(this._geo(new THREE.BoxGeometry(uw * 0.72, 0.014, 0.016)), mats.recessedBlack);
      cav.position.set(usbX + ox - 0.06, usbY, frontZ + 0.01);
      this.consoleGroup.add(cav);
    }

    // Rear I/O Panel & Display Cable
    this._buildRearIO(this.consoleGroup, baseW, baseH, zC - baseD / 2 - (hw.formFactor === 'wedge' ? 0.03 : 0), footH + Math.min(0.28, baseH * 0.35), mats);
    this._buildDisplayCable(-0.18, footH + 0.16, zC - baseD / 2 - 0.04, 0, 0.08, -1.96, mats.matteRubber);

    // Optional sculpted ergonomic controller beside console
    if (hw.controllerIncluded) {
      this._buildController(baseW * 0.5 + 0.88, 0.92, mats, hw.accentColor);
    }
  }

  _buildDisplayCable(x1, y1, z1, x2, y2, z2, cableMat) {
    const THREE = this.THREE;
    const midZ = (z1 + z2) * 0.5;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(x1, y1, z1),
      new THREE.Vector3(x1, 0.03, z1 - 0.25),
      new THREE.Vector3(x1 * 0.4, 0.025, midZ),
      new THREE.Vector3(x2, 0.035, z2 + 0.18),
      new THREE.Vector3(x2, y2, z2),
    ]);
    const tube = new THREE.Mesh(this._geo(new THREE.TubeGeometry(curve, 24, 0.018, 10, false)), cableMat);
    tube.castShadow = true;
    this.consoleGroup.add(tube);
  }

  _buildController(cx, cz, mats, accentHex) {
    const THREE = this.THREE;
    const ctrl = new THREE.Group();
    ctrl.position.set(cx, 0.135, cz);
    ctrl.rotation.set(0.18, -0.42, 0);
    if (this.year < 1997) return this._buildRetroController(ctrl, mats, accentHex);

    // Central sculpted shell
    const bridge = new THREE.Mesh(this._rbox(0.84, 0.16, 0.46, 0.068, 4), mats.bodyMat);
    bridge.castShadow = true;
    bridge.receiveShadow = true;
    ctrl.add(bridge);

    // Sculpted left & right angled ergonomic palm grips
    for (const sx of [-1, 1]) {
      const grip = new THREE.Mesh(this._rbox(0.24, 0.15, 0.58, 0.072, 4), mats.matteRubber);
      grip.position.set(sx * 0.34, -0.02, 0.22);
      grip.rotation.y = sx * -0.26;
      grip.rotation.x = 0.08;
      grip.castShadow = true;
      ctrl.add(grip);

      // L1/R1 bumpers
      const sh = new THREE.Mesh(this._rbox(0.22, 0.052, 0.12, 0.022, 3), mats.darkAnodized);
      sh.position.set(sx * 0.28, 0.045, -0.22);
      ctrl.add(sh);
    }

    // Center touchpad + thin LED lightbar
    const pad = new THREE.Mesh(this._rbox(0.32, 0.022, 0.20, 0.01, 2), mats.glossyButton);
    pad.position.set(0, 0.082, -0.08);
    ctrl.add(pad);

    const bar = new THREE.Mesh(this._rbox(0.30, 0.012, 0.014, 0.005, 2), mats.ledMat);
    bar.position.set(0, 0.086, -0.185);
    ctrl.add(bar);

    // Twin analog thumbsticks (orient face upward!)
    const stickHolder = new THREE.Group();
    stickHolder.rotation.x = -Math.PI / 2;
    this._buildThumbstick(stickHolder, -0.15, -0.09, 0.075, 0.072, mats, accentHex);
    this._buildThumbstick(stickHolder, 0.15, -0.09, 0.075, 0.072, mats, accentHex);
    this._buildDpad(stickHolder, -0.28, 0.05, 0.075, 0.068, mats);
    this._buildAbxyButtons(stickHolder, 0.28, 0.05, 0.075, 0.065, mats, accentHex);
    ctrl.add(stickHolder);

    this.consoleGroup.add(ctrl);
    this._addContactShadow(this.consoleGroup, cx, cz + 0.08, 1.38, 1.02, 0.65);
  }

  _buildReferenceMonitor(isHandheld, mats, accentHex) {
    const THREE = this.THREE;
    const zMon = isHandheld ? -2.42 : -2.05;
    const monCenterY = isHandheld ? 2.02 : 1.72;
    const monW = isHandheld ? 3.82 : 3.92;
    const monH = monW * (9 / 16) + 0.12;

    if (this.year < 2000) return this._buildCrtTv(zMon, monCenterY, mats);

    const monGroup = new THREE.Group();

    // Ultra-slim machined aluminum rear housing & micro-bezel frame
    const shell = new THREE.Mesh(this._rbox(monW, monH, 0.085, 0.035, 4), mats.darkAnodized);
    shell.position.set(0, monCenterY, zMon);
    shell.castShadow = true;
    shell.receiveShadow = true;
    monGroup.add(shell);

    const aluRim = new THREE.Mesh(this._rbox(monW + 0.03, monH + 0.03, 0.055, 0.038, 4), mats.gunmetal);
    aluRim.position.set(0, monCenterY, zMon - 0.008);
    monGroup.add(aluRim);

    // Live 1280×720 HD OLED display panel
    const scrW = monW - 0.14;
    const scrH = scrW * (9 / 16);
    const scr = new THREE.Mesh(this._geo(new THREE.PlaneGeometry(scrW, scrH)), mats.screenMat);
    scr.position.set(0, monCenterY + 0.01, zMon + 0.045);
    monGroup.add(scr);

    // Anti-reflective front cover glass sheet
    const glass = new THREE.Mesh(this._geo(new THREE.PlaneGeometry(monW - 0.08, monH - 0.08)), mats.glassOverlay);
    glass.position.set(0, monCenterY, zMon + 0.048);
    monGroup.add(glass);

    // Subtle standby LED pinhole on bottom right lip
    const monLed = new THREE.Mesh(this._geo(new THREE.CircleGeometry(0.013, 12)), mats.ledMat);
    monLed.position.set(monW * 0.44, monCenterY - monH / 2 + 0.032, zMon + 0.046);
    monGroup.add(monLed);

    // Precision machined angled L-arm stand (Apple Pro Display vibe)
    const arm = new THREE.Mesh(this._rbox(0.28, monCenterY - 0.15, 0.075, 0.02, 3), mats.machinedSilver);
    arm.position.set(0, (monCenterY - 0.15) / 2 + 0.04, zMon - 0.22);
    arm.rotation.x = 0.09;
    arm.castShadow = true;
    monGroup.add(arm);

    const mountHub = new THREE.Mesh(this._geo(new THREE.CylinderGeometry(0.18, 0.18, 0.14, 24)), mats.gunmetal);
    mountHub.rotation.x = Math.PI / 2;
    mountHub.position.set(0, monCenterY - 0.06, zMon - 0.11);
    monGroup.add(mountHub);

    const footBase = new THREE.Mesh(this._rbox(1.18, 0.044, 0.72, 0.02, 3), mats.machinedSilver);
    footBase.position.set(0, 0.022, zMon - 0.04);
    footBase.castShadow = true;
    footBase.receiveShadow = true;
    monGroup.add(footBase);

    this._addContactShadow(monGroup, 0, zMon - 0.04, 1.85, 1.15, 0.72);
    this.consoleGroup.add(monGroup);
  }

  // 공통: 메시 하나 만들어 붙이기
  _part(parent, geo, mat, x, y, z) {
    const m = new this.THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  }

  _flat(color, roughness = 0.6) {
    return this._mat(new this.THREE.MeshStandardMaterial({ color, roughness }));
  }

  // 80·90년대 브라운관 TV
  _buildCrtTv(z, cy, mats) {
    const THREE = this.THREE;
    const g = new THREE.Group();
    const shell = this._flat(this.year < 1990 ? 0x5a3820 : 0xb9b4a6);
    const dark = this._flat(0x111214, 0.4);
    const W = 3.6, H = 2.4;
    this._part(g, this._rbox(W, H, 0.55, 0.12), shell, 0, cy, z - 0.27);
    this._part(g, this._rbox(W * 0.72, H * 0.75, 0.8, 0.25), dark, 0, cy, z - 0.85);
    this._part(g, this._rbox(2.84, 2.17, 0.08, 0.16), dark, -0.3, cy, z);
    const sw = 2.64, sh = 1.98;
    const geo = this._geo(new THREE.PlaneGeometry(sw, sh, 24, 18));
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, 0.11 * (1 - (2 * p.getX(i) / sw) ** 2) * (1 - (2 * p.getY(i) / sh) ** 2));
    geo.computeVertexNormals();
    this._part(g, geo, mats.screenMat, -0.3, cy, z + 0.05).castShadow = false;
    for (const dy of [0.7, 0.3]) this._part(g, this._geo(new THREE.CylinderGeometry(0.13, 0.13, 0.1, 24)), mats.machinedSilver, 1.45, cy + dy, z + 0.04).rotation.x = Math.PI / 2;
    for (let i = 0; i < 9; i++) this._part(g, this._rbox(0.4, 0.035, 0.03, 0.01), dark, 1.45, cy - 0.15 - i * 0.085, z + 0.01);
    const legH = cy - H / 2;
    this._part(g, this._rbox(3.2, legH, 1.1, 0.04), this._flat(0x2a1a10), 0, legH / 2, z - 0.45);
    this.consoleGroup.add(g);
  }

  // 80년대 카트리지 콘솔: 나뭇결 상판, 통풍 리브, 토글 스위치
  _buildRetroConsole(hw, mats) {
    const THREE = this.THREE;
    const g = new THREE.Group();
    const w = 2.6 * hw.width, h = 0.46 * hw.height * (hw.formFactor === 'slim' ? 0.65 : 1), d = 1.75 * hw.depth, z = 0.38;
    const nineties = this.year >= 1990;
    const black = this._flat(nineties ? 0x8d9096 : 0x17171a, 0.45);
    const top = nineties ? this._flat(0xb4b6bb) : mats.bodyMat;
    this._part(g, this._rbox(w, h * 0.55, d, 0.04), black, 0, h * 0.28, z);
    this._part(g, this._rbox(w * 0.98, h * 0.45, d * 0.62, 0.03), top, 0, h * 0.77, z - d * 0.17);
    for (let i = 0; i < 6; i++) this._part(g, this._rbox(w * 0.92, 0.04, 0.05, 0.01), black, 0, h + 0.015, z - d * 0.44 + i * 0.085);
    if (nineties && hw.mediaTier >= 2) {
      // 90년대 CD 뚜껑과 전원·오픈 버튼
      this._part(g, this._geo(new THREE.CylinderGeometry(0.48, 0.5, 0.05, 40)), black, 0, h + 0.03, z - d * 0.12);
      for (const x of [-0.34, 0.34]) this._part(g, this._geo(new THREE.CylinderGeometry(0.11, 0.11, 0.06, 24)), black, x * w, h * 0.58, z + d * 0.3);
    } else {
    this._part(g, this._rbox(w * 0.36, 0.42, 0.14, 0.02), black, 0, h + 0.2, z + 0.02);
    this._part(g, this._rbox(w * 0.28, 0.22, 0.02, 0.005), this._flat(hw.accentColor), 0, h + 0.24, z + 0.1);
    for (const x of [-0.4, -0.27, 0.27, 0.4]) {
      this._part(g, this._geo(new THREE.CylinderGeometry(nineties ? 0.09 : 0.028, nineties ? 0.09 : 0.035, nineties ? 0.07 : 0.24, 16)), nineties ? black : mats.machinedSilver, x * w, h * 0.55 + (nineties ? 0.02 : 0.1), z + d * 0.3).rotation.x = nineties ? 0 : 0.5;
    }
    }
    this._part(g, this._geo(new THREE.SphereGeometry(0.035, 12, 12)), this._mat(new THREE.MeshBasicMaterial({ color: 0xff2a1a })), 0, h * 0.58, z + d * 0.36);
    this._addContactShadow(g, 0, z, w * 1.2, d * 1.2, 0.7);
    this.consoleGroup.add(g);
    if (hw.controllerIncluded) this._buildController(w * 0.5 + 0.7, 0.92, mats, hw.accentColor);
  }

  // ~1982 조이스틱, ~1996 십자키 패드
  _buildRetroController(ctrl, mats, accentHex) {
    const THREE = this.THREE;
    const black = this._flat(0x17171a, 0.45);
    const red = this._flat(0xc81e1e, 0.35);
    const cyl = (r, h) => this._geo(new THREE.CylinderGeometry(r, r, h, 20));
    ctrl.position.y = 0.09;
    if (this.year < 1983) {
      this._part(ctrl, this._rbox(0.55, 0.16, 0.55, 0.04), black, 0, 0, 0);
      this._part(ctrl, cyl(0.055, 0.5), black, 0, 0.32, 0);
      this._part(ctrl, this._geo(new THREE.SphereGeometry(0.085, 16, 16)), black, 0, 0.58, 0);
      this._part(ctrl, cyl(0.07, 0.05), red, -0.17, 0.1, -0.16);
    } else {
      this._part(ctrl, this._rbox(0.95, 0.11, 0.44, 0.03), mats.bodyMat, 0, 0, 0);
      this._part(ctrl, this._rbox(0.24, 0.05, 0.08, 0.01), black, -0.27, 0.07, 0);
      this._part(ctrl, this._rbox(0.08, 0.05, 0.24, 0.01), black, -0.27, 0.07, 0);
      for (const x of [0.2, 0.34]) this._part(ctrl, cyl(0.055, 0.05), red, x, 0.07, 0.02);
    }
    this.consoleGroup.add(ctrl);
  }

  rebuildHardware(state) {
    this.lastState = state;
    if (!this.ready) return;
    this._clearPrevious();

    const hw = state.hardware;
    const mats = this._makeCommonMaterials(hw);
    this.year = 1980 + Math.floor(state.monthIndex / 12);

    if (hw.formFactor === 'handheld') {
      this._buildHandheld(hw, mats);
    } else if (this.year < 2000 && hw.formFactor !== 'tower') {
      this._buildRetroConsole(hw, mats);
    } else {
      this._buildDesktopConsole(hw, mats);
    }

    this._buildReferenceMonitor(hw.formFactor === 'handheld', mats, hw.accentColor);
    this.refreshOsTexture(state, 1.0);
  }

  refreshOsTexture(state, bootProgress = 1.0) {
    this.lastState = state;
    if (!this.ready || !this.osTexture) return;
    renderOsCanvas(this.osCanvas, state, bootProgress);
    this.osTexture.needsUpdate = true;
  }

  triggerBootPreview(state) {
    this.lastState = state;
    this.bootActive = true;
    this.bootStart = performance.now();
  }

  setCameraPreset(preset) {
    if (!this.ready) return;
    const isHH = this.lastState?.hardware?.formFactor === 'handheld';
    const map = isHH ? {
      hero: { pos: [2.75, 1.48, 3.85], target: [0, 0.85, 0.15] },
      front: { pos: [0, 0.92, 3.55], target: [0, 0.78, 0.35] },
      screen: { pos: [0, 2.02, 1.25], target: [0, 2.02, -2.42] },
      rear: { pos: [-2.85, 1.62, -2.45], target: [0, 0.78, 0.42] },
      top: { pos: [0.05, 4.45, 2.1], target: [0, 0.55, 0.35] },
    } : {
      hero: { pos: [4.25, 2.48, 5.15], target: [0.1, 0.88, -0.15] },
      front: { pos: [0, 1.22, 4.95], target: [0, 0.86, -0.1] },
      screen: { pos: [0, 1.72, 1.55], target: [0, 1.72, -2.05] },
      rear: { pos: [-3.55, 1.82, -4.15], target: [0, 0.72, 0.32] },
      top: { pos: [0.1, 5.75, 2.25], target: [0, 0.45, 0.15] },
    };
    const p = map[preset] || map.hero;
    this.camera.position.set(...p.pos);
    this.controls.target.set(...p.target);
    this.controls.update();
  }

  setTurntable(enabled) {
    this.turntable = !!enabled;
  }

  _animate() {
    this._rafId = requestAnimationFrame(() => this._animate());
    const now = performance.now();
    const dt = Math.min(0.05, (now - this.lastTime) / 1000);
    this.lastTime = now;

    // 3D 뷰가 숨겨진 탭에서는 렌더링을 건너뛰어 CPU/GPU 낭비와 UI 멈춤을 방지
    if (!this.container.clientWidth || !this.container.clientHeight) return;

    if (this.turntable && this.consoleGroup) {
      this.consoleGroup.rotation.y += dt * 0.34;
    }

    // Subtle internal cooling fan spin
    for (const rotor of this.fanPivots) {
      rotor.rotation.y += dt * 3.8;
    }

    // Gentle living breathing halo on LED pinholes
    const breath = 0.88 + Math.sin(now * 0.0024) * 0.12;
    for (const item of this.ledSprites) {
      item.sprite.material.opacity = item.baseOpacity * breath;
    }

    if (this.bootActive && this.lastState) {
      const elapsed = (now - this.bootStart) / 1000;
      const prog = Math.min(1.0, elapsed / 2.2);
      renderOsCanvas(this.osCanvas, this.lastState, prog);
      this.osTexture.needsUpdate = true;
      if (prog >= 1.0) this.bootActive = false;
    }

    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }
}
