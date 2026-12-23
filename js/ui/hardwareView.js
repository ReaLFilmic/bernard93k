import { FORMS } from '../engine/market.js';
// hardwareView.js — Stage 2 3D 하드웨어 디자인 CAD 인스펙터
import { CPU_SPECS, GPU_SPECS, RAM_SPECS, MEDIA_SPECS, COOLING_SPECS, computeHardwareMetrics } from '../engine/market.js';
import { escapeHtml } from '../engine/state.js';

const FORM_FACTORS = [
  ['box', '클래식 박스', '균형형 데스크톱'],
  ['slim', '슬림 섀시', '콤팩트 거실형'],
  ['tower', '미니 타워', '수직 발열 최적화'],
  ['wedge', '웨지 디자인', '경사형 아이코닉'],
  ['handheld', '핸드헬드', '내장 스크린·휴대 (+6)'],
  ['monolith', '듀얼 모놀리스', '플래그십 (+5)'],
];

const MATERIALS = [
  ['woodgrain', '월넛 우드그레인', '1980s 레트로'],
  ['abs_matte', '매트 ABS', '저원가 경량'],
  ['aluminum', '브러시드 알루미늄', '프리미엄 메탈'],
  ['carbon', '카본 파이버', '하이테크 직조'],
  ['titanium', '티타늄 합금', '초고강도'],
  ['crystal', '스모크 크리스탈', '투명 쉘 에디션'],
];

const BODY_COLORS = ['#1f2430', '#d8dde6', '#6b1d28', '#143356', '#1e3528', '#3c2e21'];
const ACCENT_COLORS = ['#0a84ff', '#30d158', '#ff9f0a', '#ff453a', '#bf5af2', '#64d2ff'];

