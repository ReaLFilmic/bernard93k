// 시대별 기술 해금 연도
export const UNLOCK = {
  cpu: [1980, 1987, 1993, 2001, 2013, 2020], gpu: [1980, 1989, 1994, 2005, 2018, 2023], ram: [1980, 1988, 1996, 2005, 2019, 2023],
  media: [1980, 1991, 2000, 2006, 2020], cool: [1980, 1988, 1998, 2006],
  ff: { box: 1980, wedge: 1982, handheld: 1989, slim: 1993, tower: 1999, monolith: 2020 },
  mat: { woodgrain: 1980, abs_matte: 1980, aluminum: 1998, crystal: 1998, carbon: 2006, titanium: 2013 },
  kernel: { baremetal: 1980, rtos: 1990, microkernel: 2000, posix: 2006 },
  theme: { retro_crt: 1980, pixel_deck: 1988, aqua_3d: 2000, metro_tile: 2010, glass_minimal: 2017, spatial_ui: 2023 },
  chime: { retro_synth: 1980, warm_pad: 1990, crystalline: 2000, cyber_pulse: 2010 },
  app: { voice: 2002, store: 2005, trophies: 2005, cloud: 2010, modHub: 2012, capture: 2013, streaming: 2013 },
};
const TIERS = ['cpu', 'gpu', 'ram', 'media', 'cool'];
const HW = { cpu: 'cpuTier', gpu: 'gpuTier', ram: 'ramTier', media: 'mediaTier', cool: 'coolingTier' };
export const yearOf = (state) => 1980 + Math.floor(state.monthIndex / 12);
const maxTier = (k, y) => UNLOCK[k].filter((u) => u <= y).length;

/** 현재 연도에 없는 기술은 가능한 값으로 되돌림 (옛 세이브·세대교체 대비) */
export function sanitizeTech(state) {
  const y = yearOf(state), hw = state.hardware, os = state.os;
  for (const k of TIERS) hw[HW[k]] = Math.min(hw[HW[k]] || 1, maxTier(k, y));
  const fix = (obj, key, table) => { if (!(table[obj[key]] <= y)) obj[key] = Object.keys(table)[0]; };
  fix(hw, 'formFactor', UNLOCK.ff); fix(hw, 'material', UNLOCK.mat);
  fix(os, 'kernel', UNLOCK.kernel); fix(os, 'theme', UNLOCK.theme); fix(os, 'chimeType', UNLOCK.chime);
  for (const a in os.apps) if (UNLOCK.app[a] > y) os.apps[a] = false;
  return state;
}

/** 화면(인스펙터·세대교체 창)의 잠긴 선택지를 비활성화 */
export function applyTechLocks(root, state) {
  const y = yearOf(state);
  const lock = (el, note) => { el.disabled = true; el.style.opacity = '0.4'; el.style.cursor = 'not-allowed'; if (note) note.append(` 🔒${el.dataset.year}`); };
  for (const [attr, table] of [['ff', UNLOCK.ff], ['mat', UNLOCK.mat], ['kernel', UNLOCK.kernel], ['theme', UNLOCK.theme], ['app', UNLOCK.app]]) {
    root.querySelectorAll(`[data-${attr}]`).forEach((el) => {
      const u = table[el.dataset[attr]];
      if (u > y) { el.dataset.year = u; lock(el, attr === 'app' ? el.parentElement : el); }
    });
  }
  for (const [sel, table] of [['#os-chime', UNLOCK.chime], ['#ng-ff', UNLOCK.ff], ['#ng-mat', UNLOCK.mat]]) {
    const el = root.querySelector(sel);
    if (!el) continue;
    for (const o of el.options) if (table[o.value] > y) { o.disabled = true; o.text += ` 🔒${table[o.value]}`; }
    if (el.selectedOptions[0]?.disabled) el.value = [...el.options].find((o) => !o.disabled).value;
    if (sel !== '#os-chime') el.dispatchEvent(new Event('change', { bubbles: true }));
  }
  for (const k of TIERS) {
    for (const el of root.querySelectorAll(`#hw-${k}, #ng-${k}`)) {
      const max = maxTier(k, y), next = UNLOCK[k][max];
      el.max = max;
      el.disabled = max === 1;
      if (next) el.insertAdjacentHTML('afterend', `<div class="card-note">🔒 다음 단계 ${next}년 해금</div>`);
      if (el.id.startsWith('ng-')) el.dispatchEvent(new Event('input', { bubbles: true }));
    }
  }
}

const NAMES = { cpu: 'CPU', gpu: 'GPU', ram: 'RAM', media: '저장매체', cool: '쿨링', ff: '폼팩터', mat: '소재', kernel: '커널', theme: 'OS 테마', chime: '부트음', app: 'OS 기능' };
export function newTechIn(year) {
  return Object.entries(UNLOCK).filter(([, t]) => Object.values(t).includes(year)).map(([k]) => NAMES[k]);
}
