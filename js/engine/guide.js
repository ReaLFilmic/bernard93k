// guide.js — '지금 할 일' 안내와 목표 목록 (게임 상태를 읽기만 함)
import { computeHardwareMetrics, computeOsMetrics, CPU_SPECS, GPU_SPECS, RAM_SPECS } from './market.js';
import { computeMarketingEffects } from './marketing.js';
import { calculateDealTerms, getEffectiveDealType } from './contracts.js';
import { UNLOCK, yearOf } from '../data/tech.js';
import { PR_CHANNELS } from '../data/prChannels.js';
import { TOTAL_MONTHS, formatMonth } from '../data/consoles.js';

const MSRP_MIN = 99;
const MSRP_MAX = 799;
const MSRP_STEP = 10;

/** 대당 $35 이상 남는 가장 낮은 판매가 (판매가 슬라이더 눈금에 맞춤) */
export function recommendPrice(state, bom) {
  const need = (bom + 35) / (1 - state.bundleDiscountPct / 100);
  const snapped = MSRP_MIN + Math.ceil((need - MSRP_MIN) / MSRP_STEP) * MSRP_STEP;
  return Math.max(MSRP_MIN, Math.min(MSRP_MAX, snapped));
}

/** 올해 해금됐는데 아직 안 올린 CPU·GPU·RAM 중 가장 뒤처진 것 */
export function nextUpgrade(state) {
  const year = yearOf(state);
  const parts = [
    ['cpu', 'cpuTier', CPU_SPECS, 'CPU'],
    ['gpu', 'gpuTier', GPU_SPECS, 'GPU'],
    ['ram', 'ramTier', RAM_SPECS, 'RAM'],
  ];
  return parts
    .map(([key, field, specs, name]) => {
      const tier = state.hardware[field];
      const max = UNLOCK[key].filter((u) => u <= year).length;
      return tier < max ? { name, field, power: specs[tier - 1].power, next: specs[tier].label } : null;
    })
    .filter(Boolean)
    .sort((a, b) => a.power - b.power)[0] || null;
}

