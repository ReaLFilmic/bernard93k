import { renderRetroOs } from './retroOs.js';
// osBuilder.js — 고해상도(1280×720 스케일 대응) 커스텀 OS Canvas 렌더링 & 3D 스크린 실시간 연동 + Web Audio 부트 신스
import { formatMonth } from '../data/consoles.js';

const THEME_PALETTES = {
  retro_crt: {
    bg0: '#03120b', bg1: '#072617', bg2: '#020b06',
    text: '#88ffad', muted: '#4eb973', card: 'rgba(6, 40, 22, 0.82)',
    border: 'rgba(110, 255, 156, 0.34)', topbar: 'rgba(2, 16, 10, 0.72)',
    dock: 'rgba(3, 24, 14, 0.78)', scanline: true, glossy: false, glass: false,
  },
  pixel_deck: {
    bg0: '#120c24', bg1: '#2d1650', bg2: '#0e1736',
    text: '#f8f3ff', muted: '#bba6ee', card: 'rgba(42, 24, 78, 0.84)',
    border: 'rgba(196, 158, 255, 0.28)', topbar: 'rgba(12, 8, 28, 0.62)',
    dock: 'rgba(18, 11, 38, 0.76)', scanline: false, glossy: false, glass: false,
  },
  aqua_3d: {
    bg0: '#05234d', bg1: '#0d68bd', bg2: '#0c3f7a',
    text: '#f5fcff', muted: '#bde5ff', card: 'rgba(255, 255, 255, 0.16)',
    border: 'rgba(255, 255, 255, 0.42)', topbar: 'rgba(4, 24, 54, 0.48)',
    dock: 'rgba(255, 255, 255, 0.20)', scanline: false, glossy: true, glass: true,
  },
  metro_tile: {
    bg0: '#090b12', bg1: '#141a2b', bg2: '#0a0e19',
    text: '#ffffff', muted: '#98a8c7', card: 'rgba(28, 36, 56, 0.90)',
    border: 'rgba(255, 255, 255, 0.14)', topbar: 'rgba(8, 10, 16, 0.68)',
    dock: 'rgba(14, 18, 28, 0.84)', scanline: false, glossy: false, glass: false,
  },
  glass_minimal: {
    bg0: '#07090f', bg1: '#171d2e', bg2: '#0b0e18',
    text: '#f5f7fb', muted: '#9aa6bf', card: 'rgba(255, 255, 255, 0.08)',
    border: 'rgba(255, 255, 255, 0.16)', topbar: 'rgba(10, 12, 20, 0.48)',
    dock: 'rgba(20, 24, 38, 0.56)', scanline: false, glossy: false, glass: true,
  },
  spatial_ui: {
    bg0: '#0b1220', bg1: '#21304c', bg2: '#0f1b2e',
    text: '#ffffff', muted: '#c6d6ed', card: 'rgba(255, 255, 255, 0.12)',
    border: 'rgba(255, 255, 255, 0.30)', topbar: 'rgba(12, 19, 34, 0.40)',
    dock: 'rgba(255, 255, 255, 0.14)', scanline: false, glossy: true, glass: true,
  },
};

const APP_DEFS = [
  ['store', '스토어', 'store'],
  ['trophies', '업적', 'trophy'],
  ['voice', '보이스', 'voice'],
  ['capture', '캡처', 'capture'],
  ['cloud', '클라우드', 'cloud'],
  ['streaming', '방송', 'live'],
  ['modHub', '모드', 'mod'],
];

