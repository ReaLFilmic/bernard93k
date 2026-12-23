// prChannels.js — 시대별 자동 해금 마케팅 & PR 채널 DB
import { toMonthIndex } from './consoles.js';

export const PR_CHANNELS = [
  // 1980s
  { id: 'pr_mag_spread', name: '게임 전문지 전면 인쇄광고', eraId: 'era_80s', unlockMonth: toMonthIndex(1980, 1), costM: 0.35, duration: 3, hypeGain: 10, reach: 0.08, overhypeRisk: 4, audience: '코어', desc: '초기 매니아층과 리테일 바이어를 동시에 설득하는 잡지 전면 지면.' },
  { id: 'pr_dept_kiosk', name: '백화점·토이샵 시연대 투어', eraId: 'era_80s', unlockMonth: toMonthIndex(1980, 6), costM: 0.65, duration: 4, hypeGain: 14, reach: 0.13, overhypeRisk: 2, audience: '가족/캐주얼', desc: '실물 체험 기반이라 과대광고 리스크가 극히 낮은 정직한 캠페인.' },
  { id: 'pr_arcade_test', name: '아케이드 로케이션 테스트', eraId: 'era_80s', unlockMonth: toMonthIndex(1982, 1), costM: 0.45, duration: 2, hypeGain: 12, reach: 0.09, overhypeRisk: 6, audience: '하드코어', desc: '오락실 코어 유저 입소문을 일으켜 런칭 타이틀 기대감을 끌어올림.' },

  // 1990s
  { id: 'pr_tv_prime', name: 'TV 프라임타임 CF 스팟', eraId: 'era_90s', unlockMonth: toMonthIndex(1990, 1), costM: 2.2, duration: 3, hypeGain: 22, reach: 0.24, overhypeRisk: 14, audience: '대중', desc: '높은 도달률을 보장하지만 컷신 위주 과장 연출 시 백래시 위험 상승.' },
  { id: 'pr_demo_disc', name: '데모 디스크·잡지 번들 배포', eraId: 'era_90s', unlockMonth: toMonthIndex(1994, 1), costM: 1.4, duration: 4, hypeGain: 16, reach: 0.18, overhypeRisk: 3, audience: '코어', desc: '직접 플레이를 유도해 전환율이 높고 과대광고 리스크를 낮춤.' },
  { id: 'pr_tradeshow', name: '대형 트레이드쇼(E3급) 키노트', eraId: 'era_90s', unlockMonth: toMonthIndex(1995, 5), costM: 3.4, duration: 3, hypeGain: 28, reach: 0.28, overhypeRisk: 18, audience: '글로벌/언론', desc: '라이브 데모와 독점 공개가 맞물리면 엄청난 시스템 셀러 시너지 발생.' },

  // 2000s
  { id: 'pr_web_portal', name: '웹 포털·커뮤니티 테이크오버', eraId: 'era_00s', unlockMonth: toMonthIndex(2000, 1), costM: 1.8, duration: 2, hypeGain: 18, reach: 0.20, overhypeRisk: 11, audience: '디지털 세대', desc: 'PC방 및 웹 커뮤니티 배너 전면 점유로 단기간 트래픽 집중.' },
  { id: 'pr_press_embargo', name: '글로벌 웹진 엠바고 프리뷰', eraId: 'era_00s', unlockMonth: toMonthIndex(2003, 1), costM: 2.6, duration: 3, hypeGain: 21, reach: 0.22, overhypeRisk: 9, audience: '코어/리뷰어', desc: '완성도 높은 빌드 배포 시 고득점 리뷰와 동시에 판매량이 폭발.' },
  { id: 'pr_viral_arg', name: '바이럴 ARG·미스터리 티저', eraId: 'era_00s', unlockMonth: toMonthIndex(2005, 1), costM: 1.2, duration: 3, hypeGain: 24, reach: 0.19, overhypeRisk: 20, audience: '커뮤니티', desc: '폭발적 화제성을 만들지만 본편 실망 시 역풍이 큰 하이리스크 PR.' },

  // 2010s
  { id: 'pr_direct_stream', name: '자체 디지털 쇼케이스 다이렉트', eraId: 'era_10s', unlockMonth: toMonthIndex(2011, 10), costM: 2.1, duration: 3, hypeGain: 25, reach: 0.26, overhypeRisk: 8, audience: '글로벌 팬덤', desc: '중간 미디어 없이 팬들에게 직접 신작·OS 기능을 각인시키는 핵심 채널.' },
  { id: 'pr_creator_seed', name: '스트리머·크리에이터 시딩', eraId: 'era_10s', unlockMonth: toMonthIndex(2014, 1), costM: 3.1, duration: 4, hypeGain: 29, reach: 0.31, overhypeRisk: 13, audience: 'MZ/코어', desc: '대형 방송인의 실플레이 리액션을 통해 멀티/독점작 판매량을 강력 견인.' },
  { id: 'pr_social_blitz', name: '소셜 해시태그·실시간 카운트다운', eraId: 'era_10s', unlockMonth: toMonthIndex(2015, 6), costM: 1.6, duration: 2, hypeGain: 19, reach: 0.23, overhypeRisk: 15, audience: '대중', desc: '출시 직전 기대감을 압축적으로 끌어올리는 단기 소셜 블리츠.' },

  // 2020s
  { id: 'pr_shortform', name: '숏폼 글로벌 동시 런칭 캠페인', eraId: 'era_20s', unlockMonth: toMonthIndex(2020, 3), costM: 4.2, duration: 3, hypeGain: 33, reach: 0.36, overhypeRisk: 19, audience: '전연령', desc: '수억 뷰 숏폼 알고리즘으로 하드웨어 인지도를 단기간에 끌어올림.' },
  { id: 'pr_dayone_pass', name: '구독 패스 데이원 번들 PR', eraId: 'era_20s', unlockMonth: toMonthIndex(2021, 1), costM: 5.5, duration: 5, hypeGain: 30, reach: 0.34, overhypeRisk: 7, audience: '구독자/코어', desc: '긴 지속시간과 낮은 백래시 리스크로 설치 기반을 안정적으로 확대.' },
];
