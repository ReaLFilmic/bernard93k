// main.js — SILICON ERA Stage 1–5 부트스트랩, 탭 라우터, 공유 3D 뷰포트 마운트 & 시뮬레이션 클럭
import { formatMonth, getEraForMonth, TOTAL_MONTHS } from './data/consoles.js';
import { store, fmtMoney, fmtUnits, escapeHtml } from './engine/state.js';
import { computeHardwareMetrics, computeOsMetrics, stepMonth } from './engine/market.js';
import { getLibraryStats } from './engine/hybridGames.js';
import { archiveAndLaunchNextGeneration, simulateForwardMonths } from './engine/analytics.js';
import { applyTechLocks, newTechIn, yearOf } from './data/tech.js';
import { getAdvice, getGoals } from './engine/guide.js';
import { Hardware3DStudio } from './studio/hardware3d.js';
import { renderOverviewView } from './ui/overviewView.js';
import { renderHardwareView } from './ui/hardwareView.js';
import { renderOsView } from './ui/osView.js';
import { renderLibraryView } from './ui/libraryView.js';
import { renderContractsView } from './ui/contractsView.js';
import { renderMarketingView } from './ui/marketingView.js';
import { renderAnalyticsView } from './ui/analyticsView.js';
import { renderHallOfFameView } from './ui/hallOfFameView.js';
import { renderArchiveView } from './ui/archiveView.js';
import { renderQaView } from './ui/qaView.js';

import { renderRankView } from './ui/devView.js';
import { renderCompanyView } from './ui/companyView.js';

let currentTab = 'dev';
let simTimer = null;
let studio3d = null;
let studioInitialized = false;
let hardwareEra = null;
let lastGuideHtml = '';

const UI_KEY = 'silicon_era_ui';
const HELP_KEY = 'silicon_era_help_seen';
const UI_THEMES = { light: '밝게', dark: '어둡게', retro: '시대별 레트로' };
const readPref = (key) => { try { return localStorage.getItem(key); } catch { return null; } };
const writePref = (key, value) => { try { localStorage.setItem(key, value); } catch { /* 저장 못 해도 게임은 진행 */ } };
let uiTheme = UI_THEMES[readPref(UI_KEY)] ? readPref(UI_KEY) : 'light';

const dom = {
  hudDate: document.getElementById('hud-date'),
  hudMonthIdx: document.getElementById('hud-month-index'),
  hudEra: document.getElementById('hud-era'),
  hudCash: document.getElementById('hud-cash'),
  hudShare: document.getElementById('hud-share'),
  hudInstall: document.getElementById('hud-install'),
  hudHype: document.getElementById('hud-hype'),
  sbConsole: document.getElementById('sidebar-console-name'),
  sbOs: document.getElementById('sidebar-os-name'),
  sbGen: document.getElementById('sidebar-gen-label'),
  sbHw: document.getElementById('sidebar-hw-power'),
  sbUx: document.getElementById('sidebar-os-ux'),
  sbLib: document.getElementById('sidebar-lib-count'),
  studioHost: document.getElementById('shared-studio-host'),
  studioInspector: document.getElementById('studio-inspector'),
  tabContent: document.getElementById('tab-content'),
  vpMode: document.getElementById('viewport-mode-label'),
  vpChip: document.getElementById('viewport-spec-chip'),
  vpBom: document.getElementById('vp-bom'),
  vpMsrp: document.getElementById('vp-msrp'),
  vpPower: document.getElementById('vp-power'),
  vpHeat: document.getElementById('vp-heat'),
  vpOsRam: document.getElementById('vp-os-ram'),
  modalRoot: document.getElementById('modal-root'),
  modalPanel: document.getElementById('modal-panel'),
  toastRoot: document.getElementById('toast-root'),
};

