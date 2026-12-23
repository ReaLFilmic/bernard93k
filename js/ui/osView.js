// osView.js — Stage 3 커스텀 OS 빌더 인스펙터 (3D 스튜디오 스크린 실시간 동기화)
import { computeOsMetrics } from '../engine/market.js';
import { renderOsCanvas, playBootChime } from '../studio/osBuilder.js';
import { escapeHtml } from '../engine/state.js';

const KERNELS = [
  ['baremetal', 'Bare-Metal ROM', '초저지연 · RAM 4%'],
  ['rtos', '실시간 RTOS', '안정형 · RAM 8%'],
  ['microkernel', '마이크로커널', '고성능 UX · RAM 14%'],
  ['posix', 'Full POSIX', '개발 친화 · RAM 20%'],
];

const THEMES = [
  ['retro_crt', 'CRT 터미널', '80s 레트로'],
  ['pixel_deck', '픽셀 데크', '90s 아케이드'],
  ['aqua_3d', '아쿠아 3D', '2000s 글로시'],
  ['metro_tile', '메트로 타일', '플랫 모던'],
  ['glass_minimal', '글래스 미니멀', '다크 프로'],
  ['spatial_ui', '스페이셜 UI', '차세대 공간'],
];

const APPS = [
  ['store', '디지털 스토어', '로열티·UX↑'],
  ['trophies', '업적 / 트로피', '리텐션↑'],
  ['voice', '파티 보이스 챗', '커뮤니티↑'],
  ['capture', '스크린샷·클립 캡처', '바이럴↑'],
  ['cloud', '클라우드 세이브', '편의성↑'],
  ['streaming', '라이브 방송 송출', '크리에이터↑'],
  ['modHub', '모드 / 워크숍 허브', '개발친화↑'],
];

const ACCENTS = ['#0a84ff', '#30d158', '#ff9f0a', '#bf5af2', '#64d2ff', '#ff453a'];