function rr(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function drawAppIcon(ctx, type, cx, cy, r) {
  ctx.save();
  ctx.strokeStyle = '#ffffff';
  ctx.fillStyle = '#ffffff';
  ctx.lineWidth = Math.max(1.5, r * 0.16);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (type === 'store') {
    rr(ctx, cx - r * 0.65, cy - r * 0.3, r * 1.3, r * 1.0, r * 0.18);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy - r * 0.3, r * 0.36, Math.PI, 0);
    ctx.stroke();
  } else if (type === 'trophy') {
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.55, cy - r * 0.6);
    ctx.lineTo(cx + r * 0.55, cy - r * 0.6);
    ctx.lineTo(cx + r * 0.36, cy + r * 0.08);
    ctx.quadraticCurveTo(cx, cy + r * 0.35, cx - r * 0.36, cy + r * 0.08);
    ctx.closePath();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx, cy + r * 0.25);
    ctx.lineTo(cx, cy + r * 0.62);
    ctx.moveTo(cx - r * 0.38, cy + r * 0.62);
    ctx.lineTo(cx + r * 0.38, cy + r * 0.62);
    ctx.stroke();
  } else if (type === 'voice') {
    rr(ctx, cx - r * 0.28, cy - r * 0.65, r * 0.56, r * 0.9, r * 0.28);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy - r * 0.08, r * 0.54, 0, Math.PI);
    ctx.moveTo(cx, cy + r * 0.46);
    ctx.lineTo(cx, cy + r * 0.72);
    ctx.stroke();
  } else if (type === 'capture') {
    rr(ctx, cx - r * 0.72, cy - r * 0.42, r * 1.44, r * 0.94, r * 0.18);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy + r * 0.05, r * 0.28, 0, Math.PI * 2);
    ctx.stroke();
  } else if (type === 'cloud') {
    ctx.beginPath();
    ctx.arc(cx - r * 0.32, cy + r * 0.12, r * 0.32, Math.PI * 0.5, Math.PI * 1.45);
    ctx.arc(cx + r * 0.02, cy - r * 0.18, r * 0.42, Math.PI, Math.PI * 1.88);
    ctx.arc(cx + r * 0.38, cy + r * 0.14, r * 0.3, Math.PI * 1.5, Math.PI * 0.5);
    ctx.closePath();
    ctx.stroke();
  } else if (type === 'live') {
    ctx.beginPath();
    ctx.arc(cx, cy + r * 0.05, r * 0.16, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx, cy + r * 0.05, r * 0.44, -Math.PI * 0.7, Math.PI * 0.7);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy + r * 0.05, r * 0.44, Math.PI * 0.3, Math.PI * 1.7);
    ctx.stroke();
  } else {
    // mod hexagon
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 - Math.PI / 6;
      const px = cx + Math.cos(a) * r * 0.6;
      const py = cy + Math.sin(a) * r * 0.6;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawGenreArtwork(ctx, genre, x, y, w, h, seed, accent, isFocused) {
  ctx.save();
  rr(ctx, x, y, w, h, 20);
  ctx.clip();

  const hues = {
    '액션': ['#1f1224', '#6d2542', '#e06745'],
    '액션RPG': ['#121629', '#2b3e72', '#c88846'],
    'RPG': ['#13192b', '#274268', '#52b4b8'],
    '레이싱': ['#0f131f', '#1c3b64', '#ff5e42'],
    '슈팅': ['#0d1822', '#1b4958', '#53e0a8'],
    '스포츠': ['#0d241c', '#1a5a3a', '#8de068'],
    '시뮬레이션': ['#101b2c', '#23466e', '#65b4ff'],
    '어드벤처': ['#1a1626', '#4b315d', '#f0a860'],
    '플랫포머': ['#122238', '#2a5ca0', '#ffca4d'],
    '퍼즐': ['#1d1230', '#4d2a7a', '#64d2ff'],
  };
  const pal = hues[genre] || [isFocused ? '#0e284e' : '#141a2a', isFocused ? accent : '#2a3552', '#7cb8ff'];

  const g = ctx.createLinearGradient(x, y, x + w, y + h);
  g.addColorStop(0, pal[0]);
  g.addColorStop(0.58, pal[1]);
  g.addColorStop(1, pal[0]);
  ctx.fillStyle = g;
  ctx.fillRect(x, y, w, h);

  // Abstract cinematic silhouette
  const glow = ctx.createRadialGradient(x + w * 0.72, y + h * 0.3, w * 0.04, x + w * 0.72, y + h * 0.3, w * 0.75);
  glow.addColorStop(0, `${pal[2]}66`);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x, y, w, h);

  if (genre === '레이싱' || genre === '슈팅') {
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.moveTo(x - 10, y + h * 0.45 + i * 24);
      ctx.lineTo(x + w + 10, y + h * 0.22 + i * 16);
      ctx.stroke();
    }
  } else {
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.moveTo(x, y + h);
    ctx.lineTo(x, y + h * (0.58 + (seed % 3) * 0.05));
    ctx.lineTo(x + w * 0.34, y + h * 0.36);
    ctx.lineTo(x + w * 0.62, y + h * 0.56);
    ctx.lineTo(x + w * 0.85, y + h * 0.32);
    ctx.lineTo(x + w, y + h * 0.48);
    ctx.lineTo(x + w, y + h);
    ctx.closePath();
    ctx.fill();

    // Planet / Sun orb
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.beginPath();
    ctx.arc(x + w * (0.28 + (seed % 4) * 0.14), y + h * 0.26, w * 0.09, 0, Math.PI * 2);
    ctx.fill();
  }

  // Bottom readability scrim
  const scrim = ctx.createLinearGradient(x, y + h * 0.38, x, y + h);
  scrim.addColorStop(0, 'rgba(0,0,0,0)');
  scrim.addColorStop(1, 'rgba(4,7,14,0.88)');
  ctx.fillStyle = scrim;
  ctx.fillRect(x, y, w, h);

  ctx.restore();
}