function toast(msg, kind = 'info') {
  const el = document.createElement('div');
  el.className = `toast ${kind}`;
  el.textContent = msg;
  dom.toastRoot.appendChild(el);
  setTimeout(() => el.remove(), 3600);
}

function openModal(html) {
  dom.modalPanel.innerHTML = html;
  dom.modalRoot.classList.remove('hidden');
  queueMicrotask(() => applyTechLocks(dom.modalPanel, store.get()));
  dom.modalPanel.querySelectorAll('[data-close-modal]').forEach((b) => b.addEventListener('click', closeModal));
}

function closeModal() {
  dom.modalRoot.classList.add('hidden');
  dom.modalPanel.innerHTML = '';
}

dom.modalRoot.addEventListener('click', (e) => {
  // 입찰 중에는 바깥 클릭으로 닫지 않음 (닫으면 시간이 멈춘 채 남음)
  if (e.target === dom.modalRoot && !store.get().activeBid && store.get().companyName) closeModal();
});

function showHardware(root, state, a) {
  renderHardwareView(root, state, a);
  applyTechLocks(root, state);
}
function showOs(root, state, a) {
  renderOsView(root, state, a);
  applyTechLocks(root, state);
}

function updateHud() {
  const state = store.get();
  const uiEra = ['80', '90', '00', '10', '20'][Math.min(4, Math.floor(state.monthIndex / 120))];
  if (hardwareEra !== uiEra) {
    hardwareEra = uiEra;
    if (studio3d?.ready) studio3d.rebuildHardware(state);
  }
  const root = document.documentElement;
  root.dataset.ui = uiTheme;
  if (uiTheme === 'retro') root.dataset.era = uiEra;
  else delete root.dataset.era;
  document.getElementById('btn-theme').textContent = `화면: ${UI_THEMES[uiTheme]}`;
  const era = getEraForMonth(state.monthIndex);
  const hw = computeHardwareMetrics(state);
  const os = computeOsMetrics(state);
  const lib = getLibraryStats(state);

  dom.hudDate.textContent = formatMonth(state.monthIndex);
  dom.hudMonthIdx.textContent = `M${String(state.monthIndex + 1).padStart(3, '0')} / ${TOTAL_MONTHS}`;
  dom.hudEra.textContent = era.name;
  dom.hudCash.textContent = fmtMoney(state.cashM);
  dom.hudCash.className = `kpi-value tabular ${state.cashM >= 0 ? '' : 'text-red'}`;
  dom.hudShare.textContent = `${state.lastMarketShare.toFixed(1)}%`;
  dom.hudInstall.textContent = fmtUnits(state.installBase);
  dom.hudHype.textContent = `${Math.round(state.hype)} / ${Math.round(state.overhypeRisk)}%`;

  if (dom.sbGen) dom.sbGen.textContent = `현재 플랫폼 · GEN ${state.currentGeneration || 1}`;
  document.querySelector('.brand-title').textContent = state.companyName || 'SILICON ERA';
  if (dom.sbGen) dom.sbGen.textContent = `${state.launched ? '판매 중' : state.consoleDev == null ? '개발 전 · 미출시' : '개발 중 · 미출시'} · GEN ${state.currentGeneration || 1}`;
  dom.sbConsole.textContent = state.hardware.name;
  dom.sbOs.textContent = state.os.name;
  dom.sbHw.textContent = hw.powerScore;
  dom.sbUx.textContent = os.uxScore;
  dom.sbLib.textContent = lib.releasedCount;

  dom.vpChip.textContent = `G${state.currentGeneration || 1} · ${state.hardware.formFactor.toUpperCase()} · $${hw.effectivePrice}`;
  dom.vpBom.textContent = `$${hw.bom}`;
  dom.vpMsrp.textContent = `$${hw.effectivePrice}`;
  dom.vpPower.textContent = hw.powerScore;
  dom.vpHeat.textContent = hw.thermalStatus;
  dom.vpHeat.className = hw.thermalStatus === '양호' ? 'text-green' : hw.thermalStatus === '주의' ? 'text-amber' : 'text-red';
  dom.vpOsRam.textContent = `${os.ramOverheadPct}%`;
  renderGuide(state);
}

