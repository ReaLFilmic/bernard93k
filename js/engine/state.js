// state.js — 중앙 상태 관리 Store + Safe Formatting + LocalStorage/JSON Persistence (Stage 5 확장)
import { SEED_GAMES, mergeSeed } from '../data/games.js';
import { sanitizeTech } from '../data/tech.js';
import { STUDIOS } from '../data/studios.js';
import { TOTAL_MONTHS, formatMonth, getEraForMonth } from '../data/consoles.js';

export const STORAGE_KEY = 'silicon_era_stage5_save_v1';
export const LEGACY_STORAGE_KEYS = ['silicon_era_stage4_save_v1'];

export function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

export function escapeHtml(str) {
  return String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function fmtMoney(millions) {
  const n = Number(millions) || 0;
  const sign = n < 0 ? '-' : '';
  const abs = Math.abs(n);
  if (abs >= 1000) return `${sign}$${(abs / 1000).toFixed(2)}B`;
  return `${sign}$${abs.toFixed(abs >= 100 ? 1 : 2)}M`;
}

export function fmtUnits(units) {
  const n = Math.round(Number(units) || 0);
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 10_000) return `${(n / 1_000).toFixed(1)}K`;
  return n.toLocaleString('ko-KR');
}

export function createInitialState() {
  const era0 = getEraForMonth(0);
  return {
    version: 5,
    monthIndex: 0, // 0 = 1980년 1월, 563 = 2026년 12월
    speed: 0,
    cashM: 12.0,
    brand: 38,
    hype: 24,
    overhypeRisk: 0,
    backlashMonths: 0,
    installBase: 0,
    lastMonthUnits: 0,
    lastMonthRevenueM: 0,
    lastMonthProfitM: 0,
    lastMarketShare: 0,
    bundleDiscountPct: 0, // 0..25%
    devGrantM: 0.4, // 월간 개발자 지원금

    // Stage 5: Console Generation Tracking
    currentGeneration: 1,
    genStartMonth: 0,
    genPeakShare: 0,
    genPeakMonthlyUnits: 0,
    genInstallBase: 0,
    genRevenueM: 0,
    genProfitM: 0,
    genTopGameId: null,
    genTopGameTitle: null,
    genTopGameUnits: 0,
    generations: [], // archived retired console generation snapshots

    launched: false,
    consoleDev: null,
    devGames: [],
    staff: [],
    engines: [],

    hardware: {
      name: 'AURA ONE',
      formFactor: 'box', // box | slim | tower | wedge | handheld | monolith
      material: 'woodgrain', // woodgrain | abs_matte | aluminum | carbon | titanium | crystal
      primaryColor: '#1f2430',
      accentColor: '#0a84ff',
      width: 1.0,
      height: 1.0,
      depth: 1.0,
      cpuTier: 1, // 1..6
      gpuTier: 1, // 1..6
      ramTier: 1, // 1..6
      mediaTier: 1, // 1..5 (Cartridge -> CD -> DVD -> Blu-ray -> NVMe)
      coolingTier: 1, // 1..4
      msrp: 199,
      controllerIncluded: true,
      backwardCompat: false,
    },

    os: {
      name: 'AuraOS 1.0',
      slogan: 'Designed for Pure Play',
      kernel: 'baremetal', // baremetal | rtos | microkernel | posix
      theme: 'retro_crt', // retro_crt | pixel_deck | aqua_3d | metro_tile | glass_minimal | spatial_ui
      accentColor: '#0a84ff',
      chimeType: 'retro_synth', // retro_synth | crystalline | warm_pad | cyber_pulse
      apps: {
        store: false,
        trophies: false,
        voice: false,
        capture: false,
        cloud: false,
        streaming: false,
        modHub: false,
      },
    },

    games: SEED_GAMES.map((g) => ({ ...g })),
    studios: STUDIOS.map((s) => ({
      ...s,
      acquired: false,
      acquiredByRival: null,
      acquiredMonth: null,
      relationship: s.affinity,
      activeContracts: 0,
    })),

    activeCampaigns: [], // { id, channelId, name, targetGameId, startMonth, endMonth, duration, reach, hypePerMonth, costM, overhypeRisk }
    activeBid: null, // live M&A bidding war object

    // Stage 5: Cumulative Per-Game Contribution Tracking
    gameBoostLog: {}, // { [gameId]: { totalBoostUnits, peakMonthlyUnits, activeMonths, revenueContribM } }

    history: [
      {
        monthIndex: 0,
        eraId: era0.id,
        share: 0,
        units: 0,
        revenueM: 0,
        hwRevenueM: 0,
        royaltyRevenueM: 0,
        firstPartyRevenueM: 0,
        profitM: 0,
        boostUnits: 0,
        cashM: 12.0,
        hype: 24,
        overhypeRisk: 0,
        installBase: 0,
        brand: 38,
        generation: 1,
        consoleName: 'AURA ONE',
        dominantGenre: era0.trendGenres[0] || '아케이드',
      },
    ],

    events: [
      {
        monthIndex: 0,
        date: formatMonth(0),
        kind: 'info',
        text: 'SILICON ERA 시작 — 1980년 1월, AURA ONE (Gen 1) 프로젝트와 Stage 1~5 통합 시스템이 가동되었습니다.',
      },
    ],

    stats: {
      totalGamesImportedCsv: 0,
      totalDealsSigned: 0,
      totalAcquisitions: 0,
      totalCampaignsRun: 0,
      totalGenerationsLaunched: 1,
      peakShare: 0,
      peakMonthlyUnits: 0,
      cumulativeRevenueM: 0,
      cumulativeHwRevenueM: 0,
      cumulativeRoyaltyM: 0,
      cumulativeFirstPartyM: 0,
      cumulativeProfitM: 0,
    },
  };
}

