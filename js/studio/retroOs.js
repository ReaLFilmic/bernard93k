// 80·90년대 화면: 저해상도로 그린 뒤 확대해 픽셀 느낌을 냄
let buf;
export function renderRetroOs(canvas, state, boot, year) {
  buf ||= document.createElement('canvas');
  buf.width = 640; buf.height = 360;
  const c = buf.getContext('2d');
  const os = state.os, hw = state.hardware;
  const games = state.games.filter((g) => g.releaseMonth <= state.monthIndex).slice(-20).sort((a, b) => b.releaseMonth - a.releaseMonth).slice(0, 5);
  const box = (x, y, w, h, col) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
  const text = (t, x, y, col, size = 18) => { c.fillStyle = col; c.font = `bold ${size}px "Courier New", monospace`; c.fillText(t, x, y); };
  if (year < 1990) {
    const fg = '#5dff7a';
    box(0, 0, 640, 360, '#021005');
    text(`**** ${os.name.toUpperCase()} ****`, 40, 44, fg, 22);
    text(`${hw.name}  64K RAM SYSTEM   ${year}`, 40, 70, fg, 16);
    if (boot < 1) {
      text(`MEMORY TEST ${Math.floor(boot * 64)}K`, 40, 120, fg);
      text('█'.repeat(Math.floor(boot * 30)), 40, 150, fg);
    } else {
      text('READY.', 40, 108, fg);
      text('LOAD "*",8,1', 40, 132, fg);
      (games.length ? games.map((g) => g.title.toUpperCase()) : ['INSERT CARTRIDGE']).forEach((t, i) => {
        if (i === 0) box(36, 150, 568, 26, fg);
        text(`${i + 1}. ${t.slice(0, 40)}`, 44, 169 + i * 28, i === 0 ? '#021005' : fg);
      });
      text('PRESS START  █', 40, 334, fg);
    }
    for (let y = 0; y < 360; y += 3) box(0, y, 640, 1, 'rgba(0,0,0,0.35)');
  } else {
    box(0, 0, 640, 360, '#008080');
    const win = (x, y, w, h, title) => {
      box(x, y, w, h, '#fff'); box(x + 2, y + 2, w - 2, h - 2, '#404040'); box(x + 2, y + 2, w - 4, h - 4, '#c0c0c0');
      box(x + 5, y + 5, w - 10, 22, '#000080'); text(title, x + 10, y + 21, '#fff', 14);
      box(x + w - 24, y + 8, 16, 16, '#c0c0c0'); text('×', x + w - 20, y + 21, '#000', 14);
    };
    if (boot < 1) {
      win(140, 120, 360, 110, `${os.name} 시작 중...`);
      for (let i = 0; i < Math.floor(boot * 18); i++) box(160 + i * 18, 180, 14, 22, '#000080');
    } else {
      win(60, 30, 520, 280, `${os.name} - 게임`);
      box(68, 62, 504, 240, '#fff');
      (games.length ? games : [{ title: '디스크를 넣으세요' }]).forEach((g, i) => {
        box(84, 76 + i * 44, 32, 32, ['#c00', '#080', '#00c', '#a60', '#808'][i]);
        text(g.title.slice(0, 40), 130, 98 + i * 44, '#000', 17);
      });
      box(0, 328, 640, 32, '#c0c0c0'); box(6, 333, 76, 22, '#fff'); box(8, 335, 74, 20, '#a0a0a0');
      text('시작', 24, 351, '#000', 16); text(`${year}`, 580, 351, '#000', 14);
    }
  }
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(buf, 0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingEnabled = true;
}
