// qaView.js — Stage 1–5 QA 자동 검증기 (10종) & 데이터 관리 & 완료 상태
import { runAllQaChecks } from '../engine/qa.js';
import { escapeHtml } from '../engine/state.js';

export function renderQaView(container, state, actions) {
  const report = runAllQaChecks(state);
  const bm = report.benchmark;
  const maxUnits = Math.max(1, bm.bFirst.units);

  container.innerHTML = `
    <div class="page-header">
      <div>
        <h1 class="page-title">QA 검증 · 데이터 관리 · Stage 5 통합 상태</h1>
        <p class="page-subtitle">564개월 타임라인 정합성, CSV 라운드트립, 독점 부스트 단조 공식, Stage 5 분석·세대교체·리포트 생성을 검증합니다.</p>
      </div>
      <span class="badge ${report.passed === report.total ? 'badge-green' : 'badge-red'}" style="font-size:12px;padding:5px 12px;">
        QA ${report.passed} / ${report.total} PASS
      </span>
    </div>

    <div class="grid-2" style="margin-bottom:14px;">
      <div class="card">
        <div class="card-header">
          <h2 class="card-title">자동 검증 리포트 (10종)</h2>
          <button class="btn btn-xs" id="qa-rerun">재검사</button>
        </div>
        <div class="stack-sm">
          ${report.checks.map((c) => `
            <div style="display:flex;gap:10px;align-items:flex-start;padding:8px 10px;border-radius:10px;background:rgba(255,255,255,0.03);border-left:3px solid ${c.pass ? 'var(--green)' : 'var(--red)'};">
              <span class="badge ${c.pass ? 'badge-green' : 'badge-red'}">${c.pass ? 'PASS' : 'FAIL'}</span>
              <div>
                <div style="font-weight:600;font-size:12.5px;">${escapeHtml(c.name)}</div>
                <div class="card-note">${escapeHtml(c.detail)}</div>
              </div>
            </div>
          `).join('')}
        </div>
      </div>

      <div class="stack-md">
        <div class="card">
          <div class="card-header">
            <h2 class="card-title">동일 조건(메타94 · 셀러) 계약별 부스트 벤치마크</h2>
            <span class="card-note">HW ${bm.hwPower} · UX ${bm.osUx}</span>
          </div>
          <div class="stack-sm">
            ${[
              ['멀티플랫폼 (0.12×)', bm.bMulti.units, '#64748b'],
              ['공동 마케팅 (0.30×)', bm.bCo.units, '#0a84ff'],
              ['기간 독점 (0.65×)', bm.bTimed.units, '#ff9f0a'],
              ['완전 독점 (1.00×)', bm.bFull.units, '#30d158'],
              ['퍼스트파티 (1.20×)', bm.bFirst.units, '#bf5af2'],
            ].map(([label, u, color]) => `
              <div>
                <div class="row-between" style="font-size:12px;margin-bottom:3px;">
                  <span>${label}</span><strong class="tabular">+${u.toLocaleString()} 대/월</strong>
                </div>
                <div class="bar"><div class="bar-fill" style="width:${(u / maxUnits) * 100}%;background:${color};"></div></div>
              </div>
            `).join('')}
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <h2 class="card-title">세이브 / 백업 / 초기화</h2>
          </div>
          <div class="row-gap">
            <button class="btn btn-sm btn-primary" id="qa-save">브라우저 저장</button>
            <button class="btn btn-sm" id="qa-export-json">JSON 백업</button>
            <label class="btn btn-sm" style="cursor:pointer;">JSON 불러오기<input type="file" id="qa-import-json" accept=".json,application/json" class="hidden" /></label>
            <button class="btn btn-sm btn-danger" id="qa-reset">1980.01 초기화</button>
          </div>
          <div class="card-note" style="margin-top:8px;">
            Stage 4 세이브 JSON 및 <code>localStorage</code> 데이터를 불러오면 Stage 5 포맷으로 자동 마이그레이션됩니다.
          </div>
        </div>

        <div class="card" style="border-color:rgba(48,209,88,0.35);">
          <div class="card-header">
            <h2 class="card-title">Stage 5 통합 완료</h2>
            <span class="badge badge-green">완료</span>
          </div>
          <div class="card-note" style="margin-bottom:10px;">
            ① 시대별·장르별 누적 매출 멀티 차트(564M) ② 역대 퍼스트파티/독점작 명예의 전당 ③ 세대교체(Gen 1→2→3+) 아카이브 &amp; 하위호환 계승 ④ PNG 요약 카드(1200×675) · PDF 인쇄 리포트 · CSV 내보내기가 모두 연결되었습니다.
          </div>
          <div class="row-gap">
            <button class="btn btn-xs" id="qa-go-analytics">시장 분석</button>
            <button class="btn btn-xs" id="qa-go-hof">명예의 전당</button>
            <button class="btn btn-xs btn-primary" id="qa-go-archive">세대·리포트</button>
          </div>
        </div>
      </div>
    </div>
  `;

  container.querySelector('#qa-rerun')?.addEventListener('click', () => renderQaView(container, state, actions));
  container.querySelector('#qa-save')?.addEventListener('click', () => actions.save());
  container.querySelector('#qa-export-json')?.addEventListener('click', () => actions.exportJson());
  container.querySelector('#qa-go-analytics')?.addEventListener('click', () => actions.switchTab('analytics'));
  container.querySelector('#qa-go-hof')?.addEventListener('click', () => actions.switchTab('halloffame'));
  container.querySelector('#qa-go-archive')?.addEventListener('click', () => actions.switchTab('archive'));
  container.querySelector('#qa-import-json')?.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    file.text().then((txt) => actions.importJson(txt));
  });
  container.querySelector('#qa-reset')?.addEventListener('click', () => {
    if (confirm('현재 진행 내역을 초기화하고 1980년 1월로 돌아갈까요?')) {
      actions.reset();
    }
  });
}
