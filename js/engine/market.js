// market.js — Stage 1 시장 시뮬레이션 엔진 + 하드웨어 BOM/병목 + OS 지표 + 월간 틱 (Stage 5 지표 추적 확장)
import { getEraForMonth, getActiveCompetitors, TOTAL_MONTHS, formatMonth } from '../data/consoles.js';
import { clamp } from './state.js';
import { computeSystemSellerBoost } from './contracts.js';
import { tickCampaigns } from './marketing.js';
import { tickDev } from './devgames.js';

export const CPU_SPECS = [
  { tier: 1, label: '8-bit 1.8MHz', power: 14, cost: 28, heat: 12 },
  { tier: 2, label: '16-bit 7.6MHz', power: 30, cost: 48, heat: 20 },
  { tier: 3, label: '32-bit RISC 34MHz', power: 52, cost: 82, heat: 32 },
  { tier: 4, label: '64-bit Tri-Core', power: 74, cost: 125, heat: 48 },
  { tier: 5, label: '8-Core x64 Zen', power: 92, cost: 168, heat: 64 },
  { tier: 6, label: 'Next-Gen Hybrid APU', power: 112, cost: 215, heat: 72 },
];

export const GPU_SPECS = [
  { tier: 1, label: 'Tile Sprite PPU', power: 12, cost: 22, heat: 10 },
  { tier: 2, label: 'Dual-Layer 2D ASIC', power: 28, cost: 40, heat: 18 },
  { tier: 3, label: '3D Polygon Rasterizer', power: 54, cost: 74, heat: 34 },
  { tier: 4, label: 'HD Programmable Shader', power: 78, cost: 115, heat: 54 },
  { tier: 5, label: '4K Ray-Tracing GPU', power: 98, cost: 175, heat: 72 },
  { tier: 6, label: 'Neural Upscale GPU', power: 116, cost: 228, heat: 78 },
];

export const RAM_SPECS = [
  { tier: 1, label: '64KB SRAM', power: 10, cost: 14, overheadCap: 10 },
  { tier: 2, label: '2MB DRAM', power: 26, cost: 24, overheadCap: 18 },
  { tier: 3, label: '32MB SDRAM', power: 50, cost: 42, overheadCap: 28 },
  { tier: 4, label: '512MB GDDR3', power: 74, cost: 64, overheadCap: 38 },
  { tier: 5, label: '16GB GDDR6', power: 96, cost: 92, overheadCap: 50 },
  { tier: 6, label: '24GB Unified LPDDR5X', power: 114, cost: 118, overheadCap: 62 },
];

export const MEDIA_SPECS = [
  { tier: 1, label: 'ROM 카트리지', power: 14, cost: 12 },
  { tier: 2, label: 'CD-ROM 2×', power: 36, cost: 22 },
  { tier: 3, label: 'DVD-ROM', power: 60, cost: 34 },
  { tier: 4, label: 'Blu-ray UHD', power: 84, cost: 52 },
  { tier: 5, label: 'PCIe NVMe SSD', power: 106, cost: 68 },
];

export const COOLING_SPECS = [
  { tier: 1, label: '패시브 알루미늄 방열', cap: 34, cost: 6 },
  { tier: 2, label: '싱글 블로워 팬', cap: 56, cost: 16 },
  { tier: 3, label: '듀얼 히트파이프 쿨링', cap: 80, cost: 30 },
  { tier: 4, label: '베이퍼 챔버 · 리퀴드', cap: 110, cost: 48 },
];

// cost: 원가, cool: 냉각, sale: 판매 배율
export const FORMS = {
  box: { cost: 0, cool: 0, sale: 1, note: '기준형 (장단점 없음)' },
  slim: { cost: 6, cool: -10, sale: 1.08, note: '판매 +8% · 냉각 -10 · 원가 +$6' },
  tower: { cost: 8, cool: 14, sale: 0.97, note: '냉각 +14 · 판매 -3% · 원가 +$8' },
  wedge: { cost: 10, cool: 4, sale: 1.06, note: '앞이 낮은 경사형 · 판매 +6% · 냉각 +4 · 원가 +$10' },
  handheld: { cost: 20, cool: -14, sale: 1.15, note: '성능 +6 · 판매 +15% · 냉각 -14 · 원가 +$20' },
  monolith: { cost: 18, cool: 8, sale: 1.04, note: '성능 +5 · 판매 +4% · 냉각 +8 · 원가 +$18' },
};

