// qa.js — Stage 1–5 QA 검증기 (564개월 정합성, CSV 라운드트립, 독점 부스트, Stage 5 분석·세대교체·리포트 검증)
import { TOTAL_MONTHS, COMPETITOR_CONSOLES, toMonthIndex, fromMonthIndex, ERAS } from '../data/consoles.js';
import { computeGameBoostBreakdown } from './contracts.js';
import { parseGamesCsv, exportGamesCsv } from './hybridGames.js';
import { computeHardwareMetrics, computeOsMetrics } from './market.js';
import {
  computeEraAnalytics,
  computeGenreAnalytics,
  computeHallOfFame,
  archiveAndLaunchNextGeneration,
  buildPrintableArchiveHtml,
  exportArchiveCsv,
} from './analytics.js';

export function runAllQaChecks(state) {
  const checks = [];

  // 1. 564-month timeline bounds
  const spanOk = TOTAL_MONTHS === 564 && toMonthIndex(1980, 1) === 0 && toMonthIndex(2026, 12) === 563;
  const roundtripM = fromMonthIndex(545); // Switch 2 = 2025-06
  const mOk = spanOk && roundtripM.year === 2025 && roundtripM.month === 6;
  checks.push({
    name: '564개월 타임라인 매핑 정합성 (1980.01~2026.12)',
    pass: mOk,
    detail: `TOTAL_MONTHS=${TOTAL_MONTHS}, M000=1980.01, M545=${roundtripM.year}.${String(roundtripM.month).padStart(2, '0')}, M563=2026.12`,
  });

  // 2. Era coverage without gap
  let eraContiguous = ERAS[0].startMonth === 0 && ERAS[ERAS.length - 1].endMonth === 563;
  for (let i = 1; i < ERAS.length; i++) {
    if (ERAS[i].startMonth !== ERAS[i - 1].endMonth + 1) eraContiguous = false;
  }
  checks.push({
    name: '시대(Era) 구간 공백·중복 없음 검증',
    pass: eraContiguous,
    detail: `${ERAS.length}개 시대 구간 연속 커버 확인 (M000 → M563)`,
  });

  // 3. Seed/Hybrid games integrity
  const seenIds = new Set();
  let dupCount = 0;
  let badRange = 0;
  for (const g of state.games) {
    if (seenIds.has(g.id)) dupCount++;
    seenIds.add(g.id);
    const expected = toMonthIndex(g.releaseYear, g.releaseMonthOfYear);
    if (g.releaseMonth !== expected || g.releaseMonth < 0 || g.releaseMonth >= TOTAL_MONTHS) {
      badRange++;
    }
  }
  checks.push({
    name: '게임 라이브러리 DB 564개월 정합성 & 중복 ID 검증',
    pass: dupCount === 0 && badRange === 0,
    detail: `총 ${state.games.length}종 | 중복 ID ${dupCount}건 | 범위 불일치 ${badRange}건`,
  });

  // 4. Competitor consoles range validation
  let badConsole = 0;
  for (const c of COMPETITOR_CONSOLES) {
    if (c.launchMonth < 0 || c.retireMonth >= TOTAL_MONTHS || c.launchMonth > c.retireMonth) {
      badConsole++;
    }
  }
  checks.push({
    name: '경쟁 콘솔 DB 출시/단종 월 범위 검증',
    pass: badConsole === 0,
    detail: `${COMPETITOR_CONSOLES.length}개 콘솔 검증 | 오류 ${badConsole}건`,
  });

  // 5. Exclusive vs Multi boost formula monotonic invariant
  const hw = computeHardwareMetrics(state);
  const os = computeOsMetrics(state);
  const sampleBase = {
    id: 'qa_sample', title: 'QA Benchmark', genre: '액션RPG',
    releaseMonth: state.monthIndex, score: 94, isSystemSeller: true, dealExpireMonth: null,
  };
  const bMulti = computeGameBoostBreakdown({ ...sampleBase, dealType: 'multi' }, state.monthIndex, hw.powerScore, os.uxScore);
  const bCo = computeGameBoostBreakdown({ ...sampleBase, dealType: 'comarketing' }, state.monthIndex, hw.powerScore, os.uxScore);
  const bTimed = computeGameBoostBreakdown({ ...sampleBase, dealType: 'timed' }, state.monthIndex, hw.powerScore, os.uxScore);
  const bFull = computeGameBoostBreakdown({ ...sampleBase, dealType: 'full' }, state.monthIndex, hw.powerScore, os.uxScore);
  const bFirst = computeGameBoostBreakdown({ ...sampleBase, dealType: 'first_party' }, state.monthIndex, hw.powerScore, os.uxScore);

  const monoOk = bMulti.units < bCo.units && bCo.units < bTimed.units && bTimed.units < bFull.units && bFull.units < bFirst.units;
  checks.push({
    name: '시스템 셀러 독점 계약 부스트 단조 증가 공식 검증',
    pass: monoOk,
    detail: `멀티 ${bMulti.units.toLocaleString()} < 공동 ${bCo.units.toLocaleString()} < 기간 ${bTimed.units.toLocaleString()} < 완전 ${bFull.units.toLocaleString()} < 퍼스트 ${bFirst.units.toLocaleString()} 대/월`,
  });

  // 6. CSV export → parse round-trip verification
  const csvSample = exportGamesCsv(state.games.slice(0, 5));
  const parsed = parseGamesCsv(csvSample, state.studios);
  checks.push({
    name: 'CSV 임포터 / 익스포터 라운드트립 무결성',
    pass: parsed.games.length === 5 && parsed.errors.length === 0,
    detail: `5행 Export → Parse 복원 ${parsed.games.length}건 | 에러 ${parsed.errors.length}건`,
  });

  // 7. Timed exclusive decay verification
  const bTimedExpired = computeGameBoostBreakdown(
    { ...sampleBase, dealType: 'timed', dealExpireMonth: state.monthIndex - 1 },
    state.monthIndex, hw.powerScore, os.uxScore
  );
  checks.push({
    name: '기간 독점 만료 후 멀티플랫폼 계수 복귀 검증',
    pass: bTimedExpired.effectiveDeal === 'multi' && bTimedExpired.units === bMulti.units,
    detail: `만료 후 판정: ${bTimedExpired.effectiveDeal} (${bTimedExpired.units.toLocaleString()}대 = 멀티 기준 일치)`,
  });

  // 8. Stage 5: Era & Genre Revenue Reconciliation
  const eraData = computeEraAnalytics(state);
  const genreData = computeGenreAnalytics(state);
  const splitSum = +(eraData.revenueMix.hwTotal + eraData.revenueMix.royaltyTotal + eraData.revenueMix.firstPartyTotal).toFixed(2);
  const diff = Math.abs(splitSum - eraData.revenueMix.grandTotal);
  const histOk = state.history.length <= TOTAL_MONTHS && diff <= 0.15;
  checks.push({
    name: '[Stage 5] 시대별·장르별 누적 매출 집계 & 히스토리 상한 검증',
    pass: histOk,
    detail: `매출 합산 오차 $${diff.toFixed(2)}M | 장르 ${genreData.genres.length}종 | history ${state.history.length}/${TOTAL_MONTHS}M`,
  });

  // 9. Stage 5: Generation Archive & Transition Invariant (sandboxed clone)
  const sandbox = JSON.parse(JSON.stringify(state));
  sandbox.cashM = Math.max(sandbox.cashM, 50);
  const prevGenCount = (sandbox.generations || []).length;
  const prevGenNum = sandbox.currentGeneration || 1;
  const transRes = archiveAndLaunchNextGeneration(sandbox, {
    name: 'QA NEXT GEN',
    osName: 'QaOS Next',
    cpuTier: Math.min(6, (sandbox.hardware.cpuTier || 1) + 1),
    gpuTier: Math.min(6, (sandbox.hardware.gpuTier || 1) + 1),
    ramTier: Math.min(6, (sandbox.hardware.ramTier || 1) + 1),
    backwardCompat: true,
    launchBudgetM: 5,
  });
  const genOk = transRes.ok &&
    sandbox.generations.length === prevGenCount + 1 &&
    sandbox.currentGeneration === prevGenNum + 1 &&
    sandbox.hardware.backwardCompat === true;
  checks.push({
    name: '[Stage 5] 세대교체 아카이브 스냅샷 및 하위호환 계승 검증',
    pass: genOk,
    detail: `아카이브 ${prevGenCount}→${sandbox.generations.length}건 | Gen ${prevGenNum}→${sandbox.currentGeneration} | 등급 ${transRes.retiring?.gradeInfo?.grade || '-'}`,
  });

  // 10. Stage 5: Hall of Fame + Printable Report + Archive CSV Sanity
  const hof = computeHallOfFame(state, 'all', 'impact');
  const htmlReport = buildPrintableArchiveHtml(state);
  const archCsv = exportArchiveCsv(state);
  const reportOk =
    htmlReport.includes('SILICON ERA') &&
    !htmlReport.includes('<script>') &&
    archCsv.startsWith('\uFEFFSECTION,') &&
    archCsv.split('\n').length >= 6;
  checks.push({
    name: '[Stage 5] 명예의 전당 · 인쇄용 PDF HTML · 아카이브 CSV 출력 검증',
    pass: reportOk,
    detail: `명예의 전당 ${hof.length}종 | HTML ${(htmlReport.length / 1024).toFixed(1)}KB (XSS-safe) | CSV ${archCsv.split('\n').length}행`,
  });

  return {
    passed: checks.filter((c) => c.pass).length,
    total: checks.length,
    checks,
    benchmark: { bMulti, bCo, bTimed, bFull, bFirst, hwPower: hw.powerScore, osUx: os.uxScore },
  };
}
