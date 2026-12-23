// archiveView.js — Stage 5 세대교체 아카이브 리포트 & PNG/PDF/CSV 내보내기 스튜디오
import { formatMonth, fromMonthIndex } from '../data/consoles.js';
import {
  getCurrentGenerationSnapshot,
  computeGenerationGrade,
  renderSummaryCardCanvas,
  buildPrintableArchiveHtml,
  exportArchiveCsv,
} from '../engine/analytics.js';
import { CPU_SPECS, GPU_SPECS, RAM_SPECS, MEDIA_SPECS, COOLING_SPECS, computeHardwareMetrics } from '../engine/market.js';
import { fmtMoney, fmtUnits, escapeHtml } from '../engine/state.js';

let cardTheme = 'dark_editorial';

function formatPeriod(gen) {
  const s = fromMonthIndex(gen.startMonth);
  const sStr = `${s.year}.${String(s.month).padStart(2, '0')}`;
  if (gen.retiredMonth == null) return `${sStr} ~ 진행중`;
  const r = fromMonthIndex(gen.retiredMonth);
  return `${sStr} ~ ${r.year}.${String(r.month).padStart(2, '0')}`;
}

export function renderArchiveView(container, state, actions) {
  const currentGen = getCurrentGenerationSnapshot(state);
  const archived = [...(state.generations || [])].reverse();
  const allGens = [...(state.generations || []), currentGen];
  const gi = currentGen.gradeInfo;

  container.innerHTML = `
    <div class="page-header">
      <div>
        <h1 class="page-title">세대교체 아카이브 · 요약 카드 &amp; 리포트</h1>
        <p class="page-subtitle">콘솔 1세대부터 차세대(Gen 2/3/4+)까지 운영 성과를 기록하고 PNG 요약 카드·PDF 리포트·CSV로 내보냅니다.</p>
      </div>
      <div class="row-gap">
        <button class="btn btn-primary" id="arch-launch-next">새 세대(Gen ${currentGen.generation + 1}) 런칭</button>
      </div>
    </div>

    <!-- Active Generation Hero Card -->
    <div class="card card-elevated" style="margin-bottom:14px;border-color:${gi.color}55;">
      <div class="row-between" style="flex-wrap:wrap;gap:14px;">
        <div>
          <div class="row-gap" style="margin-bottom:4px;">
            <span class="badge badge-accent">ACTIVE · GEN ${currentGen.generation}</span>
            <span class="badge badge-subtle">${escapeHtml(formatPeriod(currentGen))} (${currentGen.durationMonths}M)</span>
            ${currentGen.backwardCompat ? '<span class="badge badge-green">하위호환 ON</span>' : ''}
          </div>
          <h2 style="margin:0;font-size:22px;letter-spacing:-0.02em;">${escapeHtml(currentGen.name)}</h2>
          <div class="card-note">${escapeHtml(currentGen.osName)} · ${escapeHtml(currentGen.formFactor.toUpperCase())} · ${escapeHtml(currentGen.material)} · HW ${currentGen.hwPowerScore} / UX ${currentGen.osUxScore} · MSRP $${currentGen.hwMsrp} (BOM $${currentGen.hwBom})</div>
        </div>
        <div class="grade-pill" style="border-color:${gi.color};background:${gi.color}18;">
          <span class="grade-letter" style="color:${gi.color};">${gi.grade}</span>
          <div>
            <div style="font-weight:700;font-size:13.5px;">${gi.score} / 100</div>
            <div class="card-note" style="font-size:10.5px;">${escapeHtml(gi.verdict)}</div>
          </div>
        </div>
      </div>
      <div class="grid-4" style="margin-top:14px;">
        <div class="metric-card"><div class="label">세대 누적 판매</div><div class="value tabular text-cyan">${fmtUnits(currentGen.totalUnits)}</div></div>
        <div class="metric-card"><div class="label">세대 피크 점유율</div><div class="value tabular">${currentGen.peakShare.toFixed(1)}%</div></div>
        <div class="metric-card"><div class="label">세대 누적 매출</div><div class="value tabular text-green">${fmtMoney(currentGen.totalRevenueM)}</div></div>
        <div class="metric-card"><div class="label">대표 견인 타이틀</div><div class="value" style="font-size:14px;margin-top:6px;">${currentGen.topGameTitle ? escapeHtml(currentGen.topGameTitle) : '집계 중'}</div><div class="delta tabular">${currentGen.topGameUnits ? `+${fmtUnits(currentGen.topGameUnits)}대 기여` : `독점작 ${currentGen.exclusivesCount}종 활성`}</div></div>
      </div>
    </div>

    <!-- PNG Summary Card & Export Studio -->
    <div class="grid-2-1" style="margin-bottom:14px;">
      <div class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">PNG 요약 카드 미리보기 (1200 × 675)</h2>
            <div class="card-note">오프라인 Canvas 렌더링 — 워터마크와 시대별·명예의 전당 요약 포함</div>
          </div>
          <div class="row-gap">
            <button class="chip-btn ${cardTheme === 'dark_editorial' ? 'active' : ''}" data-ctheme="dark_editorial">다크</button>
            <button class="chip-btn ${cardTheme === 'ocean_blue' ? 'active' : ''}" data-ctheme="ocean_blue">오션</button>
            <button class="chip-btn ${cardTheme === 'emerald_pro' ? 'active' : ''}" data-ctheme="emerald_pro">에메랄드</button>
          </div>
        </div>
        <div class="os-preview-frame" style="margin-bottom:10px;">
          <canvas id="archive-summary-canvas" width="1200" height="675"></canvas>
        </div>
        <div class="row-gap">
          <button class="btn btn-primary btn-sm" id="arch-dl-png">PNG 요약 카드 다운로드</button>
          <button class="btn btn-sm" id="arch-open-pdf">PDF 인쇄 / 저장 리포트 열기</button>
          <button class="btn btn-sm" id="arch-dl-html">리포트 HTML 저장</button>
        </div>
      </div>

      <div class="stack-md">
        <div class="card">
          <div class="card-header">
            <h2 class="card-title">데이터 내보내기 · 백업</h2>
          </div>
          <div class="stack-sm">
            <button class="btn btn-sm" id="arch-dl-csv">아카이브 종합 CSV 다운로드 (Excel UTF-8)</button>
            <button class="btn btn-sm" id="arch-dl-json">전체 세이브 JSON 백업</button>
            <button class="btn btn-sm btn-ghost" id="arch-go-3d">3D 하드웨어 스튜디오로 이동</button>
          </div>
          <div class="card-note" style="margin-top:10px;">
            PDF 저장 시 브라우저 인쇄 창에서 <strong>대상을 'PDF로 저장'</strong>으로 선택하면 A4 인쇄 최적화 리포트가 저장됩니다.
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <h2 class="card-title">세대교체 요약 지표</h2>
            <span class="badge badge-subtle">총 ${allGens.length}세대</span>
          </div>
          <div class="stack-sm" style="font-size:13.5px;">
            <div class="row-between"><span>은퇴 아카이브 세대</span><strong class="tabular">${archived.length}개</strong></div>
            <div class="row-between"><span>계승된 퍼스트파티 스튜디오</span><strong class="tabular text-purple">${state.studios.filter((s) => s.acquired).length}개</strong></div>
            <div class="row-between"><span>누적 독점 계약 체결</span><strong class="tabular">${state.stats.totalDealsSigned}건</strong></div>
            <div class="row-between"><span>현재 시점</span><strong class="tabular">${escapeHtml(formatMonth(state.monthIndex))}</strong></div>
          </div>
        </div>
      </div>
    </div>

    <!-- Generation Archive Comparison Table -->
    <div class="card">
      <div class="card-header">
        <h2 class="card-title">역대 콘솔 세대 비교 아카이브</h2>
        <span class="card-note">Gen 1 → Gen ${currentGen.generation}</span>
      </div>
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>세대</th><th>플랫폼 / OS</th><th>운영 기간</th><th>HW / UX</th><th>MSRP (BOM)</th><th>피크 점유</th><th>누적 판매</th><th>매출 / 순이익</th><th>대표 타이틀</th><th>등급</th>
            </tr>
          </thead>
          <tbody>
            ${allGens.map((g) => {
              const gg = g.gradeInfo || computeGenerationGrade(g);
              return `
                <tr style="${g.active ? 'background:rgba(10,132,255,0.06);' : ''}">
                  <td><strong>Gen ${g.generation}</strong> ${g.active ? '<span class="badge badge-accent">현재</span>' : ''}</td>
                  <td>
                    <strong>${escapeHtml(g.name)}</strong>
                    <div class="card-note">${escapeHtml(g.osName)} · ${escapeHtml(g.formFactor)} ${g.backwardCompat ? '· BC' : ''}</div>
                  </td>
                  <td class="tabular">${escapeHtml(formatPeriod(g))}</td>
                  <td class="tabular">${g.hwPowerScore} / ${g.osUxScore}</td>
                  <td class="tabular">$${g.hwMsrp} <span class="text-muted">($${g.hwBom})</span></td>
                  <td class="tabular">${g.peakShare.toFixed(1)}%</td>
                  <td class="tabular text-cyan">${fmtUnits(g.totalUnits)}</td>
                  <td class="tabular">
                    ${fmtMoney(g.totalRevenueM)}
                    <div class="card-note ${g.totalProfitM >= 0 ? 'text-green' : 'text-red'}">${fmtMoney(g.totalProfitM)}</div>
                  </td>
                  <td>${g.topGameTitle ? escapeHtml(g.topGameTitle) : '-'}</td>
                  <td><span class="badge" style="background:${gg.color}22;color:${gg.color};border:1px solid ${gg.color}55;">${gg.grade} (${gg.score})</span></td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;

  // Draw PNG summary card preview
  const canvas = container.querySelector('#archive-summary-canvas');
  if (canvas) renderSummaryCardCanvas(canvas, state, { theme: cardTheme });

  container.querySelectorAll('[data-ctheme]').forEach((b) => {
    b.addEventListener('click', () => {
      cardTheme = b.dataset.ctheme;
      renderArchiveView(container, state, actions);
    });
  });

  container.querySelector('#arch-dl-png')?.addEventListener('click', () => {
    if (!canvas) return;
    renderSummaryCardCanvas(canvas, state, { theme: cardTheme });
    const dataUrl = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `silicon_era_summary_G${currentGen.generation}_M${state.monthIndex + 1}.png`;
    a.click();
    actions.toast('PNG 요약 카드(1200×675)를 저장했습니다.', 'good');
  });

  container.querySelector('#arch-open-pdf')?.addEventListener('click', () => {
    const html = buildPrintableArchiveHtml(state);
    const win = window.open('', '_blank');
    if (win) {
      win.document.open();
      win.document.write(html);
      win.document.close();
      actions.toast('PDF 인쇄 리포트 창을 열었습니다. (PDF로 저장 선택)', 'info');
    } else {
      downloadTextFile(html, `silicon_era_report_G${currentGen.generation}.html`, 'text/html;charset=utf-8');
      actions.toast('팝업이 차단되어 HTML 리포트 파일로 저장했습니다. 브라우저에서 열어 인쇄하세요.', 'warn');
    }
  });

  container.querySelector('#arch-dl-html')?.addEventListener('click', () => {
    const html = buildPrintableArchiveHtml(state);
    downloadTextFile(html, `silicon_era_report_G${currentGen.generation}_M${state.monthIndex + 1}.html`, 'text/html;charset=utf-8');
    actions.toast('독립 인쇄용 HTML 리포트를 저장했습니다.', 'good');
  });

  container.querySelector('#arch-dl-csv')?.addEventListener('click', () => {
    const csv = exportArchiveCsv(state);
    downloadTextFile(csv, `silicon_era_archive_G${currentGen.generation}_M${state.monthIndex + 1}.csv`, 'text/csv;charset=utf-8');
    actions.toast('종합 아카이브 CSV 파일을 내보냈습니다.', 'good');
  });

  container.querySelector('#arch-dl-json')?.addEventListener('click', () => actions.exportJson());
  container.querySelector('#arch-go-3d')?.addEventListener('click', () => actions.switchTab('hardware'));

  // Launch Next Generation Wizard Modal
  container.querySelector('#arch-launch-next')?.addEventListener('click', () => openNextGenModal(state, actions));
}

