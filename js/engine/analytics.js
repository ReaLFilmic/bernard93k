import { sanitizeTech } from '../data/tech.js';
// analytics.js — Stage 5 시장 분석, 명예의 전당, 세대교체 아카이브, PNG 요약 카드 & PDF/CSV 리포트 엔진
import { ERAS, TOTAL_MONTHS, getEraForMonth, formatMonth, fromMonthIndex } from '../data/consoles.js';
import { clamp, escapeHtml, fmtMoney, fmtUnits } from './state.js';
import { computeHardwareMetrics, computeOsMetrics, stepMonth } from './market.js';
import { DEAL_LABELS, getEffectiveDealType, computeGameBoostBreakdown } from './contracts.js';

export const GENRE_COLORS = {
  '아케이드': '#ff9f0a',
  '플랫포머': '#0a84ff',
  '슈팅': '#64d2ff',
  '퍼즐': '#30d158',
  '어드벤처': '#bf5af2',
  'RPG': '#ff375f',
  '액션RPG': '#ff453a',
  '대전격투': '#ffd60a',
  'FPS': '#5e5ce6',
  '오픈월드': '#32d74b',
  '스포츠': '#40c8e0',
  '레이싱': '#ff6961',
  '인디': '#ac8e68',
  '배틀로얄': '#da8fff',
  '시뮬레이션': '#98989d',
};

export function getGenreColor(genre) {
  return GENRE_COLORS[genre] || '#64748b';
}

/**
 * 1) 시대별(1980s~2020s) 누적 매출·이익·판매량·점유율 집계
 */
export function computeEraAnalytics(state) {
  const buckets = ERAS.map((era) => ({
    eraId: era.id,
    name: era.name,
    shortName: era.name.split(' ')[0],
    startMonth: era.startMonth,
    endMonth: era.endMonth,
    trendGenres: era.trendGenres,
    monthsElapsed: 0,
    hwRevenueM: 0,
    royaltyRevenueM: 0,
    firstPartyRevenueM: 0,
    totalRevenueM: 0,
    totalProfitM: 0,
    totalUnits: 0,
    shareSum: 0,
    avgShare: 0,
    peakShare: 0,
    peakUnits: 0,
    releasedGames: 0,
    exclusiveGames: 0,
    firstPartyGames: 0,
    reached: state.monthIndex >= era.startMonth,
    active: state.monthIndex >= era.startMonth && state.monthIndex <= era.endMonth,
    shareOfTotalRev: 0,
  }));

  const map = new Map(buckets.map((b) => [b.eraId, b]));

  for (const h of state.history || []) {
    const eraId = h.eraId || getEraForMonth(h.monthIndex).id;
    const b = map.get(eraId);
    if (!b) continue;
    const rev = Number(h.revenueM) || 0;
    const hwRev = h.hwRevenueM != null ? Number(h.hwRevenueM) || 0 : rev * 0.68;
    const royRev = h.royaltyRevenueM != null ? Number(h.royaltyRevenueM) || 0 : rev * 0.25;
    const fpRev = h.firstPartyRevenueM != null ? Number(h.firstPartyRevenueM) || 0 : Math.max(0, rev - hwRev - royRev);

    b.monthsElapsed += 1;
    b.hwRevenueM += hwRev;
    b.royaltyRevenueM += royRev;
    b.firstPartyRevenueM += fpRev;
    b.totalRevenueM += rev;
    b.totalProfitM += Number(h.profitM) || 0;
    b.totalUnits += Number(h.units) || 0;
    b.shareSum += Number(h.share) || 0;
    if ((Number(h.share) || 0) > b.peakShare) b.peakShare = Number(h.share) || 0;
    if ((Number(h.units) || 0) > b.peakUnits) b.peakUnits = Number(h.units) || 0;
  }

  for (const g of state.games || []) {
    if (g.releaseMonth > state.monthIndex) continue;
    const b = map.get(getEraForMonth(g.releaseMonth).id);
    if (!b) continue;
    b.releasedGames += 1;
    const eff = getEffectiveDealType(g, state.monthIndex);
    if (eff === 'first_party') {
      b.firstPartyGames += 1;
      b.exclusiveGames += 1;
    } else if (eff === 'full' || eff === 'timed') {
      b.exclusiveGames += 1;
    }
  }

  const grandTotalRev = buckets.reduce((s, b) => s + b.totalRevenueM, 0);
  for (const b of buckets) {
    b.hwRevenueM = +b.hwRevenueM.toFixed(2);
    b.royaltyRevenueM = +b.royaltyRevenueM.toFixed(2);
    b.firstPartyRevenueM = +b.firstPartyRevenueM.toFixed(2);
    b.totalRevenueM = +b.totalRevenueM.toFixed(2);
    b.totalProfitM = +b.totalProfitM.toFixed(2);
    b.avgShare = b.monthsElapsed ? +(b.shareSum / b.monthsElapsed).toFixed(1) : 0;
    b.peakShare = +b.peakShare.toFixed(1);
    b.shareOfTotalRev = grandTotalRev > 0 ? +((b.totalRevenueM / grandTotalRev) * 100).toFixed(1) : 0;
  }

  const revenueMix = {
    hwTotal: +buckets.reduce((s, b) => s + b.hwRevenueM, 0).toFixed(2),
    royaltyTotal: +buckets.reduce((s, b) => s + b.royaltyRevenueM, 0).toFixed(2),
    firstPartyTotal: +buckets.reduce((s, b) => s + b.firstPartyRevenueM, 0).toFixed(2),
    grandTotal: +grandTotalRev.toFixed(2),
    profitTotal: +buckets.reduce((s, b) => s + b.totalProfitM, 0).toFixed(2),
    unitsTotal: buckets.reduce((s, b) => s + b.totalUnits, 0),
  };

  return { eras: buckets, revenueMix };
}

/**
 * 게임 1종의 누적 하드웨어 기여 판매량/매출 추정치 계산 (실측 로그 우선, 없으면 결정론적 공식 보정)
 */