export function renderHardwareView(container, state, actions) {
  const hw = state.hardware;
  const metrics = computeHardwareMetrics(state);

  container.innerHTML = `
    <div class="inspector-group">
      <div class="inspector-title">콘솔 기본 정보</div>
      <div class="field">
        <label>플랫폼 이름</label>
        <input class="input" id="hw-name" value="${escapeHtml(hw.name)}" maxlength="24" />
      </div>
    </div>

    <div class="inspector-group">
      <div class="inspector-title">폼팩터 &amp; 실사 PBR 재질</div>
      <div class="formfactor-grid" style="margin-bottom:10px;">
        ${FORM_FACTORS.map(([id, name, sub]) => `
          <button class="option-tile ${hw.formFactor === id ? 'active' : ''}" data-ff="${id}">
            <div class="option-tile-title">${name}</div>
            <div class="option-tile-sub">${FORMS[id].note}</div>
          </button>
        `).join('')}
      </div>
      <div class="formfactor-grid">
        ${MATERIALS.map(([id, name, sub]) => `
          <button class="option-tile ${hw.material === id ? 'active' : ''}" data-mat="${id}">
            <div class="option-tile-title">${name}</div>
            <div class="option-tile-sub">${sub}</div>
          </button>
        `).join('')}
      </div>
    </div>

    <div class="inspector-group">
      <div class="inspector-title">컬러웨이 · LED 액센트</div>
      <div class="field" style="margin-bottom:8px;">
        <label>섀시 컬러</label>
        <div class="swatch-grid">
          ${BODY_COLORS.map((c) => `<button class="swatch ${hw.primaryColor === c ? 'active' : ''}" style="background:${c};" data-bcol="${c}" title="${c}"></button>`).join('')}
        </div>
      </div>
      <div class="field">
        <label>LED 스트립 액센트</label>
        <div class="swatch-grid">
          ${ACCENT_COLORS.map((c) => `<button class="swatch ${hw.accentColor === c ? 'active' : ''}" style="background:${c};" data-acol="${c}" title="${c}"></button>`).join('')}
        </div>
      </div>
    </div>

    <div class="inspector-group">
      <div class="inspector-title">치수 스케일 (CAD)</div>
      <div class="stack-sm">
        <div class="field">
          <label>가로 폭 <strong class="tabular">${Math.round(hw.width * 100)}%</strong></label>
          <input type="range" id="hw-w" min="0.7" max="1.35" step="0.05" value="${hw.width}" />
        </div>
        <div class="field">
          <label>높이 <strong class="tabular">${Math.round(hw.height * 100)}%</strong></label>
          <input type="range" id="hw-h" min="0.7" max="1.35" step="0.05" value="${hw.height}" />
        </div>
        <div class="field">
          <label>깊이 <strong class="tabular">${Math.round(hw.depth * 100)}%</strong></label>
          <input type="range" id="hw-d" min="0.7" max="1.35" step="0.05" value="${hw.depth}" />
        </div>
      </div>
    </div>

    <div class="inspector-group">
      <div class="inspector-title">하드웨어 아키텍처 &amp; 가격</div>
      <div class="stack-sm">
        <div class="field">
          <label>CPU <strong>${escapeHtml(metrics.cpu.label)}</strong></label>
          <input type="range" id="hw-cpu" min="1" max="${CPU_SPECS.length}" step="1" value="${hw.cpuTier}" />
        </div>
        <div class="field">
          <label>GPU <strong>${escapeHtml(metrics.gpu.label)}</strong></label>
          <input type="range" id="hw-gpu" min="1" max="${GPU_SPECS.length}" step="1" value="${hw.gpuTier}" />
        </div>
        <div class="field">
          <label>RAM <strong>${escapeHtml(metrics.ram.label)}</strong></label>
          <input type="range" id="hw-ram" min="1" max="${RAM_SPECS.length}" step="1" value="${hw.ramTier}" />
        </div>
        <div class="field">
          <label>미디어 <strong>${escapeHtml(metrics.media.label)}</strong></label>
          <input type="range" id="hw-media" min="1" max="${MEDIA_SPECS.length}" step="1" value="${hw.mediaTier}" />
        </div>
        <div class="field">
          <label>쿨링 <strong>${escapeHtml(metrics.cool.label)}</strong></label>
          <input type="range" id="hw-cool" min="1" max="${COOLING_SPECS.length}" step="1" value="${hw.coolingTier}" />
        </div>
        <div class="field">
          <label>판매가 <strong class="tabular">$${hw.msrp}</strong></label>
          <input type="range" id="hw-msrp" min="99" max="799" step="10" value="${hw.msrp}" />
        </div>
        <label class="toggle-row">
          <span>기본 컨트롤러 동봉 (+$14 원가)</span>
          <input type="checkbox" id="hw-ctrl" ${hw.controllerIncluded ? 'checked' : ''} />
        </label>
      </div>
    </div>

    <div class="inspector-group">
      <div class="inspector-title">원가 · 균형 진단</div>
      <div class="card" style="padding:12px;">
        <div class="row-between" style="font-size:13.5px;margin-bottom:5px;">
          <span>제조원가</span><strong class="tabular">$${metrics.bom}</strong>
        </div>
        <div class="row-between" style="font-size:13.5px;margin-bottom:5px;">
          <span>대당 마진 (할인 반영)</span>
          <strong class="tabular ${metrics.unitMargin >= 0 ? 'text-green' : 'text-red'}">$${metrics.unitMargin}</strong>
        </div>
        <div class="row-between" style="font-size:13.5px;margin-bottom:5px;">
          <span>성능 / 시대 요구치</span>
          <strong class="tabular">${metrics.powerScore} / ${metrics.eraRequiredPower}</strong>
        </div>
        <div class="row-between" style="font-size:13.5px;">
          <span>열 상태</span>
          <strong class="${metrics.thermalStatus === '양호' ? 'text-green' : metrics.thermalStatus === '주의' ? 'text-amber' : 'text-red'}">${metrics.thermalStatus} (여유 ${metrics.thermalHeadroom})</strong>
        </div>
        ${metrics.bottleneckNotes.length ? `
          <div style="margin-top:8px;padding-top:8px;border-top:1px solid var(--border-subtle);color:var(--amber);font-size:13px;">
            ${metrics.bottleneckNotes.map((n) => `• ${escapeHtml(n)}`).join('<br/>')}
          </div>
        ` : `<div style="margin-top:8px;color:var(--green);font-size:13px;">• 병목 없음 — 균형 잡힌 하드웨어 설계입니다.</div>`}
      </div>
    </div>
  `;

  const applyHw = (fn) => {
    fn();
    actions.onHardwareChanged(true);
  };
  const applyHwLive = (fn, labelEl, getText) => {
    fn();
    if (labelEl) labelEl.textContent = getText();
    actions.onHardwareChanged(false);
  };

  container.querySelector('#hw-name')?.addEventListener('change', (e) => {
    hw.name = e.target.value.trim() || 'CONSOLE';
    e.target.value = hw.name;
    actions.onHardwareChanged(false);
  });
  container.querySelectorAll('[data-ff]').forEach((btn) => btn.addEventListener('click', () => applyHw(() => { hw.formFactor = btn.dataset.ff; })));
  container.querySelectorAll('[data-mat]').forEach((btn) => btn.addEventListener('click', () => applyHw(() => { hw.material = btn.dataset.mat; })));
  container.querySelectorAll('[data-bcol]').forEach((btn) => btn.addEventListener('click', () => applyHw(() => { hw.primaryColor = btn.dataset.bcol; })));
  container.querySelectorAll('[data-acol]').forEach((btn) => btn.addEventListener('click', () => applyHw(() => { hw.accentColor = btn.dataset.acol; })));

  const bindRange = (sel, key, labelFmt) => {
    const el = container.querySelector(sel);
    if (!el) return;
    const lbl = el.closest('.field')?.querySelector('label strong');
    el.addEventListener('input', (e) => applyHwLive(() => { hw[key] = Number(e.target.value); }, lbl, () => labelFmt(computeHardwareMetrics(state))));
    el.addEventListener('change', () => actions.onHardwareChanged(true));
  };
  bindRange('#hw-w', 'width', () => `${Math.round(hw.width * 100)}%`);
  bindRange('#hw-h', 'height', () => `${Math.round(hw.height * 100)}%`);
  bindRange('#hw-d', 'depth', () => `${Math.round(hw.depth * 100)}%`);
  bindRange('#hw-cpu', 'cpuTier', (m) => m.cpu.label);
  bindRange('#hw-gpu', 'gpuTier', (m) => m.gpu.label);
  bindRange('#hw-ram', 'ramTier', (m) => m.ram.label);
  bindRange('#hw-media', 'mediaTier', (m) => m.media.label);
  bindRange('#hw-cool', 'coolingTier', (m) => m.cool.label);
  bindRange('#hw-msrp', 'msrp', () => `$${hw.msrp}`);
  container.querySelector('#hw-ctrl')?.addEventListener('change', (e) => applyHw(() => { hw.controllerIncluded = e.target.checked; }));
}