export const MATERIAL_COST = {
  woodgrain: 14,
  abs_matte: 6,
  aluminum: 24,
  carbon: 32,
  titanium: 44,
  crystal: 18,
};

export function computeHardwareMetrics(state) {
  const hw = state.hardware;
  const era = getEraForMonth(state.monthIndex);

  const cpu = CPU_SPECS[clamp(hw.cpuTier - 1, 0, CPU_SPECS.length - 1)];
  const gpu = GPU_SPECS[clamp(hw.gpuTier - 1, 0, GPU_SPECS.length - 1)];
  const ram = RAM_SPECS[clamp(hw.ramTier - 1, 0, RAM_SPECS.length - 1)];
  const media = MEDIA_SPECS[clamp(hw.mediaTier - 1, 0, MEDIA_SPECS.length - 1)];
  const cool = COOLING_SPECS[clamp(hw.coolingTier - 1, 0, COOLING_SPECS.length - 1)];

  const rawPower = cpu.power * 0.34 + gpu.power * 0.36 + ram.power * 0.18 + media.power * 0.12;
  const minPart = Math.min(cpu.power, gpu.power, ram.power);
  const maxPart = Math.max(cpu.power, gpu.power, ram.power);
  const bottleneckGap = maxPart - minPart;
  const bottleneckPenalty = bottleneckGap > 34 ? clamp(1 - (bottleneckGap - 34) * 0.005, 0.72, 1.0) : 1.0;

  const totalHeat = cpu.heat * 0.45 + gpu.heat * 0.55;
  const form = FORMS[hw.formFactor] || FORMS.box;
  const thermalHeadroom = cool.cap + form.cool - totalHeat;
  const thermalStatus = thermalHeadroom >= 12 ? '양호' : thermalHeadroom >= -4 ? '주의' : '스로틀링';
  const thermalPenalty = thermalHeadroom < -4 ? 0.84 : thermalHeadroom < 4 ? 0.94 : 1.0;

  const formBonus = hw.formFactor === 'handheld' ? 6 : hw.formFactor === 'monolith' ? 5 : 0;
  const powerScore = Math.round(clamp(rawPower * bottleneckPenalty * thermalPenalty + formBonus, 8, 120));

  const shellCost = (MATERIAL_COST[hw.material] ?? 10) * (0.75 + hw.width * hw.height * hw.depth * 0.25);
  const controllerCost = hw.controllerIncluded ? 14 : 0;
  const bcCost = hw.backwardCompat && (state.currentGeneration || 1) > 1 ? 8 : 0;
  const bom = Math.round(cpu.cost + gpu.cost + ram.cost + media.cost + cool.cost + shellCost + controllerCost + bcCost + form.cost);
  const effectivePrice = Math.round(hw.msrp * (1 - state.bundleDiscountPct / 100));
  const unitMargin = effectivePrice - bom;

  const fitRatio = clamp(powerScore / Math.max(10, era.requiredPower), 0.4, 1.35);

  const bottleneckNotes = [];
  if (bottleneckGap > 34) {
    const weak = minPart === cpu.power ? 'CPU' : minPart === gpu.power ? 'GPU' : 'RAM';
    bottleneckNotes.push(`${weak} 병목 감지 (-${Math.round((1 - bottleneckPenalty) * 100)}%)`);
  }
  if (thermalHeadroom < -4) {
    bottleneckNotes.push('쿨링 부족 · 열 스로틀링 (-16%)');
  }
  if (unitMargin < -60) {
    bottleneckNotes.push('과도한 역마진 판매');
  }

  return {
    cpu, gpu, ram, media, cool,
    powerScore,
    bom,
    effectivePrice,
    unitMargin,
    totalHeat: Math.round(totalHeat),
    thermalHeadroom: Math.round(thermalHeadroom),
    thermalStatus,
    bottleneckPenalty,
    bottleneckNotes,
    fitRatio,
    eraRequiredPower: era.requiredPower,
  };
}