function estimateGameContribution(game, state, hwPower, osUxScore) {
  const logged = state.gameBoostLog && state.gameBoostLog[game.id];
  if (logged && logged.totalBoostUnits > 0) {
    return {
      units: logged.totalBoostUnits,
      revenueM: +logged.revenueContribM.toFixed(2),
      peakMonthlyUnits: logged.peakMonthlyUnits,
      sourceMode: 'tracked',
    };
  }
  if (game.releaseMonth > state.monthIndex) {
    return { units: 0, revenueM: 0, peakMonthlyUnits: 0, sourceMode: 'upcoming' };
  }
  // Simulate deterministic lifetime contribution across elapsed months (max 36m)
  const endAge = Math.min(36, state.monthIndex - game.releaseMonth);
  let sumUnits = 0;
  let peak = 0;
  for (let age = 0; age <= endAge; age++) {
    const m = game.releaseMonth + age;
    const bd = computeGameBoostBreakdown(game, m, hwPower, osUxScore);
    if (bd.active) {
      sumUnits += bd.units;
      if (bd.units > peak) peak = bd.units;
    }
  }
  const price = Math.round(state.hardware.msrp * (1 - (state.bundleDiscountPct || 0) / 100));
  return {
    units: sumUnits,
    revenueM: +((sumUnits * Math.max(99, price)) / 1_000_000).toFixed(2),
    peakMonthlyUnits: peak,
    sourceMode: 'estimated',
  };
}

/**
 * 2) 장르별 출시작·독점작·평균 평점·추정 누적 매출 집계
 */
export function computeGenreAnalytics(state) {
  const hw = computeHardwareMetrics(state);
  const os = computeOsMetrics(state);
  const map = new Map();

  for (const g of state.games || []) {
    const released = g.releaseMonth <= state.monthIndex;
    if (!map.has(g.genre)) {
      map.set(g.genre, {
        genre: g.genre,
        color: getGenreColor(g.genre),
        releasedCount: 0,
        upcomingCount: 0,
        exclusiveCount: 0,
        firstPartyCount: 0,
        sellerCount: 0,
        scoreSum: 0,
        avgScore: 0,
        cumulativeUnits: 0,
        estRevenueM: 0,
        sharePct: 0,
      });
    }
    const row = map.get(g.genre);
    if (!released) {
      row.upcomingCount += 1;
      continue;
    }
    row.releasedCount += 1;
    row.scoreSum += g.score;
    const eff = getEffectiveDealType(g, state.monthIndex);
    if (eff === 'first_party') {
      row.firstPartyCount += 1;
      row.exclusiveCount += 1;
    } else if (eff === 'full' || eff === 'timed') {
      row.exclusiveCount += 1;
    }
    if (g.isSystemSeller) row.sellerCount += 1;

    const est = estimateGameContribution(g, state, hw.powerScore, os.uxScore);
    row.cumulativeUnits += est.units;
    row.estRevenueM += est.revenueM;
  }

  const rows = Array.from(map.values())
    .filter((r) => r.releasedCount > 0 || r.upcomingCount > 0)
    .map((r) => ({
      ...r,
      avgScore: r.releasedCount ? +(r.scoreSum / r.releasedCount).toFixed(1) : 0,
      estRevenueM: +r.estRevenueM.toFixed(2),
    }))
    .sort((a, b) => b.estRevenueM - a.estRevenueM || b.releasedCount - a.releasedCount);

  const totalRev = rows.reduce((s, r) => s + r.estRevenueM, 0);
  for (const r of rows) {
    r.sharePct = totalRev > 0 ? +((r.estRevenueM / totalRev) * 100).toFixed(1) : 0;
  }
  return { genres: rows, totalEstRevenueM: +totalRev.toFixed(2) };
}

/**
 * 3) 역대 퍼스트파티/독점작·시스템 셀러 명예의 전당
 */
export function computeHallOfFame(state, filter = 'all', sortBy = 'impact') {
  const hw = computeHardwareMetrics(state);
  const os = computeOsMetrics(state);
  const studioMap = new Map((state.studios || []).map((s) => [s.id, s]));

  const entries = [];
  for (const g of state.games || []) {
    if (g.releaseMonth > state.monthIndex) continue;
    const effectiveDeal = getEffectiveDealType(g, state.monthIndex);
    const dealTypeRaw = g.dealType || 'multi';
    const isExclusiveNow = ['first_party', 'full', 'timed'].includes(effectiveDeal);
    const wasExclusive = ['first_party', 'full', 'timed'].includes(dealTypeRaw);

    if (filter === 'exclusives' && !wasExclusive) continue;
    if (filter === 'first_party' && dealTypeRaw !== 'first_party') continue;
    if (filter === 'full' && dealTypeRaw !== 'full') continue;
    if (filter === 'timed' && dealTypeRaw !== 'timed') continue;
    if (filter === 'sellers' && !g.isSystemSeller) continue;
    if (filter === 'csv' && g.source !== 'csv') continue;

    const est = estimateGameContribution(g, state, hw.powerScore, os.uxScore);
    const era = getEraForMonth(g.releaseMonth);
    const studio = studioMap.get(g.studioId);
    const dealCostM = Number(g.dealCostM) || 0;
    const dealBonus = dealTypeRaw === 'first_party' ? 1.35 : dealTypeRaw === 'full' ? 1.22 : dealTypeRaw === 'timed' ? 1.1 : 1.0;
    const roiRatio = dealCostM > 0 ? +(est.revenueM / dealCostM).toFixed(2) : null;
    const hallScore = Math.round(
      (g.score * 1.1 + (g.isSystemSeller ? 18 : 0) + Math.min(45, est.units / 18000)) * dealBonus
    );

    const tierBadge =
      hallScore >= 185 || (g.score >= 95 && wasExclusive) ? 'LEGEND' :
      hallScore >= 145 || g.score >= 93 ? 'MASTERPIECE' :
      hallScore >= 115 || isExclusiveNow ? 'ICONIC' : 'NOTABLE';

    entries.push({
      id: g.id,
      title: g.title,
      genre: g.genre,
      releaseYear: g.releaseYear,
      releaseMonthOfYear: g.releaseMonthOfYear,
      releaseMonth: g.releaseMonth,
      eraId: era.id,
      eraName: era.name.split(' ')[0],
      studioName: studio ? studio.name : g.publisher,
      publisher: g.publisher,
      score: g.score,
      hype: g.hype,
      source: g.source || 'seed',
      dealType: dealTypeRaw,
      effectiveDeal,
      dealLabel: DEAL_LABELS[dealTypeRaw] || '멀티플랫폼',
      isSystemSeller: !!g.isSystemSeller,
      dealCostM,
      units: est.units,
      peakMonthlyUnits: est.peakMonthlyUnits,
      estRevenueM: est.revenueM,
      sourceMode: est.sourceMode,
      roiRatio,
      hallScore,
      tierBadge,
      game: g,
    });
  }

  entries.sort((a, b) => {
    if (sortBy === 'score') return b.score - a.score || b.units - a.units;
    if (sortBy === 'units') return b.units - a.units || b.score - a.score;
    if (sortBy === 'roi') return (b.roiRatio ?? -1) - (a.roiRatio ?? -1) || b.estRevenueM - a.estRevenueM;
    if (sortBy === 'year') return b.releaseMonth - a.releaseMonth || b.score - a.score;
    return b.hallScore - a.hallScore || b.score - a.score;
  });

  return entries;
}

