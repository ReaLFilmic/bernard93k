// 3D 회사: 공장 · 개발실 · 계약실 · 매장. 할 일이 있는 곳에 빨간 화살표.
let T, R, scene, cam, ray, root, key = '', anim = [], pick, loading;
const mats = {};
const mat = (c) => (mats[c] ||= new T.MeshLambertMaterial({ color: c }));
let unit;
const box = (p, w, h, d, c, x, y, z) => { const m = new T.Mesh(unit, typeof c === 'object' ? c : mat(c)); m.scale.set(w, h, d); m.position.set(x, y, z); p.add(m); return m; };
function label(p, text, bg, y, w = 4) {
  const c = document.createElement('canvas'); c.width = 384; c.height = 96;
  const g = c.getContext('2d'); g.fillStyle = bg; g.beginPath(); g.roundRect(0, 0, 384, 96, 24); g.fill();
  g.fillStyle = '#fff'; g.font = 'bold 44px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 192, 50, 364);
  const s = new T.Sprite(new T.SpriteMaterial({ map: Object.assign(new T.CanvasTexture(c), { colorSpace: T.SRGBColorSpace }), depthTest: false }));
  s.scale.set(w, w / 4, 1); s.position.y = y; p.add(s); return s;
}
const covers = {};
const coverMat = (url) => (covers[url] ||= new T.MeshBasicMaterial({ map: Object.assign(new T.TextureLoader().load(url), { colorSpace: T.SRGBColorSpace }) }));
function person(p, color, x, z) {
  const g = new T.Group(); g.position.set(x, 0, z); p.add(g);
  box(g, 0.5, 0.7, 0.35, color, 0, 0.75, 0);
  const head = new T.Mesh(new T.SphereGeometry(0.25, 12, 10), mat('#f1c7a5')); head.position.y = 1.35; g.add(head);
  return g;
}

function build(o) {
  root.clear(); anim = [];
  [['factory', '🏭 공장', '#64748b'], ['dev', '🛠 개발실', '#0a84ff'], ['deal', o.deals.length ? `🤝 계약 ${o.deals.length}건` : '🤝 계약', '#8b5cf6'], ['shop', '💿 매장', '#059669']].forEach(([id, name, color], i) => {
    const z = new T.Group(); z.userData.zone = id; z.position.x = -8.7 + i * 5.8; root.add(z);
    box(z, 5.3, 0.3, 5.3, o.target === id ? '#fde68a' : '#cbd5e1', 0, -0.15, 0);
    box(z, 5.3, 1.6, 0.2, color, 0, 0.8, -2.55);
    label(z, name, color, 2.6);
    if (id === 'factory') {
      box(z, 4.4, 0.5, 1.1, '#334155', 0, 0.25, 0.6);
      for (let n = 0; n < 3; n++) { const c = box(z, 0.8, 0.3, 0.7, '#f8fafc', 0, 0.65, 0.6); anim.push((t) => { c.position.x = o.making ? ((t * 0.8 + n * 1.4) % 4) - 2 : n * 1.4 - 1.4; c.visible = o.making || o.launched; }); }
      const arm = new T.Group(); arm.position.set(0, 0, -1); z.add(arm); box(arm, 0.3, 1.8, 0.3, '#f59e0b', 0, 0.9, 0); box(arm, 0.25, 0.25, 1.6, '#f59e0b', 0, 1.75, 0.7);
      anim.push((t) => { arm.rotation.y = o.making ? Math.sin(t * 3) * 0.8 : 0; });
    } else if (id === 'dev') {
      o.team.slice(0, 6).forEach((c, n) => {
        const x = (n % 3) * 1.6 - 1.6, dz = n < 3 ? -0.9 : 1.2;
        const who = person(z, c, x, dz - 0.3); box(z, 1.3, 0.12, 0.7, '#9a6b43', x, 0.65, dz + 0.25); box(z, 0.7, 0.45, 0.08, '#111827', x, 1.0, dz + 0.35);
        if (o.coding) { anim.push((t) => { who.position.y = Math.abs(Math.sin(t * 6 + n)) * 0.08; }); const idea = box(z, 0.18, 0.18, 0.18, c, x, 2, dz); anim.push((t) => { const k = (t * 0.7 + n * 0.3) % 1; idea.position.y = 1.5 + k; idea.rotation.y = t * 3; idea.scale.setScalar(0.22 * (1 - k)); }); }
      });
    } else if (id === 'deal') {
      box(z, 3.6, 0.15, 1.8, '#9a6b43', 0, 0.7, 0.3); box(z, 0.3, 0.7, 0.3, '#78350f', 0, 0.35, 0.3);
      o.deals.slice(0, 3).forEach((url, n) => { const c = box(z, 0.9, 1.2, 0.15, coverMat(url), n * 1.15 - (Math.min(3, o.deals.length) - 1) * 0.575, 1.5, 0.3); anim.push((t) => { c.rotation.y = Math.sin(t + n) * 0.35; }); });
      person(z, '#8b5cf6', -1.4, -1); person(z, '#475569', 1.4, -1);
    } else {
      box(z, 4.2, 0.12, 0.6, '#92400e', 0, 0.8, -1.3);
      o.shelf.slice(0, 4).forEach((url, n) => box(z, 0.85, 1.15, 0.12, coverMat(url), n - 1.5, 1.45, -1.3));
      if (o.launched) ['#ef4444', '#22c55e', '#eab308'].forEach((c, n) => { const who = person(z, c, 0, 0.3 + n * 0.8); anim.push((t) => { who.position.x = Math.sin(t * (0.5 + n * 0.2) + n * 2) * 2; }); });
    }
    if (o.target === id) {
      const a = new T.Mesh(new T.ConeGeometry(0.55, 1.1, 4), mat('#ef4444')); a.rotation.x = Math.PI; z.add(a);
      const l = label(z, '여기!', '#ef4444', 0, 2.2);
      anim.push((t) => { const y = Math.sin(t * 4) * 0.25; a.position.y = 3.8 + y; l.position.y = 5 + y; a.rotation.y = t * 2; });
    }
  });
}

