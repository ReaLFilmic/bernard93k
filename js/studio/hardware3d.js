// hardware3d.js — Stage 2 Three.js r188 3D 하드웨어 CAD 스튜디오 & Stage 3 OS 스크린 실시간 연동
import { createMaterialParams } from './textures.js';
import { renderOsCanvas } from './osBuilder.js';

export class Hardware3DStudio {
  constructor(container, fallbackEl) {
    this.container = container;
    this.fallbackEl = fallbackEl;
    this.ready = false;
    this.THREE = null;
    this.renderer = null;
    this.scene = null;
    this.camera = null;
    this.controls = null;
    this.consoleGroup = null;
    this.ledMat = null;
    this.osCanvas = document.createElement('canvas');
    this.osCanvas.width = 512;
    this.osCanvas.height = 288;
    this.osTexture = null;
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
      const { RoomEnvironment } = await import('three/addons/environments/RoomEnvironment.js');

      this.THREE = THREE;
      this.scene = new THREE.Scene();

      const w = Math.max(300, this.container.clientWidth || 640);
      const h = Math.max(240, this.container.clientHeight || 420);

      this.camera = new THREE.PerspectiveCamera(38, w / h, 0.1, 80);
      this.camera.position.set(4.8, 3.0, 5.6);

      this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
      this.renderer.setSize(w, h);
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.08;
      this.container.appendChild(this.renderer.domElement);

      const pmrem = new THREE.PMREMGenerator(this.renderer);
      this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      pmrem.dispose();

      // Lighting
      this.scene.add(new THREE.HemisphereLight(0xcfe0ff, 0x161922, 0.55));
      const key = new THREE.DirectionalLight(0xffffff, 2.2);
      key.position.set(5, 8, 5);
      key.castShadow = true;
      key.shadow.mapSize.set(1024, 1024);
      key.shadow.radius = 4;
      this.scene.add(key);

      const rim = new THREE.DirectionalLight(0x4f9bff, 1.1);
      rim.position.set(-5, 3, -5);
      this.scene.add(rim);

      // Studio Stage Floor
      const stage = new THREE.Mesh(
        new THREE.CylinderGeometry(6.8, 7.2, 0.2, 64),
        new THREE.MeshStandardMaterial({ color: 0x111520, roughness: 0.72, metalness: 0.25 })
      );
      stage.position.y = -0.1;
      stage.receiveShadow = true;
      this.scene.add(stage);

      // Subtle studio ring
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(3.2, 0.015, 12, 96),
        new THREE.MeshBasicMaterial({ color: 0x0a84ff, transparent: true, opacity: 0.28 })
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.008;
      this.scene.add(ring);

      this.controls = new OrbitControls(this.camera, this.renderer.domElement);
      this.controls.enableDamping = true;
      this.controls.dampingFactor = 0.06;
      this.controls.target.set(0, 0.85, 0);
      this.controls.minDistance = 2.6;
      this.controls.maxDistance = 12;
      this.controls.maxPolarAngle = Math.PI * 0.49;

      this.osTexture = new THREE.CanvasTexture(this.osCanvas);
      this.osTexture.colorSpace = THREE.SRGBColorSpace;
      renderOsCanvas(this.osCanvas, state, 1.0);
      this.osTexture.needsUpdate = true;

      this.consoleGroup = new THREE.Group();
      this.scene.add(this.consoleGroup);

      this.rebuildHardware(state);

      this._resizeObserver = new ResizeObserver(() => this.resize());
      this._resizeObserver.observe(this.container);

      this.ready = true;
      if (this.fallbackEl) this.fallbackEl.classList.add('hidden');
      this._animate();
    } catch (err) {
      console.warn('3D Studio init fallback:', err);
      if (this.fallbackEl) this.fallbackEl.classList.remove('hidden');
    }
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