function downloadTextFile(content, filename, mime) {
  const blob = new Blob([content], { type: mime });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1500);
}

function openNextGenModal(state, actions) {
  const hw = state.hardware;
  const nextNum = (state.currentGeneration || 1) + 1;
  const sugCpu = Math.min(6, hw.cpuTier + 1);
  const sugGpu = Math.min(6, hw.gpuTier + 1);
  const sugRam = Math.min(6, hw.ramTier + 1);
  const sugMedia = Math.min(5, hw.mediaTier + 1);
  const sugCool = Math.min(4, hw.coolingTier + 1);

  actions.openModal(`
    <div class="row-between" style="margin-bottom:12px;">
      <div>
        <span class="badge badge-accent">GENERATION TRANSITION</span>
        <h2 style="margin:6px 0 2px;">차세대 콘솔 런칭 마법사 (Gen ${nextNum})</h2>
        <div class="card-note">현재 ${escapeHtml(hw.name)}를 아카이브에 확정 저장하고, 모든 퍼스트파티/독점 계약을 계승해 새 세대를 런칭합니다.</div>
      </div>
      <button class="btn btn-sm" data-close-modal>취소</button>
    </div>

    <div class="grid-2" style="margin-bottom:12px;">
      <div class="field">
        <label>차세대 콘솔 이름</label>
        <input class="input" id="ng-name" value="AURA ${nextNum === 2 ? 'TWO' : nextNum === 3 ? 'THREE' : `GEN ${nextNum}`}" maxlength="24" />
      </div>
      <div class="field">
        <label>차세대 OS 이름</label>
        <input class="input" id="ng-os" value="AuraOS ${nextNum}.0" maxlength="24" />
      </div>
      <div class="field">
        <label>폼팩터</label>
        <select class="select" id="ng-ff">
          <option value="box">클래식 박스</option>
          <option value="slim">슬림 섀시</option>
          <option value="tower" ${nextNum === 2 ? 'selected' : ''}>미니 타워</option>
          <option value="wedge">웨지 디자인</option>
          <option value="handheld">핸드헬드 (+6)</option>
          <option value="monolith" ${nextNum >= 3 ? 'selected' : ''}>듀얼 모놀리스 (+5)</option>
        </select>
      </div>
      <div class="field">
        <label>섀시 재질</label>
        <select class="select" id="ng-mat">
          <option value="woodgrain">월넛 우드그레인</option>
          <option value="abs_matte">매트 ABS</option>
          <option value="aluminum" selected>브러시드 알루미늄</option>
          <option value="carbon">카본 파이버</option>
          <option value="titanium">티타늄 합금</option>
          <option value="crystal">스모크 크리스탈</option>
        </select>
      </div>
    </div>

    <div class="grid-2" style="margin-bottom:12px;">
      <div class="field">
        <label>CPU <strong id="ng-cpu-lbl">${escapeHtml(CPU_SPECS[sugCpu - 1].label)}</strong></label>
        <input type="range" id="ng-cpu" min="1" max="6" value="${sugCpu}" />
      </div>
      <div class="field">
        <label>GPU <strong id="ng-gpu-lbl">${escapeHtml(GPU_SPECS[sugGpu - 1].label)}</strong></label>
        <input type="range" id="ng-gpu" min="1" max="6" value="${sugGpu}" />
      </div>
      <div class="field">
        <label>RAM <strong id="ng-ram-lbl">${escapeHtml(RAM_SPECS[sugRam - 1].label)}</strong></label>
        <input type="range" id="ng-ram" min="1" max="6" value="${sugRam}" />
      </div>
      <div class="field">
        <label>미디어 <strong id="ng-media-lbl">${escapeHtml(MEDIA_SPECS[sugMedia - 1].label)}</strong></label>
        <input type="range" id="ng-media" min="1" max="5" value="${sugMedia}" />
      </div>
      <div class="field">
        <label>쿨링 <strong id="ng-cool-lbl">${escapeHtml(COOLING_SPECS[sugCool - 1].label)}</strong></label>
        <input type="range" id="ng-cool" min="1" max="4" value="${sugCool}" />
      </div>
      <div class="field">
        <label>출시가 (MSRP) <strong id="ng-msrp-lbl" class="tabular">$${Math.min(699, hw.msrp + 100)}</strong></label>
        <input type="range" id="ng-msrp" min="149" max="799" step="10" value="${Math.min(699, hw.msrp + 100)}" />
      </div>
    </div>

    <div class="grid-2" style="margin-bottom:12px;">
      <div class="field">
        <label>OS UI 테마</label>
        <select class="select" id="ng-theme">
          <option value="pixel_deck">픽셀 데크 (90s)</option>
          <option value="aqua_3d" ${nextNum === 2 ? 'selected' : ''}>아쿠아 3D (2000s)</option>
          <option value="metro_tile">메트로 타일</option>
          <option value="glass_minimal" ${nextNum >= 3 ? 'selected' : ''}>글래스 미니멀</option>
          <option value="spatial_ui">스페이셜 UI</option>
        </select>
      </div>
      <div class="field">
        <label>런칭 R&amp;D·마케팅 투자 <strong id="ng-budget-lbl" class="tabular">$${Math.min(10, Math.max(0, Math.floor(state.cashM * 0.25)))}M</strong></label>
        <input type="range" id="ng-budget" min="0" max="${Math.max(0, Math.floor(state.cashM))}" step="1" value="${Math.min(10, Math.max(0, Math.floor(state.cashM * 0.25)))}" />
      </div>
    </div>

    <label class="toggle-row" style="margin-bottom:12px;">
      <span><strong>하위호환(Backward Compatibility) 탑재</strong> <span class="card-note">· BOM +$8, 브랜드 +5, 판매량 +7%, 로열티 어태치↑</span></span>
      <input type="checkbox" id="ng-bc" checked />
    </label>

    <div class="formula-box" id="ng-preview-box" style="margin-bottom:14px;"></div>

    <div class="row-between">
      <span class="card-note">보유 현금: <strong class="tabular">${fmtMoney(state.cashM)}</strong></span>
      <div class="row-gap">
        <button class="btn" data-close-modal>취소</button>
        <button class="btn btn-primary" id="ng-confirm">Gen ${nextNum} 공식 런칭 확정</button>
      </div>
    </div>
  `);

  const panel = document.getElementById('modal-panel');
  const updatePreview = () => {
    const tmp = JSON.parse(JSON.stringify(state));
    tmp.currentGeneration = nextNum;
    tmp.hardware.cpuTier = Number(panel.querySelector('#ng-cpu').value);
    tmp.hardware.gpuTier = Number(panel.querySelector('#ng-gpu').value);
    tmp.hardware.ramTier = Number(panel.querySelector('#ng-ram').value);
    tmp.hardware.mediaTier = Number(panel.querySelector('#ng-media').value);
    tmp.hardware.coolingTier = Number(panel.querySelector('#ng-cool').value);
    tmp.hardware.formFactor = panel.querySelector('#ng-ff').value;
    tmp.hardware.material = panel.querySelector('#ng-mat').value;
    tmp.hardware.msrp = Number(panel.querySelector('#ng-msrp').value);
    tmp.hardware.backwardCompat = panel.querySelector('#ng-bc').checked;

    const m = computeHardwareMetrics(tmp);
    panel.querySelector('#ng-cpu-lbl').textContent = m.cpu.label;
    panel.querySelector('#ng-gpu-lbl').textContent = m.gpu.label;
    panel.querySelector('#ng-ram-lbl').textContent = m.ram.label;
    panel.querySelector('#ng-media-lbl').textContent = m.media.label;
    panel.querySelector('#ng-cool-lbl').textContent = m.cool.label;
    panel.querySelector('#ng-msrp-lbl').textContent = `$${tmp.hardware.msrp}`;
    panel.querySelector('#ng-budget-lbl').textContent = `$${panel.querySelector('#ng-budget').value}M`;

    panel.querySelector('#ng-preview-box').textContent =
      `예상 성능 지수: ${m.powerScore} (시대 요구 ${m.eraRequiredPower}) | BOM $${m.bom} | 대당 마진 $${m.unitMargin} | 열 상태: ${m.thermalStatus}` +
      (m.bottleneckNotes.length ? `\n주의: ${m.bottleneckNotes.join(', ')}` : '\n진단: 병목 없음');
  };

  panel.querySelectorAll('input, select').forEach((el) => el.addEventListener('input', updatePreview));
  panel.querySelectorAll('input, select').forEach((el) => el.addEventListener('change', updatePreview));
  updatePreview();

  panel.querySelector('#ng-confirm')?.addEventListener('click', () => {
    const cfg = {
      name: panel.querySelector('#ng-name').value.trim(),
      osName: panel.querySelector('#ng-os').value.trim(),
      formFactor: panel.querySelector('#ng-ff').value,
      material: panel.querySelector('#ng-mat').value,
      cpuTier: Number(panel.querySelector('#ng-cpu').value),
      gpuTier: Number(panel.querySelector('#ng-gpu').value),
      ramTier: Number(panel.querySelector('#ng-ram').value),
      mediaTier: Number(panel.querySelector('#ng-media').value),
      coolingTier: Number(panel.querySelector('#ng-cool').value),
      msrp: Number(panel.querySelector('#ng-msrp').value),
      osTheme: panel.querySelector('#ng-theme').value,
      launchBudgetM: Number(panel.querySelector('#ng-budget').value),
      backwardCompat: panel.querySelector('#ng-bc').checked,
    };
    const res = actions.launchNextGeneration(cfg);
    if (res.ok) actions.closeModal();
  });
}