function renderGuide(state) {
  const bar = document.getElementById('guide-bar');
  const advice = getAdvice(state);
  const goals = getGoals(state);
  const next = goals.find((g) => !g.done);
  const html = `
    <span class="guide-tag">지금 할 일</span>
    <div class="guide-text"><strong>${escapeHtml(advice.title)}</strong><span>${escapeHtml(advice.detail)}</span></div>
    <button class="guide-goal" id="guide-goal">목표 ${goals.filter((g) => g.done).length}/${goals.length}${next ? ` · 다음: ${escapeHtml(next.label)}` : ' · 전부 달성!'}</button>
    <button class="btn btn-primary" id="guide-act">${escapeHtml(advice.action.label)}</button>`;
  bar.className = `guide-bar ${advice.tone}`;
  // 내용이 같으면 다시 그리지 않음 (자동 진행 중에도 버튼 클릭이 씹히지 않게)
  if (html !== lastGuideHtml) {
    lastGuideHtml = html;
    bar.innerHTML = html;
  }
}

function followAdvice() {
  const state = store.get();
  const { action } = getAdvice(state);
  if (action.type === 'tab') switchTab(action.tab);
  else if (action.type === 'step') actions.stepOnce();
  else if (action.type === 'price') {
    state.hardware.msrp = action.value;
    actions.onHardwareChanged(false);
    renderActiveTab();
    toast(`판매가를 $${action.value}로 바꿨어.`, 'good');
  } else if (action.type === 'grant') {
    state.devGrantM = action.value;
    actions.onStateChanged();
    toast(`개발 지원금을 $${action.value}M로 줄였어.`, 'good');
  }
}

function openSetup() {
  setSpeed(0);
  openModal(`<div class="co"><h2>🏢 게임기 회사 창업</h2><p>1980년 1월. 아직 만든 게임기는 없어.</p>
    <h3>회사 이름</h3><input class="input" id="su-co" maxlength="20" placeholder="예: 별빛전자">
    <h3>첫 게임기 이름</h3><input class="input" id="su-con" maxlength="24" placeholder="비우면 회사 이름 + ONE">
    <p><button class="go" id="su-go">창업하기</button></p></div>`);
  dom.modalPanel.querySelector('#su-go').onclick = () => {
    const s = store.get();
    const name = dom.modalPanel.querySelector('#su-co').value.trim();
    if (!name) return toast('회사 이름을 적어줘.', 'bad');
    s.companyName = name;
    s.hardware.name = dom.modalPanel.querySelector('#su-con').value.trim() || `${name} ONE`;
    if (!s.monthIndex) s.events = [];
    store.pushEvent(`${name} 창업!`);
    closeModal();
    actions.onStateChanged();
    if (studio3d?.ready) studio3d.rebuildHardware(s);
  };
}