async function init() {
  T = await import('three');
  unit = new T.BoxGeometry(1, 1, 1);
  R = new T.WebGLRenderer({ antialias: true, alpha: true }); R.setPixelRatio(Math.min(2, devicePixelRatio));
  R.domElement.style.cssText = 'display:block;width:100%;cursor:pointer';
  scene = new T.Scene(); cam = new T.PerspectiveCamera(34, 2, 0.1, 200); ray = new T.Raycaster(); root = new T.Group(); scene.add(root);
  scene.add(new T.HemisphereLight('#ffffff', '#64748b', 2.4));
  const sun = new T.DirectionalLight('#ffffff', 1.4); sun.position.set(4, 10, 8); scene.add(sun);
  R.domElement.onclick = (e) => {
    const b = R.domElement.getBoundingClientRect();
    ray.setFromCamera(new T.Vector2(((e.clientX - b.left) / b.width) * 2 - 1, -((e.clientY - b.top) / b.height) * 2 + 1), cam);
    let n = ray.intersectObjects(root.children, true)[0]?.object;
    while (n && !n.userData.zone) n = n.parent;
    if (n) pick(n.userData.zone);
  };
  R.setAnimationLoop((ms) => { if (!R.domElement.isConnected) return; anim.forEach((f) => f(ms / 1000)); R.render(scene, cam); });
}

export async function mountWorld(host, info, onPick) {
  pick = onPick;
  try { await (loading ||= init()); } catch { host.textContent = '3D를 불러오지 못했어. 아래 버튼을 눌러 진행해.'; return; }
  host.appendChild(R.domElement);
  const w = host.clientWidth || 800, h = Math.max(240, Math.min(380, w * 0.46));
  R.setSize(w, h, false); R.domElement.style.height = `${h}px`;
  cam.aspect = w / h; cam.updateProjectionMatrix();
  const dist = Math.max(19, 12.3 / (Math.tan((17 * Math.PI) / 180) * cam.aspect));
  cam.position.set(0, dist * 0.5, dist * 0.87); cam.lookAt(0, 1.3, 0);
  const k = JSON.stringify(info);
  if (k !== key) { key = k; build(info); }
}