class Store {
  constructor() {
    this.state = createInitialState();
    this.listeners = new Set();
  }

  get() {
    return this.state;
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  emit(reason = 'update') {
    for (const fn of this.listeners) {
      fn(this.state, reason);
    }
  }

  pushEvent(text, kind = 'info') {
    const entry = {
      monthIndex: this.state.monthIndex,
      date: formatMonth(this.state.monthIndex),
      kind,
      text,
    };
    this.state.events.unshift(entry);
    if (this.state.events.length > 120) {
      this.state.events.length = 120;
    }
  }

  save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
      return true;
    } catch {
      return false;
    }
  }

  load() {
    try {
      let raw = localStorage.getItem(STORAGE_KEY);
      let migratedFromLegacy = false;
      if (!raw) {
        for (const legacyKey of LEGACY_STORAGE_KEYS) {
          const leg = localStorage.getItem(legacyKey);
          if (leg) {
            raw = leg;
            migratedFromLegacy = true;
            break;
          }
        }
      }
      if (!raw) return false;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed.monthIndex !== 'number' || !Array.isArray(parsed.games)) return false;
      this.state = this._hydrate(parsed);
      if (migratedFromLegacy) {
        this.pushEvent('Stage 4 세이브 데이터를 Stage 5 포맷으로 자동 마이그레이션했습니다.', 'info');
        this.save();
      }
      this.emit('load');
      return true;
    } catch {
      return false;
    }
  }

  reset() {
    this.state = createInitialState();
    try { localStorage.removeItem(STORAGE_KEY); } catch { /* ignore */ }
    this.emit('reset');
  }

  exportJson() {
    return JSON.stringify(this.state, null, 2);
  }

  importJson(jsonText) {
    const parsed = JSON.parse(jsonText);
    if (!parsed || typeof parsed.monthIndex !== 'number' || !parsed.hardware || !parsed.os) {
      throw new Error('올바른 SILICON ERA 세이브 JSON 형식이 아닙니다.');
    }
    this.state = this._hydrate(parsed);
    this.save();
    this.emit('import');
  }

  cloneState(source = this.state) {
    return JSON.parse(JSON.stringify(source));
  }

  _hydrate(parsed) {
    const base = createInitialState();
    const rawHistory = Array.isArray(parsed.history) && parsed.history.length ? parsed.history : base.history;
    const hydratedHistory = rawHistory.slice(-TOTAL_MONTHS).map((h) => {
      const mIdx = clamp(Math.floor(Number(h.monthIndex) || 0), 0, TOTAL_MONTHS - 1);
      const era = getEraForMonth(mIdx);
      const rev = Number(h.revenueM) || 0;
      const hasSplit = h.hwRevenueM != null || h.royaltyRevenueM != null || h.firstPartyRevenueM != null;
      return {
        monthIndex: mIdx,
        eraId: h.eraId || era.id,
        share: Number(h.share) || 0,
        units: Number(h.units) || 0,
        revenueM: rev,
        hwRevenueM: hasSplit ? Number(h.hwRevenueM) || 0 : +(rev * 0.68).toFixed(2),
        royaltyRevenueM: hasSplit ? Number(h.royaltyRevenueM) || 0 : +(rev * 0.25).toFixed(2),
        firstPartyRevenueM: hasSplit ? Number(h.firstPartyRevenueM) || 0 : +(rev * 0.07).toFixed(2),
        profitM: h.profitM != null ? Number(h.profitM) || 0 : +(rev * 0.16).toFixed(2),
        boostUnits: Number(h.boostUnits) || 0,
        cashM: Number(h.cashM) || 0,
        hype: Number(h.hype) || 0,
        overhypeRisk: Number(h.overhypeRisk) || 0,
        installBase: Number(h.installBase) || 0,
        brand: Number(h.brand) || (Number(parsed.brand) || 38),
        generation: Number(h.generation) || 1,
        consoleName: h.consoleName || (parsed.hardware?.name || 'AURA ONE'),
        dominantGenre: h.dominantGenre || era.trendGenres[0] || '아케이드',
      };
    });

    const stats = { ...base.stats, ...(parsed.stats || {}) };
    if (!parsed.stats?.cumulativeHwRevenueM && stats.cumulativeRevenueM > 0) {
      stats.cumulativeHwRevenueM = +(stats.cumulativeRevenueM * 0.68).toFixed(2);
    }
    if (!parsed.stats?.cumulativeFirstPartyM && stats.cumulativeRevenueM > 0) {
      stats.cumulativeFirstPartyM = +Math.max(0, stats.cumulativeRevenueM - stats.cumulativeHwRevenueM - (stats.cumulativeRoyaltyM || 0)).toFixed(2);
    }

    const currentGeneration = Math.max(1, Number(parsed.currentGeneration) || (Array.isArray(parsed.generations) ? parsed.generations.length + 1 : 1));
    const genInstallBase = parsed.genInstallBase != null ? Number(parsed.genInstallBase) : Number(parsed.installBase) || 0;
    const genRevenueM = parsed.genRevenueM != null ? Number(parsed.genRevenueM) : Number(stats.cumulativeRevenueM) || 0;
    const genProfitM = parsed.genProfitM != null ? Number(parsed.genProfitM) : Number(stats.cumulativeProfitM) || 0;
    const genPeakShare = parsed.genPeakShare != null ? Number(parsed.genPeakShare) : Number(stats.peakShare) || 0;
    const genPeakMonthlyUnits = parsed.genPeakMonthlyUnits != null ? Number(parsed.genPeakMonthlyUnits) : Number(stats.peakMonthlyUnits) || 0;

    return sanitizeTech({
      ...base,
      ...parsed,
      launched: parsed.launched ?? parsed.monthIndex > 0,
      games: Array.isArray(parsed.games) ? mergeSeed(parsed.games) : base.games,
      version: 5,
      monthIndex: clamp(Math.floor(parsed.monthIndex), 0, TOTAL_MONTHS - 1),
      currentGeneration,
      genStartMonth: clamp(Math.floor(Number(parsed.genStartMonth) || 0), 0, TOTAL_MONTHS - 1),
      genPeakShare,
      genPeakMonthlyUnits,
      genInstallBase,
      genRevenueM,
      genProfitM,
      genTopGameId: parsed.genTopGameId || null,
      genTopGameTitle: parsed.genTopGameTitle || null,
      genTopGameUnits: Number(parsed.genTopGameUnits) || 0,
      generations: Array.isArray(parsed.generations) ? parsed.generations : [],
      gameBoostLog: parsed.gameBoostLog && typeof parsed.gameBoostLog === 'object' ? parsed.gameBoostLog : {},
      hardware: { ...base.hardware, ...(parsed.hardware || {}) },
      os: {
        ...base.os,
        ...(parsed.os || {}),
        apps: { ...base.os.apps, ...((parsed.os && parsed.os.apps) || {}) },
      },
      history: hydratedHistory,
      stats: {
        ...stats,
        totalGenerationsLaunched: Math.max(currentGeneration, Number(stats.totalGenerationsLaunched) || currentGeneration),
      },
    });
  }
}

export const store = new Store();