export function computeOsMetrics(state) {
  const os = state.os;
  const ram = RAM_SPECS[clamp(state.hardware.ramTier - 1, 0, RAM_SPECS.length - 1)];

  const kernelMeta = {
    baremetal: { ux: 50, devEase: 54, ramUse: 4 },
    rtos: { ux: 62, devEase: 68, ramUse: 8 },
    microkernel: { ux: 76, devEase: 80, ramUse: 14 },
    posix: { ux: 82, devEase: 88, ramUse: 20 },
  }[os.kernel] || { ux: 55, devEase: 60, ramUse: 8 };

  const themeBonus = {
    retro_crt: 4,
    pixel_deck: 6,
    aqua_3d: 10,
    metro_tile: 8,
    glass_minimal: 13,
    spatial_ui: 14,
  }[os.theme] || 6;

  const appWeights = {
    store: { ux: 7, dev: 6, ram: 4 },
    trophies: { ux: 6, dev: 2, ram: 2 },
    voice: { ux: 5, dev: 2, ram: 4 },
    capture: { ux: 4, dev: 1, ram: 2 },
    cloud: { ux: 6, dev: 3, ram: 3 },
    streaming: { ux: 5, dev: 2, ram: 5 },
    modHub: { ux: 6, dev: 8, ram: 4 },
  };

  let appUx = 0, appDev = 0, appRam = 0;
  for (const [key, active] of Object.entries(os.apps || {})) {
    if (active && appWeights[key]) {
      appUx += appWeights[key].ux;
      appDev += appWeights[key].dev;
      appRam += appWeights[key].ram;
    }
  }

  const ramOverheadPct = kernelMeta.ramUse + appRam;
  const overload = Math.max(0, ramOverheadPct - ram.overheadCap);
  const uxScore = Math.round(clamp(kernelMeta.ux + themeBonus + appUx * 0.72 - overload * 1.4, 20, 100));
  const devFriendliness = Math.round(clamp(kernelMeta.devEase + appDev * 0.85 - overload * 0.8, 25, 100));

  return {
    uxScore,
    devFriendliness,
    ramOverheadPct,
    ramCapPct: ram.overheadCap,
    overloaded: overload > 0,
    activeAppsCount: Object.values(os.apps || {}).filter(Boolean).length,
  };
}