function openHelp() {
  setSpeed(0);
  const goals = getGoals(store.get());
  openModal(`
    <div class="help">
      <h2>게임 방법</h2>
      <p>너는 <strong>게임기(콘솔) 회사 사장</strong>이야. 1980년부터 2026년까지 게임기를 만들어 팔면서 시장 점유율을 키우면 돼.</p>
      <h3>이것만 반복하면 돼</h3>
      <ol>
        <li><strong>팔아서 남는지 확인</strong> — 판매가가 제조원가보다 비싸야 해. (예: 원가 $108이면 $149쯤)</li>
        <li><strong>시간 흘리기</strong> — 위의 <em>▶ 느리게</em> 버튼(또는 스페이스바). 멈추려면 <em>⏸ 정지</em>.</li>
        <li><strong>돈이 모이면 투자</strong> — 광고 → 독점 계약 → 게임 회사 인수 → 새 부품으로 성능 올리기</li>
      </ol>
      <p>뭘 할지 모르겠으면 화면 위쪽 <strong>'지금 할 일'</strong> 버튼만 눌러도 진행돼.</p>
      <h3>단어 뜻</h3>
      <dl>
        <dt>제조원가</dt><dd>게임기 한 대 만드는 데 드는 돈</dd>
        <dt>판매가</dt><dd>손님에게 받는 돈 (본체 설계 화면에서 조절)</dd>
        <dt>시장 점유율</dt><dd>이번 달 팔린 게임기 중 내 것의 비율</dd>
        <dt>기대감</dt><dd>높으면 잘 팔리지만, 성능보다 너무 높으면 '과장위험'이 쌓여 역풍을 맞아</dd>
        <dt>독점 계약</dt><dd>돈을 주고 어떤 게임을 내 게임기에서 먼저, 또는 거기서만 나오게 하기</dd>
        <dt>인수</dt><dd>게임 회사를 사서 그 회사 게임을 전부 내 것으로 만들기</dd>
      </dl>
      <h3>목표</h3>
      <ul class="goal-list">${goals.map((g) => `<li class="${g.done ? 'done' : ''}">${g.done ? '✔' : '○'} ${escapeHtml(g.label)}</li>`).join('')}</ul>
      <div style="text-align:right;"><button class="btn btn-primary" data-close-modal>알겠어, 시작할게</button></div>
    </div>`);
}

async function ensureStudio3D() {
  if (!studio3d) {
    studio3d = new Hardware3DStudio(
      document.getElementById('three-canvas-container'),
      document.getElementById('three-fallback')
    );
  }
  if (!studioInitialized) {
    studioInitialized = true;
    await studio3d.init(store.get());
  } else {
    requestAnimationFrame(() => studio3d.resize());
  }
}