export function renderOsCanvas(canvas, state, bootProgress = 1.0) {
  if (!canvas) return;
  const year = 1980 + Math.floor((state.monthIndex || 0) / 12);
  if (year < 2000) return renderRetroOs(canvas, state, bootProgress, year);
  const ctx = canvas.getContext('2d');
  const cw = canvas.width;
  const ch = canvas.height;
  // 모든 레이아웃을 1280×720 논리 해상도 기준으로 스케일링해 선명도 보장
  const W = 1280;
  const H = 720;
  const sx = cw / W;
  const sy = ch / H;

  const os = state.os || {};
  const hw = state.hardware || {};
  const pal = THEME_PALETTES[os.theme] || THEME_PALETTES.glass_minimal;
  const accent = os.accentColor || '#0a84ff';

  ctx.save();
  ctx.scale(sx, sy);

  // Ambient mesh wallpaper
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, pal.bg0);
  bg.addColorStop(0.55, pal.bg1);
  bg.addColorStop(1, pal.bg2);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  const glow1 = ctx.createRadialGradient(W * 0.18, H * 0.16, 20, W * 0.18, H * 0.16, W * 0.56);
  glow1.addColorStop(0, `${accent}48`);
  glow1.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow1;
  ctx.fillRect(0, 0, W, H);

  const glow2 = ctx.createRadialGradient(W * 0.86, H * 0.82, 20, W * 0.86, H * 0.82, W * 0.45);
  glow2.addColorStop(0, os.theme === 'retro_crt' ? 'rgba(60,255,140,0.16)' : 'rgba(130,180,255,0.16)');
  glow2.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow2;
  ctx.fillRect(0, 0, W, H);

  // ── 부팅 시퀀스 모드 ──
  if (bootProgress < 0.99) {
    ctx.fillStyle = 'rgba(4, 6, 12, 0.72)';
    ctx.fillRect(0, 0, W, H);

    const alpha = Math.min(1, bootProgress * 2.1);
    ctx.globalAlpha = alpha;

    // Glowing geometric emblem mark
    const pulse = ctx.createRadialGradient(W / 2, H * 0.36, 6, W / 2, H * 0.36, 150);
    pulse.addColorStop(0, `${accent}55`);
    pulse.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = pulse;
    ctx.fillRect(W / 2 - 160, H * 0.36 - 160, 320, 320);

    ctx.fillStyle = accent;
    rr(ctx, W / 2 - 34, H * 0.30, 30, 74, 8); ctx.fill();
    ctx.fillStyle = pal.text;
    rr(ctx, W / 2 + 8, H * 0.325, 22, 48, 6); ctx.fill();

    ctx.textAlign = 'center';
    ctx.fillStyle = pal.text;
    ctx.font = '700 84px -apple-system, BlinkMacSystemFont, "SF Pro Display", "Segoe UI", sans-serif';
    ctx.fillText(String(hw.name || 'CONSOLE').toUpperCase(), W / 2, H * 0.54);

    ctx.fillStyle = pal.muted;
    ctx.font = '500 26px -apple-system, BlinkMacSystemFont, "Pretendard", sans-serif';
    ctx.fillText(`${os.name || 'CustomOS'}  ·  ${os.slogan || 'Designed for Pure Play'}`, W / 2, H * 0.62);

    // Sleek progress pill
    const barW = 460;
    const barX = (W - barW) / 2;
    const barY = H * 0.71;
    ctx.globalAlpha = 1;
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    rr(ctx, barX, barY, barW, 10, 5); ctx.fill();
    ctx.fillStyle = accent;
    rr(ctx, barX, barY, Math.max(12, barW * bootProgress), 10, 5); ctx.fill();

    ctx.fillStyle = 'rgba(255,255,255,0.42)';
    ctx.font = '600 16px ui-monospace, monospace';
    ctx.fillText(`KERNEL ${(os.kernel || 'baremetal').toUpperCase()}  ·  INIT ${Math.round(bootProgress * 100)}%`, W / 2, H * 0.78);
    ctx.textAlign = 'left';
    ctx.restore();
    return;
  }

  // ── 상단 시스템 스테이터스 바 ──
  ctx.fillStyle = pal.topbar;
  ctx.fillRect(0, 0, W, 68);
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.fillRect(0, 67, W, 1);

  // OS logo pill
  ctx.fillStyle = accent;
  rr(ctx, 42, 22, 8, 24, 4); ctx.fill();
  ctx.fillStyle = pal.text;
  ctx.font = '700 24px -apple-system, BlinkMacSystemFont, "SF Pro Display", sans-serif';
  ctx.fillText(os.name || 'AuraOS 1.0', 62, 42);

  ctx.fillStyle = pal.muted;
  ctx.font = '500 18px ui-monospace, "SF Mono", monospace';
  const genStr = `GEN ${state.currentGeneration || 1}`;
  ctx.fillText(`${hw.name || 'CONSOLE'}  ·  ${genStr}`, 280, 41);

  // Right status indicators (Wi-Fi, Battery, Date/Kernel)
  ctx.textAlign = 'right';
  ctx.fillStyle = pal.text;
  ctx.font = '600 20px ui-monospace, "SF Mono", monospace';
  ctx.fillText(`${formatMonth(state.monthIndex)}  ·  ${(os.kernel || 'RTOS').toUpperCase()}`, W - 150, 41);

  // Mini Wi-Fi icon
  ctx.save();
  ctx.strokeStyle = pal.text;
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.arc(W - 110, 44, 6 + i * 6, -Math.PI * 0.78, -Math.PI * 0.22);
    ctx.stroke();
  }
  ctx.fillStyle = pal.text;
  ctx.beginPath(); ctx.arc(W - 110, 44, 2.2, 0, Math.PI * 2); ctx.fill();

  // Battery pill
  ctx.strokeStyle = pal.muted;
  ctx.lineWidth = 2;
  rr(ctx, W - 82, 25, 36, 18, 4); ctx.stroke();
  ctx.fillStyle = '#30d158';
  rr(ctx, W - 79, 28, 25, 12, 2); ctx.fill();
  ctx.fillStyle = pal.muted;
  ctx.fillRect(W - 44, 30, 3, 8);
  ctx.restore();
  ctx.textAlign = 'left';

  // ── 메인 라이브러리 & 히어로 카드 쇼케이스 ──
  const released = (state.games || [])
    .filter((g) => g.releaseMonth <= state.monthIndex)
    .sort((a, b) => (b.dealType !== 'multi' ? 10 : 0) + b.score - ((a.dealType !== 'multi' ? 10 : 0) + a.score))
    .slice(0, 4);

  const heroX = 48;
  const heroY = 104;
  const heroW = 468;
  const cardH = 384;
  const gap = 22;

  // Featured hero slot (출시작이 없으면 세련된 시스템 런치 웰컴 카드 표시)
  ctx.save();
  if (released[0]) {
    const g0 = released[0];
    drawGenreArtwork(ctx, g0.genre, heroX, heroY, heroW, cardH, 1, accent, true);
    ctx.strokeStyle = `${accent}dd`;
    ctx.lineWidth = 3.5;
    rr(ctx, heroX, heroY, heroW, cardH, 20); ctx.stroke();

    ctx.fillStyle = accent;
    rr(ctx, heroX + 26, heroY + 26, 122, 32, 16); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 15px -apple-system, sans-serif';
    ctx.fillText('FEATURED', heroX + 46, heroY + 47);

    ctx.fillStyle = '#ffffff';
    ctx.font = '700 34px -apple-system, "Pretendard", sans-serif';
    const t0 = g0.title.length > 16 ? `${g0.title.slice(0, 15)}…` : g0.title;
    ctx.fillText(t0, heroX + 26, heroY + cardH - 72);

    ctx.fillStyle = 'rgba(235, 242, 255, 0.85)';
    ctx.font = '600 19px ui-monospace, monospace';
    ctx.fillText(`${g0.genre}  ·  METASCORE ${g0.score}`, heroX + 26, heroY + cardH - 36);
  } else {
    drawGenreArtwork(ctx, '시뮬레이션', heroX, heroY, heroW, cardH, 2, accent, true);
    ctx.strokeStyle = `${accent}cc`;
    ctx.lineWidth = 3;
    rr(ctx, heroX, heroY, heroW, cardH, 20); ctx.stroke();

    // Subtle concentric sonar rings on system ready card
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 1.5;
    for (let i = 1; i <= 3; i++) {
      ctx.beginPath();
      ctx.arc(heroX + heroW * 0.78, heroY + cardH * 0.34, i * 44, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = accent;
    rr(ctx, heroX + 28, heroY + 28, 152, 32, 16); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 15px ui-monospace, monospace';
    ctx.fillText('SYSTEM READY', heroX + 47, heroY + 49);

    ctx.fillStyle = '#ffffff';
    ctx.font = '700 40px -apple-system, "SF Pro Display", sans-serif';
    ctx.fillText(String(hw.name || 'AURA ONE').toUpperCase(), heroX + 28, heroY + cardH - 78);

    ctx.fillStyle = 'rgba(230,240,255,0.82)';
    ctx.font = '500 20px -apple-system, "Pretendard", sans-serif';
    ctx.fillText(os.slogan || 'Designed for Pure Play', heroX + 28, heroY + cardH - 38);
  }
  ctx.restore();

  // Secondary 3 cards
  const secW = (W - 48 * 2 - heroW - gap * 3) / 3;
  for (let i = 0; i < 3; i++) {
    const cx = heroX + heroW + gap + i * (secW + gap);
    const g = released[i + 1];
    ctx.save();
    if (g) {
      drawGenreArtwork(ctx, g.genre, cx, heroY, secW, cardH, i + 4, accent, false);
      ctx.strokeStyle = pal.border;
      ctx.lineWidth = 1.8;
      rr(ctx, cx, heroY, secW, cardH, 20); ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.font = '700 22px -apple-system, "Pretendard", sans-serif';
      const title = g.title.length > 10 ? `${g.title.slice(0, 9)}…` : g.title;
      ctx.fillText(title, cx + 18, heroY + cardH - 64);

      ctx.fillStyle = pal.muted;
      ctx.font = '600 16px ui-monospace, monospace';
      ctx.fillText(`${g.genre}`, cx + 18, heroY + cardH - 34);

      ctx.fillStyle = accent;
      ctx.font = '700 17px ui-monospace, monospace';
      ctx.fillText(`★ ${g.score}`, cx + 18, heroY + 40);
    } else {
      ctx.fillStyle = pal.card;
      rr(ctx, cx, heroY, secW, cardH, 20); ctx.fill();
      ctx.strokeStyle = pal.border;
      ctx.lineWidth = 1.6;
      ctx.setLineDash([8, 8]);
      rr(ctx, cx, heroY, secW, cardH, 20); ctx.stroke();
      ctx.setLineDash([]);

      // Minimal wireframe cartridge icon
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 2.2;
      rr(ctx, cx + secW / 2 - 26, heroY + cardH / 2 - 44, 52, 52, 12); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx + secW / 2 - 11, heroY + cardH / 2 - 18);
      ctx.lineTo(cx + secW / 2 + 11, heroY + cardH / 2 - 18);
      ctx.moveTo(cx + secW / 2, heroY + cardH / 2 - 29);
      ctx.lineTo(cx + secW / 2, heroY + cardH / 2 - 7);
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.fillStyle = pal.muted;
      ctx.font = '600 17px -apple-system, "Pretendard", sans-serif';
      ctx.fillText('타이틀 대기', cx + secW / 2, heroY + cardH / 2 + 40);
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      ctx.font = '500 13px ui-monospace, monospace';
      ctx.fillText(`SLOT 0${i + 2}`, cx + secW / 2, heroY + cardH / 2 + 64);
      ctx.textAlign = 'left';
    }
    ctx.restore();
  }

  // Glossy specular highlight on aqua_3d / spatial_ui
  if (pal.glossy) {
    const sheen = ctx.createLinearGradient(0, 0, 0, H * 0.42);
    sheen.addColorStop(0, 'rgba(255,255,255,0.12)');
    sheen.addColorStop(1, 'rgba(255,255,255,0.0)');
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 0, W, H * 0.42);
  }

  // ── 하단 플로팅 독(Dock) ──
  const activeApps = APP_DEFS.filter(([k]) => os.apps && os.apps[k]);
  const itemW = 104;
  const itemGap = 16;
  const dockCount = Math.max(1, activeApps.length);
  const dockW = Math.min(W - 96, dockCount * itemW + (dockCount - 1) * itemGap + 56);
  const dockX = (W - dockW) / 2;
  const dockY = H - 146;

  ctx.save();
  ctx.fillStyle = pal.dock;
  rr(ctx, dockX, dockY, dockW, 108, 30); ctx.fill();
  ctx.strokeStyle = pal.border;
  ctx.lineWidth = 1.6;
  rr(ctx, dockX, dockY, dockW, 108, 30); ctx.stroke();

  if (activeApps.length === 0) {
    ctx.textAlign = 'center';
    ctx.fillStyle = pal.muted;
    ctx.font = '500 20px -apple-system, "Pretendard", sans-serif';
    ctx.fillText('기본 시스템 앱 비활성 · OS 빌더에서 추가하세요', W / 2, dockY + 60);
  } else {
    let ax = dockX + 28;
    for (const [, label, iconType] of activeApps) {
      const iconBg = ctx.createLinearGradient(ax, dockY + 16, ax, dockY + 72);
      iconBg.addColorStop(0, accent);
      iconBg.addColorStop(1, '#09386b');
      ctx.fillStyle = iconBg;
      rr(ctx, ax + 18, dockY + 14, 68, 56, 16); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.28)';
      ctx.lineWidth = 1.2;
      rr(ctx, ax + 18, dockY + 14, 68, 56, 16); ctx.stroke();

      drawAppIcon(ctx, iconType, ax + 52, dockY + 42, 18);

      ctx.fillStyle = pal.text;
      ctx.textAlign = 'center';
      ctx.font = '600 15px -apple-system, "Pretendard", sans-serif';
      ctx.fillText(label, ax + 52, dockY + 92);
      ax += itemW + itemGap;
    }
  }
  ctx.restore();

  // CRT 스캔라인 및 미묘한 화면 가장자리 비네트
  if (pal.scanline) {
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    for (let y = 0; y < H; y += 4) ctx.fillRect(0, y, W, 1.5);
  }
  const vig = ctx.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, W * 0.65);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(0,0,0,0.34)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, W, H);

  ctx.restore();
}

export function playBootChime(chimeType = 'retro_synth') {
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    const ctx = new AC();
    const now = ctx.currentTime;
    const presets = {
      retro_synth: [261.63, 329.63, 392.0, 523.25],
      crystalline: [523.25, 659.25, 987.77, 1318.5],
      warm_pad: [220.0, 277.18, 329.63, 440.0],
      cyber_pulse: [196.0, 293.66, 392.0, 587.33],
    };
    const notes = presets[chimeType] || presets.retro_synth;
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = chimeType === 'retro_synth' ? 'square' : chimeType === 'cyber_pulse' ? 'sawtooth' : 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.09);
      gain.gain.setValueAtTime(0.001, now + i * 0.09);
      gain.gain.exponentialRampToValueAtTime(0.08, now + i * 0.09 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.09 + 0.55);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.09);
      osc.stop(now + i * 0.09 + 0.6);
    });
    return true;
  } catch {
    return false;
  }
}