export function stepMonth(state) {
  if (state.monthIndex >= TOTAL_MONTHS - 1) {
    state.speed = 0;
    return { done: true, message: '2026년 12월(M564) 타임라인의 끝에 도달했습니다!' };
  }

  state.monthIndex += 1;
  const era = getEraForMonth(state.monthIndex);
  const hw = computeHardwareMetrics(state);
  const os = computeOsMetrics(state);

  // Campaign ticks & backlash check
  const { triggeredBacklash, fx: mkt } = tickCampaigns(state, hw, os);
  if (triggeredBacklash) {
    storePushFallback(state, '과대광고(Overhype) 백래시 발생! 실망한 유저 여론으로 3개월간 판매량 -22% · 브랜드 -9 하락.', 'bad');
  }

  // System seller boost from Stage 4 games / contracts / M&A
  const boost = computeSystemSellerBoost(state, hw, os);

  // Competitive pressure & price elasticity
  const competitors = getActiveCompetitors(state.monthIndex);
  const avgRivalPrice = competitors.length
    ? competitors.reduce((s, c) => s + c.price, 0) / competitors.length
    : 299;
  const priceRatio = hw.effectivePrice / Math.max(80, avgRivalPrice);
  const priceElasticity = clamp(1.38 - (priceRatio - 0.8) * 0.72, 0.35, 1.55);

  const brandFactor = 0.55 + (state.brand / 100) * 0.85;
  const hwAppeal = clamp(hw.fitRatio, 0.45, 1.28);
  const osAppeal = 0.78 + (os.uxScore / 100) * 0.38;
  const hypeAppeal = 0.76 + (state.hype / 100) * 0.52;
  const bundleMult = +(1 + state.bundleDiscountPct * 0.018).toFixed(3);
  const bcMult = state.hardware.backwardCompat && (state.currentGeneration || 1) > 1 ? 1.07 : 1.0;

  const rivalPowerTotal = competitors.reduce((s, c) => s + c.baseShare * (0.7 + c.brand / 150), 0.35);
  const playerPowerWeight = 0.34 * hwAppeal * osAppeal * brandFactor * priceElasticity * bcMult * (FORMS[state.hardware.formFactor]?.sale ?? 1);
  const rawBaseUnits = Math.round(
    era.marketBaseMonthly * (playerPowerWeight / (playerPowerWeight + rivalPowerTotal)) * hypeAppeal * 0.72
  );

  const ownBoost = tickDev(state);
  const monthlyUnits = !state.launched ? 0 : ownBoost + Math.max(
    1200,
    Math.round((rawBaseUnits + boost.totalUnits) * mkt.marketingMult * bundleMult * mkt.backlashPenalty)
  );

  const marketTotalUnits = Math.round(era.marketBaseMonthly * (1 + mkt.totalReach * 0.12) + boost.totalUnits * 0.65);
  const marketShare = state.launched ? clamp((monthlyUnits / Math.max(1, marketTotalUnits)) * 100, 0.1, 88) : 0;

  // Financials: HW margin + Software royalty + 1st-party IP income - Fixed Opex - Dev Grant
  const hwRevenueM = +((monthlyUnits * hw.effectivePrice) / 1_000_000).toFixed(2);
  const hwProfitM = (monthlyUnits * hw.unitMargin) / 1_000_000;

  const prevInstall = state.installBase;
  state.installBase += monthlyUnits;

  const attachRate = 0.14 + (os.uxScore / 100) * 0.08 + Math.min(0.12, boost.allCount * 0.004) + (state.hardware.backwardCompat && (state.currentGeneration || 1) > 1 ? 0.025 : 0);
  const softwareRoyaltyM = +(((state.installBase * attachRate * 4.2) / 1_000_000) * (0.6 + state.stats.totalDealsSigned * 0.03)).toFixed(2);
  const firstPartyCount = state.studios.filter((s) => s.acquired).length;
  const firstPartyRevenueM = +(firstPartyCount * (0.55 + (state.monthIndex / 564) * 1.4)).toFixed(2);
  const fixedOpexM = state.launched ? 0.35 + (era.requiredPower / 100) * 1.6 + state.devGrantM : 0.3;

  const totalRevenueM = +(hwRevenueM + softwareRoyaltyM + firstPartyRevenueM).toFixed(2);
  const netProfitM = +(hwProfitM + softwareRoyaltyM + firstPartyRevenueM - fixedOpexM).toFixed(2);

  state.cashM = +(state.cashM + netProfitM).toFixed(2);
  state.lastMonthUnits = monthlyUnits;
  state.lastMonthRevenueM = totalRevenueM;
  state.lastMonthProfitM = netProfitM;
  state.lastMarketShare = +marketShare.toFixed(1);

  state.stats.cumulativeRevenueM = +(state.stats.cumulativeRevenueM + totalRevenueM).toFixed(2);
  state.stats.cumulativeHwRevenueM = +((state.stats.cumulativeHwRevenueM || 0) + hwRevenueM).toFixed(2);
  state.stats.cumulativeRoyaltyM = +(state.stats.cumulativeRoyaltyM + softwareRoyaltyM).toFixed(2);
  state.stats.cumulativeFirstPartyM = +((state.stats.cumulativeFirstPartyM || 0) + firstPartyRevenueM).toFixed(2);
  state.stats.cumulativeProfitM = +((state.stats.cumulativeProfitM || 0) + netProfitM).toFixed(2);
  if (marketShare > state.stats.peakShare) state.stats.peakShare = +marketShare.toFixed(1);
  if (monthlyUnits > state.stats.peakMonthlyUnits) state.stats.peakMonthlyUnits = monthlyUnits;

  // Stage 5: Live current-generation tracking
  state.genInstallBase = (state.genInstallBase || 0) + monthlyUnits;
  state.genRevenueM = +((state.genRevenueM || 0) + totalRevenueM).toFixed(2);
  state.genProfitM = +((state.genProfitM || 0) + netProfitM).toFixed(2);
  if (marketShare > (state.genPeakShare || 0)) state.genPeakShare = +marketShare.toFixed(1);
  if (monthlyUnits > (state.genPeakMonthlyUnits || 0)) state.genPeakMonthlyUnits = monthlyUnits;

  // Stage 5: Per-game cumulative boost log (full top contributors)
  if (!state.gameBoostLog) state.gameBoostLog = {};
  let dominantGenre = era.trendGenres[0] || '아케이드';
  let topGenreUnits = 0;
  const genreTotals = {};
  for (const item of (boost.allContributors || boost.topContributors || [])) {
    const g = item.game;
    const prev = state.gameBoostLog[g.id] || {
      totalBoostUnits: 0,
      peakMonthlyUnits: 0,
      activeMonths: 0,
      revenueContribM: 0,
    };
    const revEst = (item.units * hw.effectivePrice) / 1_000_000;
    const next = {
      totalBoostUnits: prev.totalBoostUnits + item.units,
      peakMonthlyUnits: Math.max(prev.peakMonthlyUnits, item.units),
      activeMonths: prev.activeMonths + 1,
      revenueContribM: +(prev.revenueContribM + revEst).toFixed(2),
    };
    state.gameBoostLog[g.id] = next;

    genreTotals[g.genre] = (genreTotals[g.genre] || 0) + item.units;
    if (genreTotals[g.genre] > topGenreUnits) {
      topGenreUnits = genreTotals[g.genre];
      dominantGenre = g.genre;
    }

    if (next.totalBoostUnits > (state.genTopGameUnits || 0)) {
      state.genTopGameId = g.id;
      state.genTopGameTitle = g.title;
      state.genTopGameUnits = next.totalBoostUnits;
    }
  }

  // Drift brand gently toward performance quality
  const targetBrand = clamp(25 + marketShare * 0.9 + (os.uxScore - 50) * 0.25 + firstPartyCount * 2.5, 10, 99);
  if (state.launched) state.brand = +(state.brand + (targetBrand - state.brand) * 0.06).toFixed(1);

  // Check notable releases this month
  const releasesNow = state.games.filter((g) => g.releaseMonth === state.monthIndex);
  for (const g of releasesNow) {
    const tag = g.dealType === 'first_party' ? '퍼스트파티 출시' : g.dealType === 'full' ? '완전 독점 출시' : g.dealType === 'timed' ? '기간 독점 출시' : '신작 출시';
    storePushFallback(state, `[${tag}] ${g.title} (${g.genre} · 메타 ${g.score}) 출시!`, g.isSystemSeller ? 'good' : 'info');
  }

  // Record history (max 564 months)
  state.history.push({
    monthIndex: state.monthIndex,
    eraId: era.id,
    share: state.lastMarketShare,
    units: monthlyUnits,
    revenueM: totalRevenueM,
    hwRevenueM,
    royaltyRevenueM: softwareRoyaltyM,
    firstPartyRevenueM,
    profitM: netProfitM,
    boostUnits: boost.totalUnits,
    cashM: state.cashM,
    hype: Math.round(state.hype),
    overhypeRisk: Math.round(state.overhypeRisk),
    installBase: state.installBase,
    brand: state.brand,
    generation: state.currentGeneration || 1,
    consoleName: state.hardware.name,
    dominantGenre,
  });
  if (state.history.length > TOTAL_MONTHS) state.history.shift();

  // Check if console launched newly
  for (const c of competitors) {
    if (c.launchMonth === state.monthIndex) {
      storePushFallback(state, `[경쟁사 출시] ${c.maker}의 ${c.name} ($${c.price}) 시장 진입!`, 'warn');
    }
  }

  // Gentle studio affinity boost from devGrant
  if (state.monthIndex % 6 === 0 && state.devGrantM > 0.2) {
    for (const s of state.studios) {
      if (!s.acquired && !s.acquiredByRival) {
        s.relationship = clamp(s.relationship + 1, 0, 100);
      }
    }
  }

  return {
    done: false,
    units: monthlyUnits,
    share: state.lastMarketShare,
    revenueM: totalRevenueM,
    profitM: netProfitM,
    boostUnits: boost.totalUnits,
    prevInstall,
  };
}