export function getAdvice(state) {
  if (!state.launched && !(state.consoleDev > 0)) return { tone: 'warn', title: state.consoleDev === 0 ? '본체를 출시해' : '본체를 개발해', detail: '설계를 확인한 뒤 게임 개발 화면에서 진행해.', action: { type: 'tab', tab: 'dev', label: '게임 개발로' } };
  const hw = computeHardwareMetrics(state);
  const os = computeOsMetrics(state);
  const fx = computeMarketingEffects(state, hw, os);
  const price = recommendPrice(state, hw.bom);
  const priceAction = { label: `판매가 $${price}로 바꾸기`, type: 'price', value: price };

  if (state.monthIndex >= TOTAL_MONTHS - 1) {
    return { tone: 'good', title: '2026년 12월, 마지막 달이야', detail: '기록을 보고, 다시 하려면 저장·초기화에서 리셋해.', action: { label: '기록 보기', type: 'tab', tab: 'archive' } };
  }
  if (hw.unitMargin < 0) {
    return { tone: 'bad', title: `한 대 팔 때마다 $${-hw.unitMargin} 손해야`, detail: `판매가 $${hw.effectivePrice}가 제조원가 $${hw.bom}보다 싸. 가격부터 올려.`, action: priceAction };
  }
  if (state.monthIndex > 0 && state.lastMonthProfitM < 0) {
    if (price > state.hardware.msrp) {
      return { tone: 'bad', title: '이번 달 적자야', detail: `한 대 마진이 $${hw.unitMargin}라서 고정비를 못 메워. 가격을 올려 봐.`, action: priceAction };
    }
    if (state.devGrantM > 0.2) {
      return { tone: 'bad', title: '이번 달 적자야', detail: '매달 나가는 개발 지원금을 줄이면 버틸 수 있어.', action: { label: '지원금 $0.2M로 줄이기', type: 'grant', value: 0.2 } };
    }
    return { tone: 'bad', title: '이번 달 적자야', detail: '비싼 부품을 낮춰서 제조원가를 줄여 봐.', action: { label: '하드웨어 고치기', type: 'tab', tab: 'hardware' } };
  }
  if (state.monthIndex === 0) {
    return { tone: 'info', title: '첫 달을 시작해 봐', detail: '지금 사양 그대로 팔아도 흑자야. 위의 ▶ 버튼을 누르면 시간이 자동으로 흘러.', action: { label: '한 달 진행하기', type: 'step' } };
  }
  if (state.backlashMonths > 0) {
    return { tone: 'warn', title: `과장 광고 역풍 ${state.backlashMonths}개월 남음`, detail: '광고를 멈추고 시간을 보내면 풀려.', action: { label: '한 달 진행하기', type: 'step' } };
  }
  if (hw.thermalHeadroom < -4) {
    return { tone: 'warn', title: '콘솔이 과열돼서 성능이 깎이고 있어', detail: '하드웨어에서 쿨링을 올리거나 CPU·GPU를 낮춰.', action: { label: '하드웨어 고치기', type: 'tab', tab: 'hardware' } };
  }

  const upgrade = nextUpgrade(state);
  if (upgrade && hw.powerScore < hw.eraRequiredPower * 1.1) {
    return { tone: 'warn', title: `성능이 뒤처졌어 (${hw.powerScore} / 이 시대 기준 ${hw.eraRequiredPower})`, detail: `${upgrade.name}를 '${upgrade.next}'로 올려 봐. 올린 뒤 가격도 확인해.`, action: { label: '하드웨어 올리기', type: 'tab', tab: 'hardware' } };
  }
  if (state.cashM < 0) {
    const months = Math.ceil(-state.cashM / Math.max(0.01, state.lastMonthProfitM));
    return { tone: 'warn', title: `흑자로 빚 갚는 중 (남은 빚 $${(-state.cashM).toFixed(1)}M)`, detail: months <= 36 ? `지금 속도면 약 ${months}개월. ▶ 로 시간을 흘리면 돼.` : '벌이가 적어. 판매가를 조금 올리거나 개발 지원금을 줄여 봐.', action: { label: '한 달 진행하기', type: 'step' } };
  }
  const genMonths = state.monthIndex - (state.genStartMonth || 0);
  if (genMonths >= 84) {
    return { tone: 'info', title: `지금 콘솔이 나온 지 ${Math.floor(genMonths / 12)}년 됐어`, detail: '차세대 콘솔을 출시하면 지금 세대 성적이 기록으로 남아.', action: { label: '차세대 콘솔 준비', type: 'tab', tab: 'archive' } };
  }

  const channel = PR_CHANNELS
    .filter((c) => state.monthIndex >= c.unlockMonth && c.costM * 3 <= state.cashM && c.overhypeRisk <= 10)
    .sort((a, b) => b.reach - a.reach)[0];
  if (channel && !fx.active.length && state.overhypeRisk < 40) {
    return { tone: 'info', title: '광고를 안 하고 있어', detail: `'${channel.name}'($${channel.costM}M)를 해 봐. 한동안 판매량이 늘어.`, action: { label: '광고하러 가기', type: 'tab', tab: 'marketing' } };
  }

  const game = state.games
    .filter((g) => g.releaseMonth > state.monthIndex && g.releaseMonth <= state.monthIndex + 24 && g.score >= 85)
    .filter((g) => getEffectiveDealType(g, state.monthIndex) === 'multi')
    .filter((g) => !state.studios.find((s) => s.id === g.studioId)?.acquiredByRival)
    .filter((g) => calculateDealTerms(state, g, 'timed').costM <= state.cashM * 0.25)
    .sort((a, b) => b.score - a.score)[0];
  if (game) {
    return { tone: 'info', title: '좋은 신작을 독점으로 잡을 수 있어', detail: `${game.title} (${formatMonth(game.releaseMonth)} 출시, 평점 ${game.score}) 기간 독점 $${calculateDealTerms(state, game, 'timed').costM}M`, action: { label: '독점 계약 보기', type: 'tab', tab: 'contracts' } };
  }

  const eraScale = 0.55 + (state.monthIndex / 564) * 1.15;
  const studio = state.studios
    .filter((s) => !s.acquired && !s.acquiredByRival && s.valuationM * eraScale * 1.6 <= state.cashM)
    .sort((a, b) => b.valuationM - a.valuationM)[0];
  if (studio) {
    return { tone: 'info', title: '돈이 쌓였어. 게임 회사를 살 수 있어', detail: `${studio.name}를 인수하면 그 회사 게임이 전부 내 콘솔 전용이 돼.`, action: { label: '인수하러 가기', type: 'tab', tab: 'contracts' } };
  }

  return { tone: 'good', title: '잘 굴러가고 있어', detail: '▶ 로 시간을 흘려. 새 기술이 나오면 여기서 알려줄게.', action: { label: '한 달 진행하기', type: 'step' } };
}

export function getGoals(state) {
  const s = state.stats;
  return [
    ['월간 흑자 내기', state.monthIndex > 0 && state.lastMonthProfitM > 0 || s.cumulativeProfitM > 0],
    ['광고 1번 하기', s.totalCampaignsRun >= 1],
    ['독점 계약 1건 맺기', s.totalDealsSigned >= 1],
    ['점유율 15% 넘기', s.peakShare >= 15],
    ['게임 회사 1곳 인수하기', s.totalAcquisitions >= 1],
    ['차세대 콘솔 출시하기', (state.currentGeneration || 1) >= 2],
    ['점유율 30% 넘기', s.peakShare >= 30],
    ['점유율 50% 넘기', s.peakShare >= 50],
  ].map(([label, done]) => ({ label, done: !!done }));
}