export function renderOsView(container, state, actions) {
  const os = state.os;
  const metrics = computeOsMetrics(state);

  container.innerHTML = `
    <div class="inspector-group">
      <div class="inspector-title">실시간 OS 스크린 (3D 모니터 자동 연동)</div>
      <div class="os-preview-frame" style="margin-bottom:8px;">
        <canvas id="os-2d-preview" width="512" height="288"></canvas>
      </div>
      <div class="row-gap">
        <button class="btn btn-primary btn-sm" id="os-boot-btn" style="flex:1;">3D 부팅 시퀀스 + 사운드 재생</button>
      </div>
    </div>

    <div class="inspector-group">
      <div class="inspector-title">OS 아이덴티티</div>
      <div class="stack-sm">
        <div class="field">
          <label>OS 이름</label>
          <input class="input" id="os-name" value="${escapeHtml(os.name)}" maxlength="24" />
        </div>
        <div class="field">
          <label>부트 슬로건</label>
          <input class="input" id="os-slogan" value="${escapeHtml(os.slogan)}" maxlength="40" />
        </div>
        <div class="field">
          <label>부트 사운드 신스</label>
          <select class="select" id="os-chime">
            <option value="retro_synth" ${os.chimeType === 'retro_synth' ? 'selected' : ''}>Retro Square Synth</option>
            <option value="crystalline" ${os.chimeType === 'crystalline' ? 'selected' : ''}>Crystalline Glass</option>
            <option value="warm_pad" ${os.chimeType === 'warm_pad' ? 'selected' : ''}>Warm Analog Pad</option>
            <option value="cyber_pulse" ${os.chimeType === 'cyber_pulse' ? 'selected' : ''}>Cyber Pulse Lead</option>
          </select>
        </div>
      </div>
    </div>

    <div class="inspector-group">
      <div class="inspector-title">커널 · UI 테마 · 액센트</div>
      <div class="formfactor-grid" style="margin-bottom:10px;">
        ${KERNELS.map(([id, name, sub]) => `
          <button class="option-tile ${os.kernel === id ? 'active' : ''}" data-kernel="${id}">
            <div class="option-tile-title">${name}</div>
            <div class="option-tile-sub">${sub}</div>
          </button>
        `).join('')}
      </div>
      <div class="formfactor-grid" style="margin-bottom:10px;">
        ${THEMES.map(([id, name, sub]) => `
          <button class="option-tile ${os.theme === id ? 'active' : ''}" data-theme="${id}">
            <div class="option-tile-title">${name}</div>
            <div class="option-tile-sub">${sub}</div>
          </button>
        `).join('')}
      </div>
      <div class="swatch-grid">
        ${ACCENTS.map((c) => `<button class="swatch ${os.accentColor === c ? 'active' : ''}" style="background:${c};" data-ocol="${c}"></button>`).join('')}
      </div>
    </div>

    <div class="inspector-group">
      <div class="inspector-title">탑재 시스템 앱 / 서비스</div>
      <div class="stack-sm">
        ${APPS.map(([k, label, note]) => `
          <label class="toggle-row">
            <span><strong>${label}</strong> <span class="card-note">· ${note}</span></span>
            <input type="checkbox" data-app="${k}" ${os.apps[k] ? 'checked' : ''} />
          </label>
        `).join('')}
      </div>
    </div>

    <div class="inspector-group">
      <div class="inspector-title">OS 성능 · RAM 오버헤드</div>
      <div class="stack-sm">
        <div>
          <div class="row-between" style="font-size:13.5px;margin-bottom:4px;"><span>UX 점수 (시스템 셀러 시너지)</span><strong class="tabular">${metrics.uxScore} / 100</strong></div>
          <div class="bar"><div class="bar-fill" style="width:${metrics.uxScore}%;background:var(--green);"></div></div>
        </div>
        <div>
          <div class="row-between" style="font-size:13.5px;margin-bottom:4px;"><span>개발자 친화도</span><strong class="tabular">${metrics.devFriendliness} / 100</strong></div>
          <div class="bar"><div class="bar-fill" style="width:${metrics.devFriendliness}%;background:var(--cyan);"></div></div>
        </div>
        <div>
          <div class="row-between" style="font-size:13.5px;margin-bottom:4px;"><span>RAM 점유율 (허용치 ${metrics.ramCapPct}%)</span><strong class="tabular ${metrics.overloaded ? 'text-red' : ''}">${metrics.ramOverheadPct}%</strong></div>
          <div class="bar"><div class="bar-fill" style="width:${Math.min(100, metrics.ramOverheadPct)}%;background:${metrics.overloaded ? 'var(--red)' : 'var(--amber)'};"></div></div>
        </div>
      </div>
    </div>
  `;

  const preview = container.querySelector('#os-2d-preview');
  renderOsCanvas(preview, state, 1.0);

  const syncOs = (rerender = true) => {
    renderOsCanvas(preview, state, 1.0);
    actions.onOsChanged(rerender);
  };

  container.querySelector('#os-name')?.addEventListener('change', (e) => { os.name = e.target.value.trim() || 'CustomOS'; e.target.value = os.name; syncOs(false); });
  container.querySelector('#os-slogan')?.addEventListener('change', (e) => { os.slogan = e.target.value.trim(); syncOs(false); });
  container.querySelector('#os-chime')?.addEventListener('change', (e) => { os.chimeType = e.target.value; playBootChime(os.chimeType); syncOs(); });
  container.querySelectorAll('[data-kernel]').forEach((b) => b.addEventListener('click', () => { os.kernel = b.dataset.kernel; syncOs(); }));
  container.querySelectorAll('[data-theme]').forEach((b) => b.addEventListener('click', () => { os.theme = b.dataset.theme; syncOs(); }));
  container.querySelectorAll('[data-ocol]').forEach((b) => b.addEventListener('click', () => { os.accentColor = b.dataset.ocol; syncOs(); }));
  container.querySelectorAll('[data-app]').forEach((cb) => cb.addEventListener('change', () => { os.apps[cb.dataset.app] = cb.checked; syncOs(); }));

  container.querySelector('#os-boot-btn')?.addEventListener('click', () => {
    playBootChime(os.chimeType);
    actions.triggerBootPreview();
  });
}
