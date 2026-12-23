// 장면 그림: GAMEDEVSTUDIO에서 가져옴 + 패키지 표지
function fnv(str) {
  let h = 2166136261;
  for (let i=0;i<str.length;i++) { h^=str.charCodeAt(i); h=Math.imul(h,16777619); }
  return h>>>0;
}
function rng(seed) {
  let s = seed>>>0;
  return () => { s=(s+0x6D2B79F5)>>>0; let t=Math.imul(s^(s>>>15),1|s); t=(t+Math.imul(t^(t>>>7),61|t))^t; return ((t^(t>>>14))>>>0)/4294967296; };
}
function drawRidge(ctx, x, y, w, h, seed, col, jagged = 1) {
  const r = rng(seed);
  ctx.fillStyle = col;
  ctx.beginPath(); ctx.moveTo(x, y + h);
  const steps = 14;
  for (let i=0; i<=steps; i++) {
    const px = x + (w * i / steps);
    const py = y + h * (0.28 + Math.sin(i*0.75 + r()*1.2)*0.16*jagged + (r()-0.5)*0.22*jagged);
    ctx.lineTo(px, py);
  }
  ctx.lineTo(x + w, y + h); ctx.closePath(); ctx.fill();
}
function drawCinematicScene(ctx, ax, ay, aw, ah, genreId, synopsis, seed) {
  const r = rng(seed);
  const isCyber = /사이버|네온|도시|미래|디스토피아|인공지능|ai/i.test(synopsis || '');
  const scene = isCyber ? 'cyber' : genreId;

  ctx.save();
  ctx.beginPath(); ctx.rect(ax, ay, aw, ah); ctx.clip();

  if (scene === 'cyber') {
    const g = ctx.createLinearGradient(ax, ay, ax, ay+ah);
    g.addColorStop(0, '#020617'); g.addColorStop(0.55, '#1E1B4B'); g.addColorStop(1, '#4C1D95');
    ctx.fillStyle = g; ctx.fillRect(ax, ay, aw, ah);
    // Neon sky glow
    const rad = ctx.createRadialGradient(ax+aw*0.5, ay+ah*0.58, 10, ax+aw*0.5, ay+ah*0.58, aw*0.65);
    rad.addColorStop(0, 'rgba(236,72,153,0.45)'); rad.addColorStop(0.5, 'rgba(14,165,233,0.22)'); rad.addColorStop(1, 'transparent');
    ctx.fillStyle = rad; ctx.fillRect(ax, ay, aw, ah);
    // Skyscrapers
    for (let i=0; i<16; i++) {
      const bw = 24 + r()*42, bh = 120 + r()*240, bx = ax + (i*aw/14) - 18;
      ctx.fillStyle = i%2===0 ? '#0F172A' : '#111827';
      ctx.fillRect(bx, ay+ah*0.66-bh, bw, bh);
      // Neon strip
      ctx.fillStyle = i%3===0 ? '#EC4899' : '#22D3EE';
      ctx.fillRect(bx+bw*0.2, ay+ah*0.66-bh+18, 3, bh*0.45);
      // Wet asphalt reflection
      ctx.globalAlpha = 0.28;
      ctx.fillRect(bx+bw*0.2, ay+ah*0.66, 6, ah*0.34);
      ctx.globalAlpha = 1;
    }
    // Rain streaks
    ctx.strokeStyle = 'rgba(224,242,254,0.26)'; ctx.lineWidth = 1;
    for (let i=0; i<65; i++) {
      const rx = ax + r()*aw, ry = ay + r()*ah;
      ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx-8, ry+22); ctx.stroke();
    }
  } else if (scene === 'scifi') {
    const g = ctx.createLinearGradient(ax, ay, ax, ay+ah);
    g.addColorStop(0, '#020617'); g.addColorStop(0.7, '#0C4A6E'); g.addColorStop(1, '#0F172A');
    ctx.fillStyle = g; ctx.fillRect(ax, ay, aw, ah);
    // Stars
    ctx.fillStyle = '#FFFFFF';
    for (let i=0; i<80; i++) { ctx.globalAlpha = 0.3+r()*0.7; ctx.fillRect(ax+r()*aw, ay+r()*ah*0.8, 1.8, 1.8); }
    ctx.globalAlpha = 1;
    // Giant ringed planet
    const px = ax+aw*0.58, py = ay+ah*0.42;
    const pr = ctx.createRadialGradient(px-35, py-35, 18, px, py, 130);
    pr.addColorStop(0, '#7DD3FC'); pr.addColorStop(0.6, '#0284C7'); pr.addColorStop(1, '#082F49');
    ctx.fillStyle = pr; ctx.beginPath(); ctx.arc(px, py, 125, 0, Math.PI*2); ctx.fill();
    ctx.strokeStyle = 'rgba(186,230,253,0.65)'; ctx.lineWidth = 8;
    ctx.beginPath(); ctx.ellipse(px, py, 215, 42, -0.24, 0, Math.PI*2); ctx.stroke();
    // Horizon ship silhouette + ion flare
    ctx.fillStyle = '#020617';
    ctx.beginPath(); ctx.moveTo(ax+aw*0.2, ay+ah*0.72); ctx.lineTo(ax+aw*0.48, ay+ah*0.64); ctx.lineTo(ax+aw*0.28, ay+ah*0.78); ctx.closePath(); ctx.fill();
    const fl = ctx.createRadialGradient(ax+aw*0.2, ay+ah*0.72, 2, ax+aw*0.2, ay+ah*0.72, 48);
    fl.addColorStop(0, '#FFFFFF'); fl.addColorStop(0.3, '#38BDF8'); fl.addColorStop(1, 'transparent');
    ctx.fillStyle = fl; ctx.fillRect(ax+aw*0.08, ay+ah*0.58, 120, 120);
  } else if (scene === 'horror') {
    const g = ctx.createLinearGradient(ax, ay, ax, ay+ah);
    g.addColorStop(0, '#09090B'); g.addColorStop(0.5, '#18181B'); g.addColorStop(1, '#09090B');
    ctx.fillStyle = g; ctx.fillRect(ax, ay, aw, ah);
    // Perspective corridor
    ctx.strokeStyle = 'rgba(148,163,184,0.22)'; ctx.lineWidth = 2;
    ctx.strokeRect(ax+aw*0.32, ay+ah*0.28, aw*0.36, ah*0.44);
    ctx.beginPath();
    ctx.moveTo(ax, ay); ctx.lineTo(ax+aw*0.32, ay+ah*0.28);
    ctx.moveTo(ax+aw, ay); ctx.lineTo(ax+aw*0.68, ay+ah*0.28);
    ctx.moveTo(ax, ay+ah); ctx.lineTo(ax+aw*0.32, ay+ah*0.72);
    ctx.moveTo(ax+aw, ay+ah); ctx.lineTo(ax+aw*0.68, ay+ah*0.72);
    ctx.stroke();
    // Eerie crimson doorway glow
    const eg = ctx.createRadialGradient(ax+aw*0.5, ay+ah*0.55, 8, ax+aw*0.5, ay+ah*0.55, 190);
    eg.addColorStop(0, 'rgba(225,29,72,0.85)'); eg.addColorStop(0.5, 'rgba(136,19,55,0.28)'); eg.addColorStop(1, 'transparent');
    ctx.fillStyle = eg; ctx.fillRect(ax, ay, aw, ah);
    // Silhouette figure
    ctx.fillStyle = '#09090B';
    ctx.beginPath(); ctx.arc(ax+aw*0.5, ay+ah*0.46, 16, 0, Math.PI*2); ctx.fill();
    ctx.fillRect(ax+aw*0.46, ay+ah*0.49, aw*0.08, ah*0.24);
  } else if (scene === 'rpg' || scene === 'adventure') {
    const g = ctx.createLinearGradient(ax, ay, ax, ay+ah);
    if (scene==='rpg') { g.addColorStop(0,'#1E1B4B'); g.addColorStop(0.55,'#4338CA'); g.addColorStop(1,'#0F172A'); }
    else { g.addColorStop(0,'#065F46'); g.addColorStop(0.55,'#0D9488'); g.addColorStop(1,'#022C22'); }
    ctx.fillStyle = g; ctx.fillRect(ax, ay, aw, ah);
    // Moon / Sun halo
    const mx = ax+aw*0.52, my = ay+ah*0.32;
    const mg = ctx.createRadialGradient(mx, my, 12, mx, my, 160);
    mg.addColorStop(0, '#FEF3C7'); mg.addColorStop(0.35, 'rgba(251,191,36,0.45)'); mg.addColorStop(1, 'transparent');
    ctx.fillStyle = mg; ctx.fillRect(ax, ay, aw, ah);
    // Layered mountain ridges
    drawRidge(ctx, ax, ay+ah*0.32, aw, ah*0.45, seed+1, 'rgba(15,23,42,0.45)', 1.1);
    drawRidge(ctx, ax, ay+ah*0.46, aw, ah*0.42, seed+2, 'rgba(15,23,42,0.72)', 1.3);
    // Distant castle spire silhouette
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(ax+aw*0.48, ay+ah*0.34, 18, 90);
    ctx.beginPath(); ctx.moveTo(ax+aw*0.46, ay+ah*0.35); ctx.lineTo(ax+aw*0.57, ay+ah*0.24); ctx.lineTo(ax+aw*0.68, ay+ah*0.35); ctx.fill();
    // Volumetric sunbeam
    ctx.fillStyle = 'rgba(254,243,199,0.09)';
    ctx.beginPath(); ctx.moveTo(mx-20, my); ctx.lineTo(mx+20, my); ctx.lineTo(ax+aw*0.85, ay+ah); ctx.lineTo(ax+aw*0.18, ay+ah); ctx.closePath(); ctx.fill();
    // Floating embers/magic motes
    ctx.fillStyle = '#FDE68A';
    for (let i=0; i<32; i++) { ctx.globalAlpha=0.25+r()*0.6; ctx.beginPath(); ctx.arc(ax+r()*aw, ay+r()*ah, 1.5+r()*2.5, 0, Math.PI*2); ctx.fill(); }
    ctx.globalAlpha = 1;
  } else {
    // Action / Racing / Shooter / General Dramatic Sunset Key Art
    const g = ctx.createLinearGradient(ax, ay, ax, ay+ah);
    g.addColorStop(0, '#0F172A'); g.addColorStop(0.5, scene==='racing'?'#BE185D':'#B45309'); g.addColorStop(1, '#1C1917');
    ctx.fillStyle = g; ctx.fillRect(ax, ay, aw, ah);
    const sg = ctx.createRadialGradient(ax+aw*0.5, ay+ah*0.54, 18, ax+aw*0.5, ay+ah*0.54, 240);
    sg.addColorStop(0, '#FEF08A'); sg.addColorStop(0.32, 'rgba(249,115,22,0.55)'); sg.addColorStop(1, 'transparent');
    ctx.fillStyle = sg; ctx.fillRect(ax, ay, aw, ah);
    drawRidge(ctx, ax, ay+ah*0.42, aw, ah*0.42, seed+5, 'rgba(15,23,42,0.55)', 1.2);
    drawRidge(ctx, ax, ay+ah*0.58, aw, ah*0.42, seed+6, '#0F172A', 1.0);
    // Bokeh sparks
    ctx.fillStyle = '#FDBA74';
    for (let i=0; i<28; i++) { ctx.globalAlpha=0.25+r()*0.65; ctx.beginPath(); ctx.arc(ax+r()*aw, ay+r()*ah, 1.5+r()*3.2, 0, Math.PI*2); ctx.fill(); }
    ctx.globalAlpha = 1;
  }

  // Soft bottom readability gradient
  const vig = ctx.createLinearGradient(ax, ay+ah*0.48, ax, ay+ah);
  vig.addColorStop(0, 'transparent'); vig.addColorStop(1, 'rgba(2,6,23,0.9)');
  ctx.fillStyle = vig; ctx.fillRect(ax, ay+ah*0.48, aw, ah*0.52);

  // Subtle film grain
  ctx.fillStyle = 'rgba(255,255,255,0.03)';
  for (let i=0; i<160; i++) ctx.fillRect(ax+r()*aw, ay+r()*ah, 2, 2);
  ctx.restore();
}
export const ICONS = { RPG: '⚔️', 퍼즐: '🧩', 슈팅: '🚀', FPS: '🔫', 레이싱: '🏎️', 스포츠: '⚽', 격투: '🥊', 플랫포머: '🍄', 어드벤처: '🗺️', 아케이드: '👾', 리듬: '🎵', 호러: '👻' };
const SCENE = { RPG: 'rpg', 어드벤처: 'adventure', 플랫포머: 'adventure', 슈팅: 'scifi', FPS: 'scifi', 호러: 'horror' };
const cache = {};
export function cover(title, genre, company, platform) {
  const key = [title, genre, company, platform].join('|');
  if (cache[key]) return cache[key];
  const c = document.createElement('canvas'); c.width = 300; c.height = 400;
  const x = c.getContext('2d');
  drawCinematicScene(x, 0, 0, 300, 400, SCENE[genre] || 'action', '', fnv(title + genre));
  x.textAlign = 'center';
  x.font = '96px sans-serif'; x.fillText(ICONS[genre] || '🎮', 150, 230);
  x.fillStyle = 'rgba(0,0,0,.75)'; x.fillRect(0, 0, 300, 34); x.fillRect(0, 300, 300, 100);
  x.fillStyle = '#fff'; x.font = 'bold 16px sans-serif'; x.fillText(platform, 150, 23);
  x.font = 'bold 30px sans-serif'; x.fillText(title || '게임 제목', 150, 345, 280);
  x.font = '14px sans-serif'; x.fillText(company, 150, 380, 280);
  return (cache[key] = c.toDataURL());
}