function storePushFallback(state, text, kind) {
  state.events.unshift({
    monthIndex: state.monthIndex,
    date: formatMonth(state.monthIndex),
    kind,
    text,
  });
  if (state.events.length > 120) state.events.length = 120;
}

export function getCompetitorStandings(state) {
  const active = getActiveCompetitors(state.monthIndex);
  const playerRow = {
    id: 'player',
    name: `${state.hardware.name} (내 콘솔)`,
    maker: 'YOU',
    price: Math.round(state.hardware.msrp * (1 - state.bundleDiscountPct / 100)),
    share: state.lastMarketShare,
    color: state.hardware.accentColor,
    isPlayer: true,
  };

  const rem = Math.max(0, 100 - state.lastMarketShare);
  const totalWeight = active.reduce((s, c) => s + c.baseShare * (0.65 + c.brand / 150), 0) || 1;
  const rows = active.map((c) => {
    const w = c.baseShare * (0.65 + c.brand / 150);
    return {
      id: c.id,
      name: c.name,
      maker: c.maker,
      price: c.price,
      share: +((w / totalWeight) * rem).toFixed(1),
      color: c.color,
      isPlayer: false,
    };
  });

  return [...(state.launched ? [playerRow] : []), ...rows].sort((a, b) => b.share - a.share);
}
