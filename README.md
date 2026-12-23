# SILICON ERA — Stage 1–5 Integrated Build

1980년 1월부터 2026년 12월까지(**총 564개월**)의 콘솔 시장 시뮬레이션, 3D 하드웨어 디자인 CAD 스튜디오(Three.js `0.188.0`), 커스텀 OS 빌더 및 3D 스크린 실시간 연동, Stage 4(게임 라이브러리·CSV 임포터·서드파티 독점 계약·M&A 실시간 입찰전·시대별 마케팅 & PR 채널), 그리고 **Stage 5(시대별·장르별 누적 매출 멀티 차트·명예의 전당·세대교체 아카이브·PNG 요약 카드/PDF 인쇄 리포트/CSV 내보내기)**를 통합한 **무빌드(No-Build) 순수 ES Modules** 웹 애플리케이션입니다.

## 실행 방법

ES Modules(`import/export`)를 사용하므로 `file://` 대신 로컬 HTTP 서버 또는 GitHub Pages에서 열어주세요.

```bash
cd SILICON_ERA
python3 -m http.server 8080
```

이후 브라우저에서 `http://localhost:8080` 접속.

> **참고:** 3D 하드웨어 스튜디오는 `importmap`으로 Three.js `0.188.0` CDN(`cdn.jsdelivr.net`)을 로드합니다. 오프라인 환경에서는 자동 폴백 안내가 표시되며, 1·3·4·5단계 및 QA 검증은 그대로 동작합니다.

## 프로젝트 구조

```text
SILICON_ERA/
├── index.html                   # 앱 셸 & Three.js r188 Import Map (Stage 1–5)
├── sample_games_import.csv      # CSV 임포터 즉시 테스트 샘플
├── css/
│   ├── theme.css                # Apple-inspired 다크모드 디자인 토큰
│   ├── layout.css               # 상단 커맨드 바 · 좌측 레일 · 공유 3D 뷰포트
│   └── components.css           # 카드 · 테이블 · 포디움 · 도넛 · 등급 배지 · 토스트
└── js/
    ├── main.js                  # 부트스트랩 · 탭 라우터 · 시뮬레이션 클럭 · 세대교체 연동
    ├── data/
    │   ├── consoles.js          # 564개월 타임라인 유틸 · 5개 시대 · 22개 경쟁 콘솔 DB
    │   ├── studios.js           # 16개 서드파티 스튜디오 DB (인디~AAA)
    │   ├── games.js             # 70개 실제 역사 기반 큐레이션 흥행작 시드 DB
    │   └── prChannels.js        # 14개 시대별 해금 마케팅/PR 채널 DB
    ├── engine/
    │   ├── state.js             # 중앙 상태(v5) · Stage 4 세이브 자동 마이그레이션
    │   ├── market.js            # 시장 시뮬레이션 · BOM/MSRP/병목 · 세대·매출 세부 추적
    │   ├── hybridGames.js       # 하이브리드 게임 병합 · CSV 임포터/익스포터
    │   ├── contracts.js         # 독점 계약 · M&A 입찰전 · 전체 기여 게임 로그
    │   ├── marketing.js         # 시대별 PR 채널 · 과대광고 리스크/백래시
    │   ├── analytics.js         # [Stage 5] 시대·장르 집계 · 명예의 전당 · 세대교체 · PNG/PDF/CSV 엔진
    │   └── qa.js                # 10종 자동 검증기 (Stage 1–5 무결성 검증)
    ├── studio/
    │   ├── textures.js          # Canvas 기반 절차적 PBR 텍스처
    │   ├── osBuilder.js         # 커스텀 OS CanvasTexture & Web Audio 부트 신스
    │   └── hardware3d.js        # Three.js 0.188.0 CAD 스튜디오 & 실시간 OS 연동
    └── ui/
        ├── overviewView.js      # [Stage 1] 시장 개요 & 실시간 SVG 차트
        ├── hardwareView.js      # [Stage 2] 3D 하드웨어 CAD 제어판
        ├── osView.js            # [Stage 3] 커스텀 OS 빌더 제어판
        ├── libraryView.js       # [Stage 4] 게임 라이브러리 & CSV 임포터
        ├── contractsView.js     # [Stage 4] 독점 계약 & M&A 실시간 입찰전
        ├── marketingView.js     # [Stage 4] 시대별 마케팅 & PR 채널
        ├── analyticsView.js     # [Stage 5] 시장 분석 멀티 차트 & 고속 시뮬레이션
        ├── hallOfFameView.js    # [Stage 5] 역대 퍼스트파티/독점작 명예의 전당
        ├── archiveView.js       # [Stage 5] 세대교체 아카이브 · PNG 요약 카드 · PDF/CSV 출력
        └── qaView.js            # QA 10종 자동 검증 & 데이터 백업/초기화
```

## Stage 5 신규 기능