  rebuildHardware(state) {
    this.lastState = state;
    if (!this.ready) return;
    const THREE = this.THREE;

    // Clear previous meshes cleanly
    while (this.consoleGroup.children.length > 0) {
      const child = this.consoleGroup.children.pop();
      if (child.geometry) child.geometry.dispose();
    }

    const hw = state.hardware;
    const matParams = createMaterialParams(THREE, hw.material, hw.primaryColor);
    const bodyMat = new THREE.MeshStandardMaterial(matParams);
    const darkTrim = new THREE.MeshStandardMaterial({ color: 0x101319, roughness: 0.45, metalness: 0.45 });
    const metalAccent = new THREE.MeshStandardMaterial({ color: 0xc2cad6, roughness: 0.25, metalness: 0.9 });
    this.ledMat = new THREE.MeshStandardMaterial({
      color: hw.accentColor,
      emissive: hw.accentColor,
      emissiveIntensity: 2.2,
      roughness: 0.2,
    });

    let baseW = 2.6 * hw.width;
    let baseH = 0.72 * hw.height;
    let baseD = 1.9 * hw.depth;

    if (hw.formFactor === 'slim') { baseW = 2.8 * hw.width; baseH = 0.36 * hw.height; baseD = 2.0 * hw.depth; }
    else if (hw.formFactor === 'tower') { baseW = 0.95 * hw.width; baseH = 2.25 * hw.height; baseD = 1.65 * hw.depth; }
    else if (hw.formFactor === 'wedge') { baseW = 2.5 * hw.width; baseH = 0.65 * hw.height; baseD = 1.85 * hw.depth; }
    else if (hw.formFactor === 'handheld') { baseW = 2.4 * hw.width; baseH = 1.05 * hw.height; baseD = 0.28 * hw.depth; }
    else if (hw.formFactor === 'monolith') { baseW = 1.25 * hw.width; baseH = 2.45 * hw.height; baseD = 1.25 * hw.depth; }

    // Chassis body
    const body = new THREE.Mesh(new THREE.BoxGeometry(baseW, baseH, baseD), bodyMat);
    body.position.set(0, baseH / 2 + 0.04, 0.25);
    body.castShadow = true;
    body.receiveShadow = true;
    if (hw.formFactor === 'wedge') body.rotation.x = 0.09;
    this.consoleGroup.add(body);

    // Subtle feet
    const footGeo = new THREE.CylinderGeometry(0.11, 0.13, 0.06, 16);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const foot = new THREE.Mesh(footGeo, darkTrim);
        foot.position.set(sx * (baseW * 0.38), 0.03, 0.25 + sz * (baseD * 0.38));
        this.consoleGroup.add(foot);
      }
    }

    // Glowing LED Accent Strip
    const led = new THREE.Mesh(
      new THREE.BoxGeometry(hw.formFactor === 'tower' ? 0.05 : baseW * 0.86, 0.038, 0.035),
      this.ledMat
    );
    led.position.set(
      hw.formFactor === 'tower' ? 0 : 0,
      hw.formFactor === 'tower' ? baseH * 0.62 : Math.min(baseH * 0.72, baseH - 0.1),
      0.25 + baseD / 2 + 0.01
    );
    this.consoleGroup.add(led);

    // Cooling vents (front/top slots)
    const ventCount = 3 + hw.coolingTier * 2;
    for (let i = 0; i < ventCount; i++) {
      const vent = new THREE.Mesh(new THREE.BoxGeometry(baseW * 0.56, 0.025, 0.04), darkTrim);
      if (hw.formFactor === 'handheld') {
        vent.position.set(0, baseH + 0.045, 0.25);
        vent.scale.set(0.3, 1, 1.5);
        break;
      }
      vent.position.set(0, baseH + 0.045, 0.25 - baseD * 0.25 + (i / ventCount) * (baseD * 0.32));
      this.consoleGroup.add(vent);
    }

    // Media Slot (Cartridge / Disc / NVMe)
    if (hw.formFactor !== 'handheld') {
      const slot = new THREE.Mesh(new THREE.BoxGeometry(baseW * (hw.mediaTier === 1 ? 0.55 : 0.42), 0.06, 0.08), darkTrim);
      slot.position.set(0, baseH * 0.35 + 0.04, 0.25 + baseD / 2 + 0.005);
      this.consoleGroup.add(slot);
    }

    // Rear I/O ports
    const ioPlate = new THREE.Mesh(new THREE.BoxGeometry(Math.min(baseW * 0.7, 1.2), 0.22, 0.05), metalAccent);
    ioPlate.position.set(0, Math.min(0.28, baseH * 0.4), 0.25 - baseD / 2 - 0.01);
    this.consoleGroup.add(ioPlate);

    // Power button
    const pwr = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.05, 20), metalAccent);
    pwr.rotation.x = Math.PI / 2;
    pwr.position.set(-baseW * 0.34, Math.min(baseH * 0.35, 0.35) + 0.04, 0.25 + baseD / 2 + 0.02);
    this.consoleGroup.add(pwr);

    // Handheld built-in screen OR Rear Studio Reference OLED Monitor displaying live OS!
    const screenMat = new THREE.MeshStandardMaterial({
      map: this.osTexture,
      emissiveMap: this.osTexture,
      emissive: 0xffffff,
      emissiveIntensity: 0.78,
      roughness: 0.14,
      metalness: 0.05,
    });

    if (hw.formFactor === 'handheld') {
      const hhScr = new THREE.Mesh(new THREE.PlaneGeometry(baseW * 0.66, baseH * 0.72), screenMat);
      hhScr.position.set(0, baseH / 2 + 0.04, 0.25 + baseD / 2 + 0.015);
      this.consoleGroup.add(hhScr);
    }

    // Companion Studio Display Monitor behind the console showing live Custom OS!
    const monGroup = new THREE.Group();
    const monFrame = new THREE.Mesh(new THREE.BoxGeometry(3.85, 2.26, 0.12), darkTrim);
    monFrame.position.set(0, 1.68, -1.75);
    monFrame.castShadow = true;
    monGroup.add(monFrame);

    const monScr = new THREE.Mesh(new THREE.PlaneGeometry(3.64, 2.05), screenMat);
    monScr.position.set(0, 1.68, -1.685);
    monGroup.add(monScr);

    const stand = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.62, 0.14), metalAccent);
    stand.position.set(0, 0.32, -1.78);
    monGroup.add(stand);

    const footBase = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.05, 0.55), metalAccent);
    footBase.position.set(0, 0.025, -1.72);
    monGroup.add(footBase);
    this.consoleGroup.add(monGroup);

    // Optional Controller next to console
    if (hw.controllerIncluded && hw.formFactor !== 'handheld') {
      const ctrl = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.14, 0.56), bodyMat);
      ctrl.position.set(baseW * 0.5 + 0.78, 0.09, 0.85);
      ctrl.rotation.y = -0.35;
      ctrl.castShadow = true;
      this.consoleGroup.add(ctrl);

      const stickL = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.07, 16), darkTrim);
      stickL.position.set(baseW * 0.5 + 0.56, 0.19, 0.86);
      this.consoleGroup.add(stickL);

      const btnR = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.04, 16), this.ledMat);
      btnR.position.set(baseW * 0.5 + 1.02, 0.18, 0.80);
      this.consoleGroup.add(btnR);
    }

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
    const map = {
      hero: { pos: [4.8, 3.0, 5.6], target: [0, 0.9, -0.2] },
      front: { pos: [0, 1.35, 5.4], target: [0, 0.9, -0.2] },
      screen: { pos: [0, 1.68, 2.05], target: [0, 1.68, -1.7] },
      rear: { pos: [-3.8, 2.1, -4.6], target: [0, 0.8, 0.1] },
      top: { pos: [0.1, 6.2, 2.2], target: [0, 0.5, 0.0] },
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

    if (this.turntable && this.consoleGroup) {
      this.consoleGroup.rotation.y += dt * 0.42;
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