/**
 * 4) 콘솔 세대 등급 계산 & 아카이브 스냅샷
 */
export function computeGenerationGrade(gen) {
  const shareScore = clamp((gen.peakShare || 0) * 1.45, 0, 40);
  const revScore = clamp((gen.totalRevenueM || 0) / 18, 0, 28);
  const uxScore = clamp(((gen.osUxScore || 60) - 40) * 0.35, 0, 18);
  const exScore = clamp((gen.exclusivesCount || 0) * 1.4 + (gen.firstPartyCount || 0) * 2.5, 0, 14);
  const total = Math.round(clamp(shareScore + revScore + uxScore + exScore, 10, 100));

  if (total >= 88) return { grade: 'S+', score: total, color: '#bf5af2', verdict: '시대를 정의한 전설적 플래그십' };
  if (total >= 74) return { grade: 'S', score: total, color: '#30d158', verdict: '압도적 시장 지배력을 확보한 명기' };
  if (total >= 58) return { grade: 'A', score: total, color: '#0a84ff', verdict: '안정적 수익과 팬덤을 구축한 흥행기' };
  if (total >= 40) return { grade: 'B', score: total, color: '#ff9f0a', verdict: '경쟁력을 확보한 과도기 플랫폼' };
  return { grade: 'C', score: total, color: '#8e8e93', verdict: '성장 여력이 큰 초기 도전작' };
}

export function getCurrentGenerationSnapshot(state) {
  const hw = computeHardwareMetrics(state);
  const os = computeOsMetrics(state);
  const startM = state.genStartMonth || 0;
  const durationMonths = Math.max(1, state.monthIndex - startM + 1);
  const releasedEx = (state.games || []).filter(
    (g) => g.releaseMonth <= state.monthIndex && ['first_party', 'full', 'timed'].includes(getEffectiveDealType(g, state.monthIndex))
  ).length;
  const firstPartyCount = (state.studios || []).filter((s) => s.acquired).length;

  const snap = {
    generation: state.currentGeneration || 1,
    name: state.hardware.name,
    osName: state.os.name,
    startMonth: startM,
    retiredMonth: null,
    active: true,
    durationMonths,
    peakShare: +(state.genPeakShare ?? state.stats.peakShare ?? 0).toFixed(1),
    peakMonthlyUnits: state.genPeakMonthlyUnits ?? state.stats.peakMonthlyUnits ?? 0,
    totalUnits: state.genInstallBase ?? state.installBase ?? 0,
    totalRevenueM: +(state.genRevenueM ?? state.stats.cumulativeRevenueM ?? 0).toFixed(2),
    totalProfitM: +(state.genProfitM ?? state.stats.cumulativeProfitM ?? 0).toFixed(2),
    topGameTitle: state.genTopGameTitle || null,
    topGameUnits: state.genTopGameUnits || 0,
    exclusivesCount: releasedEx,
    firstPartyCount,
    hwPowerScore: hw.powerScore,
    hwBom: hw.bom,
    hwMsrp: state.hardware.msrp,
    formFactor: state.hardware.formFactor,
    material: state.hardware.material,
    primaryColor: state.hardware.primaryColor,
    accentColor: state.hardware.accentColor,
    cpuTier: state.hardware.cpuTier,
    gpuTier: state.hardware.gpuTier,
    ramTier: state.hardware.ramTier,
    mediaTier: state.hardware.mediaTier,
    coolingTier: state.hardware.coolingTier,
    backwardCompat: !!state.hardware.backwardCompat,
    osUxScore: os.uxScore,
    osTheme: state.os.theme,
  };
  snap.gradeInfo = computeGenerationGrade(snap);
  return snap;
}