1. **시장 분석 멀티 차트 (`js/ui/analyticsView.js`)**
   - 5개 시대(`1980s~2020s`)별 하드웨어 매출 · 소프트웨어 로열티 · 퍼스트파티 수익 누적 스택 바 차트
   - 장르별 시스템 셀러 기여 매출 도넛 차트 & 전체 순위 테이블
   - 최대 564개월 멀티 메트릭 라인 차트(점유율·월매출·순이익·현금·Hype 토글, 최근 5년/10년/전체 564M 창, 세대교체 마커 `G2+` 표시)
   - `+1년(12M)` / `+5년(60M)` / `+10년(120M)` 고속 시뮬레이션 컨트롤
2. **명예의 전당 (`js/ui/hallOfFameView.js`)**
   - TOP 3 골드/실버/브론즈 포디움 카드 및 `LEGEND` / `MASTERPIECE` / `ICONIC` / `NOTABLE` 티어 배지
   - 필터(전체·독점 전체·퍼스트파티·완전독점·기간독점·시스템 셀러·CSV 커스텀) 및 정렬(기여 임팩트·메타 평점·기여 판매량·ROI·출시 연도)
   - 타이틀별 실측 부스트 로그(`gameBoostLog`) / 소급 추정 상세 모달 및 인수 1P 스튜디오 아카이브
3. **세대교체 아카이브 & 내보내기 스튜디오 (`js/ui/archiveView.js`)**
   - `Gen 1 → Gen 2 → Gen 3+` **차세대 콘솔 런칭 마법사**: 기존 세대를 스냅샷으로 확정 저장(등급 `S+~C`)하고, 퍼스트파티/독점 계약을 계승한 채 새 하드웨어·OS를 3D 뷰포트와 즉시 동기화
   - **하위호환(Backward Compatibility)** 토글: BOM `+$8`, 브랜드 `+5`, 기본 판매량 `+7%`, 소프트웨어 어태치율 보너스
   - **1200×675 PNG 요약 카드**: 다크/오션/에메랄드 테마 선택, 오프라인 Canvas 렌더링 즉시 저장
   - **PDF 인쇄/저장 리포트**: A4 인쇄 최적화 독립 HTML 리포트 생성(팝업 차단 시 파일 저장 폴백)
   - **아카이브 종합 CSV (Excel UTF-8 BOM)** 및 **JSON 세이브 백업** (Stage 4 세이브 자동 마이그레이션 지원)

## QA 검증 (10 / 10)

`QA · 백업` 탭에서 아래 10가지 자동 검증을 즉시 실행할 수 있습니다.
1. 564개월 타임라인 매핑 정합성 (`M000=1980.01 ~ M563=2026.12`)
2. 시대(Era) 구간 공백·중복 없음
3. 게임 라이브러리 DB 564개월 정합성 & 중복 ID
4. 경쟁 콘솔 DB 출시/단종 월 범위
5. 독점 계약 판매량 부스트 단조 증가 공식
6. CSV 임포터/익스포터 라운드트립 무결성
7. 기간 독점 만료 후 멀티플랫폼 계수 복귀
8. `[Stage 5]` 시대별·장르별 누적 매출 집계 오차 & 히스토리 564M 상한
9. `[Stage 5]` 세대교체 아카이브 스냅샷 및 하위호환 계승 (클론 샌드박스 검증)
10. `[Stage 5]` 명예의 전당 · 인쇄용 PDF HTML(XSS-safe) · 아카이브 CSV 출력 무결성

## 버그 수정 내역 (2026-12-23)
- 업그레이드판 3D 스튜디오(hardware3d·textures·osBuilder) 반영
- 처음 진입 시 본체·모니터가 생성되지 않던 문제
- 3D 화면이 숨겨진 탭에서도 계속 렌더링하던 문제
- 입찰 중 바깥 클릭으로 창이 닫히면 시간이 멈춘 채 남던 문제
- 이름·슬로건 입력 직후 다음 클릭이 사라지던 문제
- three.js 그림자 설정 경고, 휴대폰 폭 화면 잘림

## 실행 방법
ES 모듈이라 index.html 더블클릭으로는 열리지 않습니다. 이 폴더에서 `python -m http.server 8000` 실행 후 http://localhost:8000 접속 (three.js CDN 때문에 인터넷 필요).

## 시대별 기술 해금
해금 연도는 js/data/tech.js, 확장 게임 라인업은 js/data/gamesExtra.js에서 고칠 수 있습니다.

## 시대별 디자인
80년대: 브라운관·터미널 화면·조이스틱 / 90년대: 베이지 브라운관·창 방식 GUI·패드 / 2000년대부터: 평면 화면.

## 화면과 진행 안내 (가시성 개선판)

- 오른쪽 위 `화면:` 버튼으로 밝게(기본) / 어둡게 / 시대별 레트로 전환. 색은 `css/readable.css`.
- `게임 방법` 버튼: 목표, 기본 흐름, 단어 뜻.
- 위쪽 `지금 할 일` 바: 현재 상태를 보고 다음 행동 하나를 제안. 규칙과 목표 목록은 `js/engine/guide.js`.
- 돈이 모자란 계약·인수·광고 버튼은 잠김. 자동 진행 중 현금이 0 아래로 내려가면 한 번 멈춤.
