// osBuilder.js — Stage 3 커스텀 OS Canvas 렌더링 + 3D 스크린 연동 + Web Audio 부트 사운드
import { formatMonth } from '../data/consoles.js';

const THEME_PALETTES = {
  retro_crt: { bg0: '#04120c', bg1: '#0a2417', text: '#6eff9c', muted: '#3fa364', card: 'rgba(10,50,30,0.75)', scanline: true },
  pixel_deck: { bg0: '#161124', bg1: '#2d1c48', text: '#f6f2ff', muted: '#b29fe0', card: 'rgba(54,34,90,0.78)', scanline: false },
  aqua_3d: { bg0: '#062b56', bg1: '#146fb5', text: '#f2fbff', muted: '#b6e2ff', card: 'rgba(255,255,255,0.18)', scanline: false },
  metro_tile: { bg0: '#0a0d16', bg1: '#161d2f', text: '#ffffff', muted: '#99aac8', card: 'rgba(255,255,255,0.10)', scanline: false },
  glass_minimal: { bg0: '#0b0d14', bg1: '#1b2033', text: '#f5f7fb', muted: '#98a3b8', card: 'rgba(255,255,255,0.09)', scanline: false },
  spatial_ui: { bg0: '#0a1220', bg1: '#24314a', text: '#ffffff', muted: '#c2d3ea', card: 'rgba(255,255,255,0.14)', scanline: false },
};

const APP_BADGES = [
  ['store', 'STORE', '스토어'],
  ['trophies', 'ACHV', '업적'],
  ['voice', 'VOICE', '보이스'],
  ['capture', 'SHOT', '캡처'],
  ['cloud', 'CLOUD', '클라우드'],
  ['streaming', 'LIVE', '방송'],
  ['modHub', 'MOD', '모드'],
];

export function renderOsCanvas(canvas, state, bootProgress = 1.0) {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  const os = state.os;
  const pal = THEME_PALETTES[os.theme] || THEME_PALETTES.glass_minimal;
  const accent = os.accentColor || '#0a84ff';

  // Background gradient
  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, pal.bg0);
  grad.addColorStop(1, pal.bg1);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle ambient glow
  const rad = ctx.createRadialGradient(w * 0.25, h * 0.22, 10, w * 0.25, h * 0.22, w * 0.55);
  rad.addColorStop(0, `${accent}55`);
  rad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = rad;
  ctx.fillRect(0, 0, w, h);

  // Boot sequence mode (< 1.0)
  if (bootProgress < 0.99) {
    ctx.fillStyle = pal.text;
    ctx.font = `700 ${Math.round(h * 0.14)}px -apple-system, BlinkMacSystemFont, sans-serif`;
    ctx.textAlign = 'center';
    ctx.globalAlpha = Math.min(1, bootProgress * 1.6);
    ctx.fillText(state.hardware.name || 'CONSOLE', w / 2, h * 0.44);

    ctx.fillStyle = accent;
    ctx.font = `500 ${Math.round(h * 0.058)}px -apple-system, BlinkMacSystemFont, sans-serif`;
    ctx.fillText(`${os.name} · ${os.slogan}`, w / 2, h * 0.55);

    const barW = w * 0.46;
    const barX = (w - barW) / 2;
    const barY = h * 0.66;
    ctx.globalAlpha = 1;
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    roundRect(ctx, barX, barY, barW, 8, 4, true);
    ctx.fillStyle = accent;
    roundRect(ctx, barX, barY, barW * bootProgress, 8, 4, true);
    ctx.textAlign = 'left';
    return;
  }

  // Top status bar
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.fillRect(0, 0, w, 34);
  ctx.fillStyle = pal.text;
  ctx.font = '700 13px -apple-system, sans-serif';
  ctx.fillText(`${os.name}`, 18, 22);
  ctx.fillStyle = pal.muted;
  ctx.font = '500 11.5px ui-monospace, monospace';
  ctx.textAlign = 'right';
  ctx.fillText(`${formatMonth(state.monthIndex)}  ·  ${os.kernel.toUpperCase()}`, w - 18, 22);
  ctx.textAlign = 'left';

  // Active games showcase cards
  const released = state.games
    .filter((g) => g.releaseMonth <= state.monthIndex)
    .sort((a, b) => (b.dealType !== 'multi' ? 10 : 0) + b.score - ((a.dealType !== 'multi' ? 10 : 0) + a.score))
    .slice(0, 4);

  const cardY = 54;
  const cardH = Math.round(h * 0.42);
  const pad = 18;
  const gap = 12;
  const cardW = (w - pad * 2 - gap * 3) / 4;

  for (let i = 0; i < 4; i++) {
    const x = pad + i * (cardW + gap);
    const g = released[i];
    ctx.fillStyle = i === 0 ? accent : pal.card;
    roundRect(ctx, x, cardY, cardW, cardH, 10, true);
    ctx.strokeStyle = i === 0 ? '#ffffffaa' : 'rgba(255,255,255,0.18)';
    ctx.lineWidth = i === 0 ? 2 : 1;
    roundRect(ctx, x, cardY, cardW, cardH, 10, false, true);

    if (g) {
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 11.5px -apple-system, sans-serif';
      const title = g.title.length > 13 ? `${g.title.slice(0, 12)}…` : g.title;
      ctx.fillText(title, x + 10, cardY + cardH - 30);
      ctx.fillStyle = i === 0 ? '#f0f7ff' : pal.muted;
      ctx.font = '600 10px ui-monospace, monospace';
      ctx.fillText(`${g.genre} · ★${g.score}`, x + 10, cardY + cardH - 13);
    } else {
      ctx.fillStyle = pal.muted;
      ctx.font = '600 10.5px -apple-system, sans-serif';
      ctx.fillText('슬롯 대기', x + 10, cardY + cardH / 2);
    }
  }

  // Bottom App Dock
  const activeApps = APP_BADGES.filter(([k]) => os.apps && os.apps[k]);
  const dockY = h - 78;
  ctx.fillStyle = 'rgba(0,0,0,0.34)';
  roundRect(ctx, 18, dockY, w - 36, 56, 14, true);

  let ax = 30;
  for (const [, code, label] of activeApps) {
    ctx.fillStyle = accent;
    roundRect(ctx, ax, dockY + 10, 56, 36, 8, true);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.font = '700 9.5px ui-monospace, monospace';
    ctx.fillText(code, ax + 28, dockY + 27);
    ctx.font = '500 8.5px -apple-system, sans-serif';
    ctx.fillText(label, ax + 28, dockY + 40);
    ax += 66;
    if (ax > w - 80) break;
  }
  ctx.textAlign = 'left';

  if (pal.scanline) {
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    for (let y = 0; y < h; y += 3) {
      ctx.fillRect(0, y, w, 1);
    }
  }
}

function roundRect(ctx, x, y, w, h, r, fill = false, stroke = false) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
  if (fill) ctx.fill();
  if (stroke) ctx.stroke();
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