export function archiveAndLaunchNextGeneration(state, cfg = {}) {
  const nextGenNum = (state.currentGeneration || 1) + 1;
  const nextName = String(cfg.name || '').trim() || `AURA GEN ${nextGenNum}`;
  const launchBudgetM = Math.max(0, +(Number(cfg.launchBudgetM) || 0).toFixed(2));

  if (launchBudgetM > state.cashM) {
    return { ok: false, message: `런칭 투자금(${fmtMoney(launchBudgetM)})이 보유 현금(${fmtMoney(state.cashM)})을 초과합니다.` };
  }

  // Freeze retiring generation snapshot
  const retiring = getCurrentGenerationSnapshot(state);
  retiring.active = false;
  retiring.retiredMonth = state.monthIndex;
  retiring.gradeInfo = computeGenerationGrade(retiring);
  if (!Array.isArray(state.generations)) state.generations = [];
  state.generations.push(retiring);

  // Deduct R&D / launch campaign budget
  state.cashM = +(state.cashM - launchBudgetM).toFixed(2);
  state.currentGeneration = nextGenNum;
  state.genStartMonth = state.monthIndex;
  state.genPeakShare = 0;
  state.genPeakMonthlyUnits = 0;
  state.genInstallBase = 0;
  state.genRevenueM = 0;
  state.genProfitM = 0;
  state.genTopGameId = null;
  state.genTopGameTitle = null;
  state.genTopGameUnits = 0;

  // Apply next-gen hardware & OS configuration
  const hw = state.hardware;
  hw.name = nextName.slice(0, 24);
  if (cfg.formFactor) hw.formFactor = cfg.formFactor;
  if (cfg.material) hw.material = cfg.material;
  if (cfg.primaryColor) hw.primaryColor = cfg.primaryColor;
  if (cfg.accentColor) hw.accentColor = cfg.accentColor;
  if (cfg.cpuTier != null) hw.cpuTier = clamp(Number(cfg.cpuTier), 1, 6);
  if (cfg.gpuTier != null) hw.gpuTier = clamp(Number(cfg.gpuTier), 1, 6);
  if (cfg.ramTier != null) hw.ramTier = clamp(Number(cfg.ramTier), 1, 6);
  if (cfg.mediaTier != null) hw.mediaTier = clamp(Number(cfg.mediaTier), 1, 5);
  if (cfg.coolingTier != null) hw.coolingTier = clamp(Number(cfg.coolingTier), 1, 4);
  if (cfg.msrp != null) hw.msrp = clamp(Number(cfg.msrp), 99, 999);
  hw.backwardCompat = !!cfg.backwardCompat;
  sanitizeTech(state);

  const os = state.os;
  if (cfg.osName) os.name = String(cfg.osName).trim().slice(0, 24) || `AuraOS ${nextGenNum}.0`;
  if (cfg.osKernel) os.kernel = cfg.osKernel;
  if (cfg.osTheme) os.theme = cfg.osTheme;
  if (cfg.accentColor) os.accentColor = cfg.accentColor;

  // Launch synergy bonuses (all 1P / exclusive contracts carry over!)
  const budgetBonus = Math.min(28, launchBudgetM * 1.15);
  const bcBrandBonus = hw.backwardCompat ? 5 : 1;
  state.hype = clamp(state.hype + 22 + budgetBonus, 0, 125);
  state.brand = clamp(state.brand + bcBrandBonus, 0, 100);
  state.stats.totalGenerationsLaunched = nextGenNum;

  const eventText = `[세대교체 Gen ${nextGenNum}] ${retiring.name}(등급 ${retiring.gradeInfo.grade}) 은퇴 아카이브 완료 → 차세대 '${hw.name}' 런칭! (${hw.backwardCompat ? '하위호환 ON · ' : ''}예산 ${fmtMoney(launchBudgetM)})`;
  state.events.unshift({
    monthIndex: state.monthIndex,
    date: formatMonth(state.monthIndex),
    kind: 'deal',
    text: eventText,
  });
  if (state.events.length > 120) state.events.length = 120;

  return { ok: true, retiring, nextGenNum, message: eventText };
}

/**
 * 5) 고속 시뮬레이션 유틸 (차트·명예의 전당·세대교체 즉시 체험용)
 */
export function simulateForwardMonths(state, count = 12) {
  const safeCount = clamp(Math.floor(Number(count) || 1), 1, TOTAL_MONTHS);
  const startMonth = state.monthIndex;
  let stepped = 0;
  let stoppedReason = null;

  for (let i = 0; i < safeCount; i++) {
    if (state.activeBid) {
      stoppedReason = '진행 중인 M&A 입찰전이 있어 일시중지되었습니다.';
      break;
    }
    const res = stepMonth(state);
    if (res.done) {
      stoppedReason = res.message;
      break;
    }
    stepped += 1;
  }

  return {
    stepped,
    startMonth,
    endMonth: state.monthIndex,
    stoppedReason,
  };
}

/**
 * 6) 고해상도(1200×675) PNG 요약 카드 캔버스 렌더러
 */