const actions = {
  switchTab,
  toast,
  openModal,
  closeModal,
  logEvent(text, kind = 'info') {
    store.pushEvent(text, kind);
  },
  stepOnce() {
    const prevCash = store.get().cashM;
    const res = stepMonth(store.get());
    const fresh = store.get().monthIndex % 12 === 0 ? newTechIn(yearOf(store.get())) : [];
    if (fresh.length) toast(`${yearOf(store.get())}년 신기술 해금: ${fresh.join(', ')}`, 'good');
    updateHud();
    if (prevCash >= 0 && store.get().cashM < 0 && store.get().speed > 0) {
      setSpeed(0);
      toast('현금이 바닥나서 시간을 멈췄어. 위의 안내를 확인해.', 'bad');
    }
    if (res.done) {
      setSpeed(0);
      toast(res.message, 'good');
    }
    if (studio3d?.ready) studio3d.refreshOsTexture(store.get(), 1.0);
    renderActiveTab();
  },
  simulateMonths(count) {
    setSpeed(0);
    const res = simulateForwardMonths(store.get(), count);
    store.save();
    updateHud();
    if (studio3d?.ready) studio3d.refreshOsTexture(store.get(), 1.0);
    renderActiveTab();
    if (res.stoppedReason) {
      toast(`${res.stepped}개월 진행 후 중지: ${res.stoppedReason}`, 'warn');
    } else {
      toast(`${res.stepped}개월 고속 시뮬레이션 완료 → ${formatMonth(store.get().monthIndex)}`, 'good');
    }
  },
  launchNextGeneration(cfg) {
    const res = archiveAndLaunchNextGeneration(store.get(), cfg);
    if (!res.ok) {
      toast(res.message, 'bad');
      return res;
    }
    Object.assign(store.get(), { launched: false, consoleDev: null });
    store.save();
    updateHud();
    if (studio3d?.ready) studio3d.rebuildHardware(store.get());
    renderActiveTab();
    toast(res.message, 'good');
    return res;
  },
  onSoftStateChanged() {
    store.save();
    updateHud();
  },
  onStateChanged() {
    store.save();
    updateHud();
    if (studio3d?.ready) studio3d.refreshOsTexture(store.get(), 1.0);
    if (currentTab !== 'hardware' && currentTab !== 'os') renderActiveTab();
  },
  onHardwareChanged(rerender = true) {
    store.save();
    updateHud();
    if (studio3d?.ready) studio3d.rebuildHardware(store.get());
    if (rerender) showHardware(dom.studioInspector, store.get(), actions);
  },
  onOsChanged(rerender = true) {
    store.save();
    updateHud();
    if (studio3d?.ready) studio3d.refreshOsTexture(store.get(), 1.0);
    if (rerender) showOs(dom.studioInspector, store.get(), actions);
  },
  triggerBootPreview() {
    if (studio3d?.ready) {
      studio3d.setCameraPreset('screen');
      studio3d.triggerBootPreview(store.get());
      toast('3D 모니터에서 부팅 시퀀스를 재생합니다.', 'info');
    } else {
      toast('오프라인 모드에서는 부트 사운드만 재생됩니다.', 'warn');
    }
  },
  save() {
    const ok = store.save();
    toast(ok ? '브라우저(localStorage)에 저장했습니다.' : '저장 실패', ok ? 'good' : 'bad');
  },
  exportJson() {
    const blob = new Blob([store.exportJson()], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `silicon_era_save_G${store.get().currentGeneration || 1}_M${store.get().monthIndex + 1}.json`;
    a.click();
    toast('세이브 JSON 파일을 내보냈습니다.', 'good');
  },
  importJson(text) {
    try {
      store.importJson(text);
      updateHud();
      if (studio3d?.ready) studio3d.rebuildHardware(store.get());
      renderActiveTab();
      toast('세이브 JSON을 성공적으로 불러왔습니다.', 'good');
    } catch (e) {
      toast(e.message || 'JSON 불러오기 실패', 'bad');
    }
  },
  reset() {
    setSpeed(0);
    store.reset();
    updateHud();
    if (studio3d?.ready) studio3d.rebuildHardware(store.get());
    renderActiveTab();
    openSetup();
  },
};

function renderActiveTab() {
  document.getElementById('guide-bar').style.display = currentTab === 'dev' ? 'none' : '';
  const state = store.get();
  const isStudio = currentTab === 'hardware' || currentTab === 'os';

  if (isStudio) {
    dom.studioHost.classList.remove('hidden');
    dom.tabContent.classList.add('hidden');
    dom.vpMode.textContent = currentTab === 'hardware' ? '3D HARDWARE CAD' : 'LIVE OS DISPLAY';
    ensureStudio3D();
    if (currentTab === 'hardware') showHardware(dom.studioInspector, state, actions);
    else showOs(dom.studioInspector, state, actions);
  } else {
    dom.studioHost.classList.add('hidden');
    dom.tabContent.classList.remove('hidden');
    if (currentTab === 'dev') renderCompanyView(dom.tabContent, state, actions);
    else if (currentTab === 'rank') renderRankView(dom.tabContent, state);
    else if (currentTab === 'overview') renderOverviewView(dom.tabContent, state, actions);
    else if (currentTab === 'library') renderLibraryView(dom.tabContent, state, actions);
    else if (currentTab === 'contracts') renderContractsView(dom.tabContent, state, actions);
    else if (currentTab === 'marketing') renderMarketingView(dom.tabContent, state, actions);
    else if (currentTab === 'analytics') renderAnalyticsView(dom.tabContent, state, actions);
    else if (currentTab === 'halloffame') renderHallOfFameView(dom.tabContent, state, actions);
    else if (currentTab === 'archive') renderArchiveView(dom.tabContent, state, actions);
    else if (currentTab === 'qa') renderQaView(dom.tabContent, state, actions);
  }
}

function switchTab(tab) {
  currentTab = tab;
  document.querySelectorAll('.nav-item').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.tab === tab);
  });
  renderActiveTab();
}

