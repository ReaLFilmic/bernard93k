// main.js — SILICON ERA Stage 1–5 부트스트랩, 탭 라우터, 공유 3D 뷰포트 마운트 & 시뮬레이션 클럭
import { formatMonth, getEraForMonth, TOTAL_MONTHS } from './data/consoles.js';
import { store, fmtMoney, fmtUnits, escapeHtml } from './engine/state.js';
import { computeHardwareMetrics, computeOsMetrics, stepMonth } from './engine/market.js';
import { getLibraryStats } from './engine/hybridGames.js';
import { archiveAndLaunchNextGeneration, simulateForwardMonths } from './engine/analytics.js';
import { applyTechLocks, newTechIn, yearOf } from './data/tech.js';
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

let currentTab = 'overview';
let simTimer = null;
let studio3d = null;
let studioInitialized = false;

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
  if (e.target === dom.modalRoot && !store.get().activeBid) closeModal();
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
  if (document.documentElement.dataset.era !== uiEra) {
    document.documentElement.dataset.era = uiEra;
    if (studio3d?.ready) studio3d.rebuildHardware(state);
  }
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
    const res = stepMonth(store.get());
    const fresh = store.get().monthIndex % 12 === 0 ? newTechIn(yearOf(store.get())) : [];
    if (fresh.length) toast(`${yearOf(store.get())}년 신기술 해금: ${fresh.join(', ')}`, 'good');
    updateHud();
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
    toast('1980년 1월 초기 상태로 리셋했습니다.', 'info');
  },
};

function renderActiveTab() {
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
    if (currentTab === 'overview') renderOverviewView(dom.tabContent, state, actions);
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

// Time controls
document.querySelectorAll('.speed-btn').forEach((btn) => {
  btn.addEventListener('click', () => setSpeed(Number(btn.dataset.speed)));
});
document.getElementById('btn-step-month')?.addEventListener('click', () => actions.stepOnce());
document.getElementById('btn-quick-save')?.addEventListener('click', () => actions.save());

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
  if (e.code === 'Space' && !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) {
    e.preventDefault();
    setSpeed(store.get().speed === 0 ? 1 : 0);
  }
});

// Bootstrap
const loaded = store.load();
updateHud();
renderActiveTab();
if (loaded) {
  toast(`저장된 진행 시점(${escapeHtml(formatMonth(store.get().monthIndex))})을 불러왔습니다.`, 'info');
}