export function renderSummaryCardCanvas(canvas, state, options = {}) {
  const W = 1200;
  const H = 675;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const stylePreset = options.theme || 'dark_editorial';
  const palettes = {
    dark_editorial: { bg1: '#0c1020', bg2: '#07090f', glow1: 'rgba(10,132,255,0.28)', glow2: 'rgba(191,90,242,0.20)', accent: '#0a84ff', accent2: '#30d158' },
    ocean_blue: { bg1: '#071b2d', bg2: '#050b14', glow1: 'rgba(100,210,255,0.26)', glow2: 'rgba(10,132,255,0.22)', accent: '#64d2ff', accent2: '#0a84ff' },
    emerald_pro: { bg1: '#072017', bg2: '#050d0a', glow1: 'rgba(48,209,88,0.25)', glow2: 'rgba(64,200,224,0.18)', accent: '#30d158', accent2: '#64d2ff' },
  };
  const pal = palettes[stylePreset] || palettes.dark_editorial;

  const eraData = computeEraAnalytics(state);
  const hof = computeHallOfFame(state, 'all', 'impact').slice(0, 5);
  const allGens = [...(state.generations || []), getCurrentGenerationSnapshot(state)];
  const acquiredCount = (state.studios || []).filter((s) => s.acquired).length;
  const font = '-apple-system, BlinkMacSystemFont, "Pretendard", "Apple SD Gothic Neo", "Noto Sans KR", "Segoe UI", sans-serif';

  // Background gradient
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, pal.bg1);
  bg.addColorStop(1, pal.bg2);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Soft ambient orbs
  const g1 = ctx.createRadialGradient(200, 120, 20, 200, 120, 420);
  g1.addColorStop(0, pal.glow1);
  g1.addColorStop(1, 'transparent');
  ctx.fillStyle = g1;
  ctx.fillRect(0, 0, W, H);

  const g2 = ctx.createRadialGradient(1040, 560, 20, 1040, 560, 380);
  g2.addColorStop(0, pal.glow2);
  g2.addColorStop(1, 'transparent');
  ctx.fillStyle = g2;
  ctx.fillRect(0, 0, W, H);

  // Outer glass border
  drawRoundRect(ctx, 26, 26, W - 52, H - 52, 22, 'rgba(255,255,255,0.03)', 'rgba(255,255,255,0.12)', 1.5);

  // Header
  ctx.fillStyle = pal.accent;
  ctx.font = `700 13px ${font}`;
  ctx.fillText('SILICON ERA · STAGE 5 ARCHIVE SUMMARY CARD', 58, 72);

  ctx.fillStyle = '#ffffff';
  ctx.font = `800 38px ${font}`;
  ctx.fillText(`${state.hardware.name}`, 58, 118);

  const titleW = ctx.measureText(`${state.hardware.name}`).width;
  drawRoundRect(ctx, 74 + titleW, 88, 92, 30, 999, 'rgba(10,132,255,0.22)', pal.accent, 1);
  ctx.fillStyle = '#d7eeff';
  ctx.font = `700 13px ${font}`;
  ctx.fillText(`GEN ${state.currentGeneration || 1}`, 94 + titleW, 108);

  ctx.fillStyle = '#a0aac0';
  ctx.font = `500 16px ${font}`;
  const rangeStr = `1980년 1월 – ${formatMonth(state.monthIndex)}  ·  OS: ${state.os.name}  ·  ${state.history.length}개월 기록`;
  ctx.fillText(rangeStr, 58, 146);

  // Right header badge: Grade of latest gen
  const currentGen = allGens[allGens.length - 1];
  const gi = currentGen.gradeInfo || computeGenerationGrade(currentGen);
  drawRoundRect(ctx, W - 210, 56, 152, 86, 16, 'rgba(255,255,255,0.05)', gi.color, 1.5);
  ctx.fillStyle = '#9aa5be';
  ctx.font = `600 11px ${font}`;
  ctx.fillText('CURRENT GEN GRADE', W - 192, 80);
  ctx.fillStyle = gi.color;
  ctx.font = `800 40px ${font}`;
  ctx.fillText(gi.grade, W - 192, 124);
  ctx.fillStyle = '#c8d1e5';
  ctx.font = `600 13px ${font}`;
  ctx.fillText(`${gi.score} pts`, W - 118, 122);

  // 4 KPI Cards
  const kpis = [
    ['누적 총 매출', fmtMoney(eraData.revenueMix.grandTotal), `순이익 ${fmtMoney(eraData.revenueMix.profitTotal)}`, pal.accent2],
    ['최고 시장 점유율', `${(state.stats.peakShare || 0).toFixed(1)}%`, `현재 ${state.lastMarketShare.toFixed(1)}% · 브랜드 ${Math.round(state.brand)}`, pal.accent],
    ['누적 하드웨어 판매', fmtUnits(state.installBase), `피크 ${fmtUnits(state.stats.peakMonthlyUnits)} / 월`, '#64d2ff'],
    ['생태계 · M&A 자산', `${acquiredCount} 스튜디오`, `출시 ${allGens.length}세대 · 독점 계약 ${state.stats.totalDealsSigned}건`, '#bf5af2'],
  ];

  kpis.forEach(([label, val, sub, color], idx) => {
    const x = 58 + idx * 276;
    const y = 172;
    drawRoundRect(ctx, x, y, 258, 96, 14, 'rgba(18,22,34,0.82)', 'rgba(255,255,255,0.10)', 1);
    ctx.fillStyle = color;
    ctx.fillRect(x, y + 18, 3.5, 60);
    ctx.fillStyle = '#8f9ab2';
    ctx.font = `600 12px ${font}`;
    ctx.fillText(label, x + 18, y + 28);
    ctx.fillStyle = '#ffffff';
    ctx.font = `800 26px ${font}`;
    ctx.fillText(val, x + 18, y + 62);
    ctx.fillStyle = '#9aa6be';
    ctx.font = `500 11.5px ${font}`;
    ctx.fillText(sub, x + 18, y + 83);
  });

  // Left Panel: Era Stacked Bar Chart
  drawRoundRect(ctx, 58, 290, 535, 224, 16, 'rgba(15,19,30,0.78)', 'rgba(255,255,255,0.09)', 1);
  ctx.fillStyle = '#dce3f2';
  ctx.font = `700 14px ${font}`;
  ctx.fillText('시대별 누적 매출 구조 (HW · 로열티 · 1P)', 80, 318);

  const maxEraRev = Math.max(10, ...eraData.eras.map((e) => e.totalRevenueM));
  eraData.eras.forEach((e, i) => {
    const bx = 92 + i * 98;
    const baseY = 468;
    const chartH = 120;
    const hwH = (e.hwRevenueM / maxEraRev) * chartH;
    const royH = (e.royaltyRevenueM / maxEraRev) * chartH;
    const fpH = (e.firstPartyRevenueM / maxEraRev) * chartH;

    // track
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    ctx.fillRect(bx, baseY - chartH, 52, chartH);

    // stacked bars
    ctx.fillStyle = pal.accent;
    ctx.fillRect(bx, baseY - hwH, 52, hwH);
    ctx.fillStyle = pal.accent2;
    ctx.fillRect(bx, baseY - hwH - royH, 52, royH);
    ctx.fillStyle = '#bf5af2';
    ctx.fillRect(bx, baseY - hwH - royH - fpH, 52, fpH);

    ctx.fillStyle = '#aeb7ca';
    ctx.font = `600 12px ${font}`;
    ctx.textAlign = 'center';
    ctx.fillText(e.shortName, bx + 26, 490);
    ctx.fillStyle = '#ffffff';
    ctx.font = `600 11px ${font}`;
    ctx.fillText(e.totalRevenueM > 0 ? fmtMoney(e.totalRevenueM) : '-', bx + 26, baseY - hwH - royH - fpH - 8);
    ctx.textAlign = 'left';
  });

  // Right Panel: Hall of Fame TOP 5
  drawRoundRect(ctx, 613, 290, 529, 224, 16, 'rgba(15,19,30,0.78)', 'rgba(255,255,255,0.09)', 1);
  ctx.fillStyle = '#dce3f2';
  ctx.font = `700 14px ${font}`;
  ctx.fillText('역대 명예의 전당 TOP 5', 635, 318);

  if (hof.length === 0) {
    ctx.fillStyle = '#7e879c';
    ctx.font = `500 14px ${font}`;
    ctx.fillText('시뮬레이션을 진행하면 출시작 랭킹이 표시됩니다.', 635, 405);
  } else {
    hof.forEach((item, idx) => {
      const ry = 342 + idx * 32;
      ctx.fillStyle = idx === 0 ? '#ffd60a' : idx === 1 ? '#d1d5db' : idx === 2 ? '#cd7f32' : '#7e879c';
      ctx.font = `800 13px ${font}`;
      ctx.fillText(`#${idx + 1}`, 635, ry + 11);

      ctx.fillStyle = '#f5f7fb';
      ctx.font = `600 13px ${font}`;
      const truncated = item.title.length > 26 ? `${item.title.slice(0, 25)}…` : item.title;
      ctx.fillText(truncated, 668, ry + 11);

      ctx.fillStyle = '#8f9ab2';
      ctx.font = `500 11.5px ${font}`;
      ctx.fillText(`${item.releaseYear} · ${item.dealLabel.split(' ')[0]}`, 908, ry + 11);

      ctx.fillStyle = '#30d158';
      ctx.font = `700 12.5px ${font}`;
      ctx.textAlign = 'right';
      ctx.fillText(`메타 ${item.score}`, 1044, ry + 11);
      ctx.fillStyle = '#64d2ff';
      ctx.fillText(`+${fmtUnits(item.units)}`, 1122, ry + 11);
      ctx.textAlign = 'left';
    });
  }

  // Bottom Strip: Share sparkline + Generation timeline
  drawRoundRect(ctx, 58, 532, 1084, 90, 14, 'rgba(15,19,30,0.78)', 'rgba(255,255,255,0.09)', 1);
  ctx.fillStyle = '#9aa6be';
  ctx.font = `600 11.5px ${font}`;
  ctx.fillText('세대교체 타임라인', 78, 558);

  const visibleGens = allGens.slice(-5);
  visibleGens.forEach((g, idx) => {
    const gx = 78 + idx * 132;
    const gg = g.gradeInfo || computeGenerationGrade(g);
    drawRoundRect(ctx, gx, 568, 122, 42, 9, 'rgba(255,255,255,0.05)', gg.color, 1);
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 11.5px ${font}`;
    const gname = g.name.length > 10 ? `${g.name.slice(0, 9)}…` : g.name;
    ctx.fillText(`G${g.generation} ${gname}`, gx + 9, 587);
    ctx.fillStyle = gg.color;
    ctx.font = `700 10.5px ${font}`;
    ctx.fillText(`등급 ${gg.grade} · 피크 ${g.peakShare.toFixed(1)}%`, gx + 9, 603);
  });

  // Share sparkline on right side of bottom strip
  const pts = state.history || [];
  ctx.fillStyle = '#9aa6be';
  ctx.font = `600 11.5px ${font}`;
  ctx.fillText('시장 점유율 추이', 754, 558);
  if (pts.length >= 2) {
    const sx = 754, sy = 568, sw = 364, sh = 42;
    const maxS = Math.max(10, ...pts.map((p) => Number(p.share) || 0));
    ctx.beginPath();
    pts.forEach((p, i) => {
      const px = sx + (i / (pts.length - 1)) * sw;
      const py = sy + sh - ((Number(p.share) || 0) / maxS) * sh;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.strokeStyle = pal.accent;
    ctx.lineWidth = 2.2;
    ctx.stroke();
  }

  // Footer
  ctx.fillStyle = '#6f7990';
  ctx.font = `500 11px ${font}`;
  ctx.fillText('Generated offline by SILICON ERA Stage 1–5 Integrated Engine', 58, H - 36);
  ctx.textAlign = 'right';
  ctx.fillText(`Exported: ${new Date().toISOString().slice(0, 10)}`, W - 58, H - 36);
  ctx.textAlign = 'left';
}

function drawRoundRect(ctx, x, y, w, h, r, fill, stroke, lineWidth = 1) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
}

/**
 * 7) A4 PDF 저장/인쇄용 독립 HTML 아카이브 리포트 빌더
 */
export function buildPrintableArchiveHtml(state) {
  const eraData = computeEraAnalytics(state);
  const genreData = computeGenreAnalytics(state);
  const hof = computeHallOfFame(state, 'all', 'impact').slice(0, 15);
  const allGens = [...(state.generations || []), getCurrentGenerationSnapshot(state)];
  const acquiredStudios = (state.studios || []).filter((s) => s.acquired);

  // Era SVG bar chart
  const maxEra = Math.max(10, ...eraData.eras.map((e) => e.totalRevenueM));
  const eraBarsSvg = eraData.eras.map((e, i) => {
    const x = 44 + i * 116;
    const h = 110;
    const hwH = (e.hwRevenueM / maxEra) * h;
    const royH = (e.royaltyRevenueM / maxEra) * h;
    const fpH = (e.firstPartyRevenueM / maxEra) * h;
    const y0 = 132;
    return `
      <rect x="${x}" y="${y0 - hwH}" width="60" height="${hwH}" fill="#0066cc"/>
      <rect x="${x}" y="${y0 - hwH - royH}" width="60" height="${royH}" fill="#22a559"/>
      <rect x="${x}" y="${y0 - hwH - royH - fpH}" width="60" height="${fpH}" fill="#8b3dff"/>
      <text x="${x + 30}" y="${y0 + 16}" text-anchor="middle" font-size="11" fill="#334155">${escapeHtml(e.shortName)}</text>
      <text x="${x + 30}" y="${y0 - hwH - royH - fpH - 6}" text-anchor="middle" font-size="10" font-weight="700" fill="#0f172a">${escapeHtml(fmtMoney(e.totalRevenueM))}</text>
    `;
  }).join('');

  return `<!DOCTYPE html>
<html lang="ko">
<head>
  <meta charset="UTF-8" />
  <title>SILICON ERA 아카이브 리포트 — ${escapeHtml(state.hardware.name)}</title>
  <style>
    @page { size: A4; margin: 14mm; }
    * { box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Pretendard", "Apple SD Gothic Neo", "Noto Sans KR", sans-serif;
      color: #0f172a; background: #f8fafc; margin: 0; padding: 24px; line-height: 1.45; font-size: 12px;
    }
    .sheet { max-width: 820px; margin: 0 auto; background: #fff; border: 1px solid #e2e8f0; border-radius: 14px; padding: 28px 32px; }
    .toolbar { display: flex; justify-content: flex-end; gap: 8px; margin-bottom: 16px; }
    .btn { padding: 8px 14px; border-radius: 8px; border: 1px solid #cbd5e1; background: #0f172a; color: #fff; font-weight: 600; cursor: pointer; font-size: 12px; }
    h1 { margin: 4px 0 2px; font-size: 24px; letter-spacing: -0.02em; }
    h2 { margin: 22px 0 10px; font-size: 14px; border-bottom: 2px solid #0f172a; padding-bottom: 4px; }
    .meta { color: #64748b; font-size: 11.5px; }
    .kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin: 16px 0; }
    .kpi { border: 1px solid #e2e8f0; border-radius: 10px; padding: 10px 12px; background: #f8fafc; }
    .kpi .l { font-size: 10.5px; color: #64748b; }
    .kpi .v { font-size: 18px; font-weight: 800; margin-top: 2px; }
    table { width: 100%; border-collapse: collapse; font-size: 11px; margin-top: 6px; }
    th, td { border-bottom: 1px solid #e2e8f0; padding: 6px 8px; text-align: left; }
    th { background: #f1f5f9; font-weight: 700; color: #334155; }
    .num { text-align: right; font-variant-numeric: tabular-nums; }
    .badge { display: inline-block; padding: 2px 7px; border-radius: 99px; font-size: 10px; font-weight: 700; background: #e2e8f0; color: #0f172a; }
    @media print {
      body { background: #fff; padding: 0; }
      .sheet { border: none; border-radius: 0; padding: 0; }
      .toolbar { display: none !important; }
    }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="toolbar">
      <button class="btn" onclick="window.print()">PDF로 인쇄 / 저장</button>
    </div>
    <div class="meta">SILICON ERA · STAGE 1–5 INTEGRATED ARCHIVE REPORT</div>
    <h1>${escapeHtml(state.hardware.name)} (Gen ${state.currentGeneration || 1})</h1>
    <div class="meta">기록 기간: 1980년 1월 – ${escapeHtml(formatMonth(state.monthIndex))} (${state.history.length}개월) · OS: ${escapeHtml(state.os.name)} · 생성일: ${new Date().toISOString().slice(0, 10)}</div>

    <div class="kpis">
      <div class="kpi"><div class="l">누적 총 매출</div><div class="v">${escapeHtml(fmtMoney(eraData.revenueMix.grandTotal))}</div></div>
      <div class="kpi"><div class="l">누적 순이익</div><div class="v">${escapeHtml(fmtMoney(eraData.revenueMix.profitTotal))}</div></div>
      <div class="kpi"><div class="l">최고 시장 점유율</div><div class="v">${(state.stats.peakShare || 0).toFixed(1)}%</div></div>
      <div class="kpi"><div class="l">누적 하드웨어 판매</div><div class="v">${escapeHtml(fmtUnits(state.installBase))}</div></div>
    </div>

    <h2>1. 시대별 누적 매출 구조</h2>
    <svg viewBox="0 0 640 165" style="width:100%;height:auto;border:1px solid #e2e8f0;border-radius:10px;padding:6px;">
      <line x1="28" y1="132" x2="612" y2="132" stroke="#cbd5e1" stroke-width="1"/>
      ${eraBarsSvg}
      <text x="44" y="158" font-size="10" fill="#0066cc">■ 하드웨어 매출</text>
      <text x="160" y="158" font-size="10" fill="#22a559">■ 소프트웨어 로열티</text>
      <text x="300" y="158" font-size="10" fill="#8b3dff">■ 퍼스트파티 수익</text>
    </svg>
    <table>
      <thead><tr><th>시대</th><th class="num">기간(월)</th><th class="num">HW 매출</th><th class="num">로열티</th><th class="num">1P 수익</th><th class="num">총 매출</th><th class="num">평균 점유율</th></tr></thead>
      <tbody>
        ${eraData.eras.map((e) => `
          <tr>
            <td>${escapeHtml(e.name)}</td>
            <td class="num">${e.monthsElapsed}</td>
            <td class="num">${escapeHtml(fmtMoney(e.hwRevenueM))}</td>
            <td class="num">${escapeHtml(fmtMoney(e.royaltyRevenueM))}</td>
            <td class="num">${escapeHtml(fmtMoney(e.firstPartyRevenueM))}</td>
            <td class="num"><strong>${escapeHtml(fmtMoney(e.totalRevenueM))}</strong></td>
            <td class="num">${e.avgShare.toFixed(1)}%</td>
          </tr>
        `).join('')}
      </tbody>
    </table>

    <h2>2. 콘솔 세대교체 아카이브</h2>
    <table>
      <thead><tr><th>세대</th><th>플랫폼 / OS</th><th>운영 기간</th><th class="num">HW/UX</th><th class="num">피크 점유</th><th class="num">판매량</th><th class="num">누적 매출</th><th>등급</th></tr></thead>
      <tbody>
        ${allGens.map((g) => {
          const gi = g.gradeInfo || computeGenerationGrade(g);
          const period = `${fromMonthIndex(g.startMonth).year}.${String(fromMonthIndex(g.startMonth).month).padStart(2, '0')} ~ ${g.retiredMonth != null ? `${fromMonthIndex(g.retiredMonth).year}.${String(fromMonthIndex(g.retiredMonth).month).padStart(2, '0')}` : '진행중'}`;
          return `
            <tr>
              <td>Gen ${g.generation}</td>
              <td><strong>${escapeHtml(g.name)}</strong> / ${escapeHtml(g.osName)}</td>
              <td>${escapeHtml(period)}</td>
              <td class="num">${g.hwPowerScore} / ${g.osUxScore}</td>
              <td class="num">${g.peakShare.toFixed(1)}%</td>
              <td class="num">${escapeHtml(fmtUnits(g.totalUnits))}</td>
              <td class="num">${escapeHtml(fmtMoney(g.totalRevenueM))}</td>
              <td><span class="badge">${escapeHtml(gi.grade)} (${gi.score})</span></td>
            </tr>
          `;
        }).join('')}
      </tbody>
    </table>

    <h2>3. 역대 명예의 전당 TOP 15</h2>
    <table>
      <thead><tr><th>#</th><th>타이틀</th><th>장르</th><th class="num">출시</th><th>계약</th><th class="num">메타</th><th class="num">기여 판매</th><th class="num">기여 매출</th></tr></thead>
      <tbody>
        ${hof.map((h, i) => `
          <tr>
            <td>${i + 1}</td>
            <td><strong>${escapeHtml(h.title)}</strong>${h.isSystemSeller ? ' ★' : ''}</td>
            <td>${escapeHtml(h.genre)}</td>
            <td class="num">${h.releaseYear}.${String(h.releaseMonthOfYear).padStart(2, '0')}</td>
            <td>${escapeHtml(h.dealLabel)}</td>
            <td class="num">${h.score}</td>
            <td class="num">+${escapeHtml(fmtUnits(h.units))}</td>
            <td class="num">${escapeHtml(fmtMoney(h.estRevenueM))}</td>
          </tr>
        `).join('')}
      </tbody>
    </table>

    <h2>4. 장르별 기여 &amp; M&amp;A 인수 스튜디오</h2>
    <div style="display:grid;grid-template-columns:1.2fr 1fr;gap:14px;">
      <table>
        <thead><tr><th>장르</th><th class="num">출시</th><th class="num">평균 메타</th><th class="num">추정 매출</th><th class="num">비중</th></tr></thead>
        <tbody>
          ${genreData.genres.slice(0, 8).map((g) => `
            <tr><td>${escapeHtml(g.genre)}</td><td class="num">${g.releasedCount}</td><td class="num">${g.avgScore.toFixed(1)}</td><td class="num">${escapeHtml(fmtMoney(g.estRevenueM))}</td><td class="num">${g.sharePct.toFixed(1)}%</td></tr>
          `).join('')}
        </tbody>
      </table>
      <table>
        <thead><tr><th>인수 스튜디오 (1P)</th><th>등급</th><th class="num">인수 시점</th></tr></thead>
        <tbody>
          ${acquiredStudios.length
            ? acquiredStudios.map((s) => `<tr><td>${escapeHtml(s.name)}</td><td>${escapeHtml(s.tier)}</td><td class="num">${escapeHtml(formatMonth(s.acquiredMonth || 0))}</td></tr>`).join('')
            : `<tr><td colspan="3" style="color:#64748b;">인수 완료한 퍼스트파티 스튜디오가 없습니다.</td></tr>`}
        </tbody>
      </table>
    </div>
  </div>
</body>
</html>`;
}

/**
 * 8) UTF-8 BOM CSV 종합 아카이브 내보내기
 */
export function exportArchiveCsv(state) {
  const esc = (v) => {
    const s = String(v ?? '');
    return /[",\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
  };
  const eraData = computeEraAnalytics(state);
  const allGens = [...(state.generations || []), getCurrentGenerationSnapshot(state)];
  const hof = computeHallOfFame(state, 'all', 'impact');

  const lines = [];
  lines.push('SECTION,NAME,PERIOD_OR_YEAR,CATEGORY,SCORE_OR_SHARE,UNITS,HW_OR_DEAL_M,ROYALTY_M,FIRST_PARTY_M,TOTAL_REVENUE_M,GRADE_OR_STATUS');

  for (const e of eraData.eras) {
    lines.push([
      'ERA', esc(e.name), `${e.monthsElapsed}M`, 'ERA_SUMMARY', `${e.avgShare}%`,
      e.totalUnits, e.hwRevenueM, e.royaltyRevenueM, e.firstPartyRevenueM, e.totalRevenueM,
      e.active ? 'ACTIVE' : e.reached ? 'COMPLETED' : 'LOCKED',
    ].join(','));
  }

  for (const g of allGens) {
    const gi = g.gradeInfo || computeGenerationGrade(g);
    lines.push([
      'GENERATION', esc(`${g.name} (${g.osName})`), `Gen ${g.generation}`, esc(g.formFactor), `${g.peakShare}%`,
      g.totalUnits, g.hwBom, g.hwMsrp, g.exclusivesCount, g.totalRevenueM, `${gi.grade}(${gi.score})`,
    ].join(','));
  }

  for (const h of hof) {
    lines.push([
      'HALL_OF_FAME', esc(h.title), `${h.releaseYear}-${String(h.releaseMonthOfYear).padStart(2, '0')}`, esc(h.genre), h.score,
      h.units, h.dealCostM, 0, h.dealType === 'first_party' ? 1 : 0, h.estRevenueM, esc(h.tierBadge),
    ].join(','));
  }

  return '\uFEFF' + lines.join('\n');
}