function setSpeed(speed) {
  store.get().speed = speed;
  if (simTimer) {
    clearInterval(simTimer);
    simTimer = null;
  }
  document.querySelectorAll('.speed-btn').forEach((b) => {
    b.classList.toggle('active', Number(b.dataset.speed) === speed);
  });
  const intervalMap = { 1: 1800, 2: 900, 5: 320 };
  if (intervalMap[speed]) {
    simTimer = setInterval(() => {
      if (store.get().activeBid) {
        // 입찰 중에는 시간 정지 — 창이 안 보이면 계약 탭에서 다시 띄움
        if (dom.modalRoot.classList.contains('hidden')) switchTab('contracts');
        return;
      }
      actions.stepOnce();
    }, intervalMap[speed]);
  }
}

// Navigation bindings
document.querySelectorAll('.nav-item').forEach((btn) => {
  btn.addEventListener('click', () => switchTab(btn.dataset.tab));
});

// 사이드바: 기본 3개만, 나머지는 더보기
const side = document.querySelector('.sidebar');
side.querySelectorAll('.nav-item').forEach((b) => {
  b.classList.toggle('active', b.dataset.tab === currentTab);
  if (!['dev', 'hardware', 'rank'].includes(b.dataset.tab)) b.classList.add('adv-item');
});
const more = document.createElement('button');
more.className = 'nav-item';
more.innerHTML = '<span class="nav-badge">⋯</span><span class="nav-label">더보기</span>';
more.onclick = () => side.classList.toggle('adv');
side.insertBefore(more, side.querySelector('.sidebar-footer'));

// Time controls
document.querySelectorAll('.speed-btn').forEach((btn) => {
  btn.addEventListener('click', () => setSpeed(Number(btn.dataset.speed)));
});
document.getElementById('btn-step-month')?.addEventListener('click', () => actions.stepOnce());
document.getElementById('btn-quick-save')?.addEventListener('click', () => actions.save());

// 안내 바 · 게임 방법 · 화면 색
document.getElementById('guide-bar').addEventListener('click', (e) => {
  if (e.target.closest('#guide-act')) followAdvice();
  else if (e.target.closest('#guide-goal')) openHelp();
});
document.getElementById('btn-help').addEventListener('click', openHelp);
document.getElementById('btn-theme').addEventListener('click', () => {
  const keys = Object.keys(UI_THEMES);
  uiTheme = keys[(keys.indexOf(uiTheme) + 1) % keys.length];
  writePref(UI_KEY, uiTheme);
  updateHud();
});

// Camera presets & turntable
document.querySelectorAll('[data-cam]').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('[data-cam]').forEach((x) => x.classList.toggle('active', x === btn));
    studio3d?.setCameraPreset(btn.dataset.cam);
  });
});

let turntableOn = false;
document.getElementById('btn-toggle-turntable')?.addEventListener('click', (e) => {
  turntableOn = !turntableOn;
  e.target.classList.toggle('active', turntableOn);
  studio3d?.setTurntable(turntableOn);
});

// Spacebar pause/play toggle (ignore when typing in inputs)
window.addEventListener('keydown', (e) => {
  if (e.code === 'Space' && store.get().companyName && !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) {
    e.preventDefault();
    setSpeed(store.get().speed === 0 ? 1 : 0);
  }
});

// Bootstrap
const loaded = store.load();
store.get().speed = 0;
updateHud();
renderActiveTab();
if (!readPref(HELP_KEY)) {
  writePref(HELP_KEY, '1');
}
if (loaded) {
  toast(`저장된 진행 시점(${escapeHtml(formatMonth(store.get().monthIndex))})을 불러왔습니다.`, 'info');
}

if (!store.get().companyName) openSetup();
