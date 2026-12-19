/*!
 * saju-engine.js — 2027 정미년(丁未年) 신년운세용 만세력·사주 계산 엔진
 * 순수 클라이언트 JS. 외부 API·외부 라이브러리 없음.
 *
 * 계산 기준
 *  - 년주: 입춘(태양 황경 315°) 시각 기준
 *  - 월주: 24절기 중 12절(입춘·경칩·청명 … 소한) 시각 기준 + 오호둔법
 *  - 일주: 율리우스일수(JDN) 기준 60갑자 (1900-01-01 甲戌일 앵커)
 *  - 시주: 오서둔법. 자시(23:00~01:00)는 생일 날짜 그대로(자정 기준) 계산
 *  - 시각 기준: 한국 표준시(KST, UTC+9). 서머타임 미반영.
 *  - 절기 시각: VSOP87 지구 황경(약 60항) 근사 + ΔT 보정 → 오차 수십 초 내외
 */
(function (global) {
  'use strict';

  // ───────────────────────── 상수 ─────────────────────────
  var STEMS = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
  var STEMS_KO = ['갑', '을', '병', '정', '무', '기', '경', '신', '임', '계'];
  var BRANCHES = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
  var BRANCHES_KO = ['자', '축', '인', '묘', '진', '사', '오', '미', '신', '유', '술', '해'];
  var ANIMALS = ['쥐', '소', '호랑이', '토끼', '용', '뱀', '말', '양', '원숭이', '닭', '개', '돼지'];

  var ELEM_KO = ['목', '화', '토', '금', '수'];
  var ELEM_H = ['木', '火', '土', '金', '水'];
  var ELEM_KEYS = ['mok', 'hwa', 'to', 'geum', 'su'];

  // 천간 → 오행 index (0목 1화 2토 3금 4수)
  var STEM_ELEM = [0, 0, 1, 1, 2, 2, 3, 3, 4, 4];
  // 지지 → 오행 index
  var BRANCH_ELEM = [4, 2, 0, 0, 2, 1, 1, 2, 3, 3, 2, 4];

  var HOURS = [
    { name: '자시', hanja: '子時', range: '23:00 ~ 01:00' },
    { name: '축시', hanja: '丑時', range: '01:00 ~ 03:00' },
    { name: '인시', hanja: '寅時', range: '03:00 ~ 05:00' },
    { name: '묘시', hanja: '卯時', range: '05:00 ~ 07:00' },
    { name: '진시', hanja: '辰時', range: '07:00 ~ 09:00' },
    { name: '사시', hanja: '巳時', range: '09:00 ~ 11:00' },
    { name: '오시', hanja: '午時', range: '11:00 ~ 13:00' },
    { name: '미시', hanja: '未時', range: '13:00 ~ 15:00' },
    { name: '신시', hanja: '申時', range: '15:00 ~ 17:00' },
    { name: '유시', hanja: '酉時', range: '17:00 ~ 19:00' },
    { name: '술시', hanja: '戌時', range: '19:00 ~ 21:00' },
    { name: '해시', hanja: '亥時', range: '21:00 ~ 23:00' }
  ];
  // 시진 대표 시각 (시 단위)
  var HOUR_MID = [0.5, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22];

  // 월 경계 절기: 소한(285°)부터 대설(255°)까지 달력 순
  var MONTH_LONS = [285, 315, 345, 15, 45, 75, 105, 135, 165, 195, 225, 255];
  var MONTH_BRANCH = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 0]; // 축 인 묘 진 사 오 미 신 유 술 해 자

  // ───────────────────────── 천문 계산 (태양 황경·절기) ─────────────────────────
  // VSOP87 지구 황경 L 계열 (Meeus, Astronomical Algorithms 부록 III 발췌)
  var EARTH_L0 = [
    [175347046, 0, 0], [3341656, 4.6692568, 6283.07585], [34894, 4.6261, 12566.1517],
    [3497, 2.7441, 5753.3849], [3418, 2.8289, 3.5231], [3136, 3.6277, 77713.7715],
    [2676, 4.4181, 7860.4194], [2343, 6.1352, 3930.2097], [1324, 0.7425, 11506.7698],
    [1273, 2.0371, 529.691], [1199, 1.1096, 1577.3435], [990, 5.233, 5884.927],
    [902, 2.045, 26.298], [857, 3.508, 398.149], [780, 1.179, 5223.694],
    [753, 2.533, 5507.553], [505, 4.583, 18849.228], [492, 4.205, 775.523],
    [357, 2.92, 0.067], [317, 5.849, 11790.629], [284, 1.899, 796.298],
    [271, 0.315, 10977.079], [243, 0.345, 5486.778], [206, 4.806, 2544.314],
    [205, 1.869, 5573.143], [202, 2.458, 6069.777], [156, 0.833, 213.299],
    [132, 3.411, 2942.463], [126, 1.083, 20.775], [115, 0.645, 0.98],
    [103, 0.636, 4694.003], [102, 0.976, 15720.839], [102, 4.267, 7.114],
    [99, 6.21, 2146.17], [98, 0.68, 155.42], [86, 5.98, 161000.69],
    [85, 1.3, 6275.96], [85, 3.67, 71430.7], [80, 1.81, 17260.15],
    [79, 3.04, 12036.46], [75, 1.76, 5088.63], [74, 3.5, 3154.69],
    [74, 4.68, 801.82], [70, 0.83, 9437.76], [62, 3.98, 8827.39],
    [61, 1.82, 7084.9], [57, 2.78, 6286.6], [56, 4.39, 14143.5],
    [56, 3.47, 6279.55], [52, 0.19, 12139.55], [52, 1.33, 1748.02],
    [51, 0.28, 5856.48], [49, 0.49, 1194.45], [41, 5.37, 8429.24],
    [41, 2.4, 19651.05], [39, 6.17, 10447.39], [37, 6.04, 10213.29],
    [37, 2.57, 1059.38], [36, 1.71, 2352.87], [36, 1.78, 6812.77],
    [33, 0.59, 17789.85], [30, 0.44, 83996.85], [30, 2.74, 1349.87],
    [25, 3.16, 4690.48]
  ];
  var EARTH_L1 = [
    [628331966747, 0, 0], [206059, 2.678235, 6283.07585], [4303, 2.6351, 12566.1517],
    [425, 1.59, 3.523], [119, 5.796, 26.298], [109, 2.966, 1577.344],
    [93, 2.59, 18849.23], [72, 1.14, 529.69], [68, 1.87, 398.15],
    [67, 4.41, 5507.55], [59, 2.89, 5223.69], [56, 2.17, 155.42],
    [45, 0.4, 796.3], [36, 0.47, 775.52], [29, 2.65, 7.11],
    [21, 5.34, 0.98], [19, 1.85, 5486.78], [19, 4.97, 213.3],
    [17, 2.99, 6275.96], [16, 0.03, 2544.31], [16, 1.43, 2146.17],
    [15, 1.21, 10977.08], [12, 2.83, 1748.02], [12, 3.26, 5088.63],
    [12, 5.27, 1194.45], [12, 2.08, 4694], [11, 0.77, 553.57],
    [10, 1.3, 6286.6], [10, 4.24, 1349.87], [9, 2.7, 242.73],
    [9, 5.64, 951.72], [8, 5.3, 2352.87], [6, 2.65, 9437.76],
    [6, 4.67, 4690.48]
  ];
  var EARTH_L2 = [
    [52919, 0, 0], [8720, 1.0721, 6283.0758], [309, 0.867, 12566.1517],
    [27, 0.05, 3.52], [24, 1.62, 26.3], [16, 5.81, 1577.34],
    [11, 3.49, 18849.23], [10, 2.11, 529.69], [6, 4.94, 5507.55],
    [4, 2.38, 5223.69]
  ];
  var EARTH_L3 = [[289, 5.84, 6283.0758], [21, 2.44, 12566.1517], [6, 1.52, 3.52]];
  var EARTH_L4 = [[114, 3.14, 6283.0758], [4, 3.75, 12566.1517]];
  var EARTH_L5 = [[1, 4.28, 6283.0758]];

  function rad(d) { return d * Math.PI / 180; }
  function deg(r) { return r * 180 / Math.PI; }
  function norm360(x) { x = x % 360; return x < 0 ? x + 360 : x; }
  function angDiff(a, b) { var d = (a - b) % 360; if (d > 180) d -= 360; if (d < -180) d += 360; return d; }

  function vsopSum(terms, tau) {
    var s = 0;
    for (var i = 0; i < terms.length; i++) {
      s += terms[i][0] * Math.cos(terms[i][1] + terms[i][2] * tau);
    }
    return s;
  }

  // 태양의 시황경(apparent longitude, 도) — JDE(TT)
  function sunApparentLon(jde) {
    var tau = (jde - 2451545.0) / 365250.0;
    var L = (vsopSum(EARTH_L0, tau) +
      vsopSum(EARTH_L1, tau) * tau +
      vsopSum(EARTH_L2, tau) * tau * tau +
      vsopSum(EARTH_L3, tau) * tau * tau * tau +
      vsopSum(EARTH_L4, tau) * Math.pow(tau, 4) +
      vsopSum(EARTH_L5, tau) * Math.pow(tau, 5)) / 1e8; // rad
    var theta = deg(L) + 180; // 지구 황경 + 180 = 태양 지심 황경
    var T = (jde - 2451545.0) / 36525.0;
    var omega = 125.04452 - 1934.136261 * T + 0.0020708 * T * T + T * T * T / 450000;
    var Ls = 280.4665 + 36000.7698 * T;
    var Lm = 218.3165 + 481267.8813 * T;
    var dpsi = (-17.20 * Math.sin(rad(omega)) - 1.32 * Math.sin(rad(2 * Ls)) -
      0.23 * Math.sin(rad(2 * Lm)) + 0.21 * Math.sin(rad(2 * omega))) / 3600; // 도
    var aberration = -20.4898 / 3600; // 도
    var fk5 = -0.09033 / 3600; // 도
    return norm360(theta + fk5 + dpsi + aberration);
  }

  // ΔT = TT − UT (초). Espenak & Meeus 다항식.
  function deltaTSeconds(y) {
    var t;
    if (y < 1920) { t = y - 1900; return -2.79 + 1.494119 * t - 0.0598939 * t * t + 0.0061966 * t * t * t - 0.000197 * t * t * t * t; }
    if (y < 1941) { t = y - 1920; return 21.20 + 0.84493 * t - 0.076100 * t * t + 0.0020936 * t * t * t; }
    if (y < 1961) { t = y - 1950; return 29.07 + 0.407 * t - t * t / 233 + t * t * t / 2547; }
    if (y < 1986) { t = y - 1975; return 45.45 + 1.067 * t - t * t / 260 - t * t * t / 718; }
    if (y < 2005) { t = y - 2000; return 63.86 + 0.3345 * t - 0.060374 * t * t + 0.0017275 * t * t * t + 0.000651814 * t * t * t * t + 0.00002373599 * Math.pow(t, 5); }
    if (y < 2050) { t = y - 2000; return 62.92 + 0.32217 * t + 0.005589 * t * t; }
    t = (y - 1820) / 100; return -20 + 32 * t * t - 0.5628 * (2150 - y);
  }

  // 그레고리력 → 율리우스일 (UT). d는 소수 가능(0.5 = 0h UT의 JD 형식과 동일하게 맞춤).
  // julianDay(2000,1,1) = 2451544.5 (2000-01-01 0h UT)
  function julianDay(y, m, d) {
    if (m <= 2) { y -= 1; m += 12; }
    var A = Math.floor(y / 100);
    var B = 2 - A + Math.floor(A / 4);
    return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + d + B - 1524.5;
  }

  // 특정 황경(도)에 태양이 도달하는 시각을 JDE(TT)로 계산
  function solarTermJDE(year, lon) {
    var steps = ((lon - 285 + 360) % 360) * 1.0146; // 대략적 일수
    var jde = julianDay(year, 1, 1) + 0.5 + steps; // 기준: 1월 6일경 소한
    for (var i = 0; i < 20; i++) {
      var diff = angDiff(sunApparentLon(jde), lon); // sunApparentLon 인자는 TT(JDE)
      jde -= diff / 0.9856473;
      if (Math.abs(diff) < 1e-7) break;
    }
    return jde;
  }

  var _termCache = {};
  // 절기 시각(UTC epoch ms) — KST 변환 전 절대 시각
  function solarTermUTCms(year, lon) {
    var key = year + ':' + lon;
    if (_termCache[key] != null) return _termCache[key];
    var jde = solarTermJDE(year, lon);
    var dt = deltaTSeconds(year + 0.15);
    var jdUT = jde - dt / 86400;
    var ms = (jdUT - 2440587.5) * 86400000;
    _termCache[key] = ms;
    return ms;
  }
  // 절기 시각을 KST '{YYYY-MM-DD HH:mm}' 문자열로 (검증용)
  function solarTermKST(year, lon) {
    var ms = solarTermUTCms(year, lon);
    var d = new Date(ms + 9 * 3600000);
    return fn2(d.getUTCFullYear()) + '-' + fn2(d.getUTCMonth() + 1) + '-' + fn2(d.getUTCDate()) + ' ' +
      fn2(d.getUTCHours()) + ':' + fn2(d.getUTCMinutes());
  }
  function fn2(n) { return (n < 10 ? '0' : '') + n; }

  // ───────────────────────── 사주 계산 ─────────────────────────
  function mod(n, m) { return ((n % m) + m) % m; }

  // KST 벽시계 → UTC epoch ms
  function kstMs(y, m, d, hours) {
    return Date.UTC(y, m - 1, d, 0, 0) + hours * 3600000 - 9 * 3600000;
  }

  function pillars(y, m, d, hourBranch) {
    var hh = (hourBranch == null) ? 12 : HOUR_MID[hourBranch];
    var birthMs = kstMs(y, m, d, hh);

    // 년주: 입춘 기준
    var ipchun = solarTermUTCms(y, 315);
    var sajuYear = birthMs < ipchun ? y - 1 : y;
    var yIdx = mod(sajuYear - 4, 60);
    var yearStem = yIdx % 10, yearBranch = yIdx % 12;

    // 월주: 절입 시각 기준
    var best = null;
    for (var yi = y - 1; yi <= y; yi++) {
      for (var k = 0; k < 12; k++) {
        var t = solarTermUTCms(yi, MONTH_LONS[k]);
        if (t <= birthMs && (!best || t > best.t)) {
          best = { t: t, branch: MONTH_BRANCH[k], lon: MONTH_LONS[k], year: yi };
        }
      }
    }
    var monthBranch = best.branch;
    var offset = mod(monthBranch - 2, 12); // 인월=0
    var monthStem = mod((yearStem % 5) * 2 + 2 + offset, 10);

    // 일주: JDN 기준 (1900-01-01 = 甲戌 = index 10 → (JDN + 49) mod 60)
    var jdn = Math.round(julianDay(y, m, d) + 0.5);
    var dIdx = mod(jdn + 49, 60);
    var dayStem = dIdx % 10, dayBranch = dIdx % 12;

    // 시주
    var hour = null;
    if (hourBranch != null) {
      var hourStem = mod((dayStem % 5) * 2 + hourBranch, 10);
      hour = { stem: hourStem, branch: hourBranch };
    }

    return {
      input: { y: y, m: m, d: d, hourBranch: hourBranch, hour: hh },
      birthMs: birthMs,
      sajuYear: sajuYear,
      monthLon: best.lon,
      year: { stem: yearStem, branch: yearBranch },
      month: { stem: monthStem, branch: monthBranch },
      day: { stem: dayStem, branch: dayBranch },
      hour: hour
    };
  }

  function gz(stem, branch) {
    return {
      stem: STEMS[stem], branch: BRANCHES[branch],
      ko: STEMS_KO[stem] + BRANCHES_KO[branch],
      hanja: STEMS[stem] + BRANCHES[branch]
    };
  }

  // 십성 (dayStem 기준 otherStem)
  function tenGod(dayStem, otherStem) {
    var de = STEM_ELEM[dayStem], oe = STEM_ELEM[otherStem];
    var same = (dayStem % 2) === (otherStem % 2);
    if (oe === de) return same ? '비견' : '겁재';
    if (oe === (de + 1) % 5) return same ? '식신' : '상관';
    if (oe === (de + 2) % 5) return same ? '편재' : '정재';
    if (de === (oe + 2) % 5) return same ? '편관' : '정관';
    return same ? '편인' : '정인'; // de === (oe+1)%5
  }

  // 2027 未(7) 와 다른 지지의 관계
  function branchRel(b) {
    var w = 7; // 未
    if (b === w) return { score: 2, text: '기운이 겹치는 달' };
    if ((w + b) % 12 === 1) return { score: 5, text: '일지와 육합(六合)' };
    if (mod(w - b, 12) === 6) return { score: -6, text: '일지와 충(沖)' };
    if (b % 4 === w % 4) return { score: 4, text: '일지와 삼합(三合) 기운' };
    if (b === 1 || b === 10) return { score: -3, text: '일지와 형(刑)' };
    if (b === 0) return { score: -2, text: '일지와 해(害)' };
    return { score: 0, text: '무난한 달' };
  }
  // 일반 지지 두 개의 관계 (월지 ↔ 일지)
  function relBetween(a, b) {
    if (a === b) return { score: 1, text: '기운이 겹침' };
    if ((a + b) % 12 === 1) return { score: 3, text: '일지와 육합(六合)' };
    if (mod(a - b, 12) === 6) return { score: -3, text: '일지와 충(沖)' };
    if (a % 4 === b % 4) return { score: 2, text: '일지와 삼합(三合)' };
    return { score: 0, text: '' };
  }

  // ───────────────────────── 운세 데이터 ─────────────────────────
  var DAY_MASTER_TEXT = {
    0: '하늘을 향해 곧게 자라는 큰 나무 — 주도적이고 책임감이 강한 편이에요.',
    1: '담벼락을 타고 오르는 덩굴 — 부드럽지만 끈질긴 생명력이 있어요.',
    2: '온 세상을 비추는 태양 — 밝고 열정적이며 표현이 솔직해요.',
    3: '어둠을 밝히는 촛불 — 섬세하고 직관이 좋으며 속이 따뜻해요.',
    4: '큰 산처럼 든든한 흙 — 포용력이 크고 신뢰를 주는 편이에요.',
    5: '곡식을 키우는 밭흙 — 현실감각이 좋고 주변을 꼼꼼히 챙겨요.',
    6: '단단한 쇠와 칼 — 결단력이 있고 의리를 중시해요.',
    7: '반짝이는 보석 — 감각이 예민하고 자기만의 기준이 확실해요.',
    8: '큰 바다와 강 — 지혜롭고 포용력이 있으며 유연해요.',
    9: '이슬과 단비 — 감수성이 풍부하고 직관과 잠재력이 커요.'
  };

  // 2027 丁(정화)이 일간에게 들어오는 십성별 해설
  var SIPSUNG = {
    '비견': {
      keywords: ['자기주도', '독립', '동료'],
      score: 4,
      summary: '2027년은 \'나\'의 기운이 힘을 받는 해예요. 내 판단대로 밀고 나가기 좋지만, 동료·경쟁자와의 페이스 조절이 관건이에요.',
      wealth: '재물운은 평탄해요. 내가 번 만큼 지키는 게 관건이라 지출 기록을 붙여두면 좋아요.',
      career: '새로운 일을 시작하고 주도권을 잡기 쉬워요. 다만 혼자 다 하려다 지치지 않게 나눠 맡기세요.',
      social: '동료·친구와 어깨를 나란히 하거나 경쟁할 일이 생겨요. 비교보다 협력에 집중하면 관계가 돈독해져요.',
      health: '체력은 무난하지만 의욕이 앞서 무리하기 쉬워요. 수면 시간만 지켜도 컨디션이 유지돼요.'
    },
    '겁재': {
      keywords: ['변동', '지출 주의', '동업 조심'],
      score: -3,
      summary: '2027년은 경쟁과 변화의 기운이 함께 들어와요. 기회는 많지만 지출·동업·보증에는 한 박자 신중해야 해요.',
      wealth: '돈 들어올 일과 나갈 일이 함께 커져요. 큰 지출·보증·동업은 한 번 더 확인하는 게 안전해요.',
      career: '경쟁이 붙고 역할이 바뀔 수 있어요. 기록을 남기며 내 성과를 분명히 해두세요.',
      social: '친한 사이일수록 돈거래나 이해가 얽히면 틀어지기 쉬워요. 선을 지키면 오히려 관계가 단단해져요.',
      health: '스트레스와 과로로 컨디션이 들쭉날쭉할 수 있어요. 잠과 식사를 규칙적으로 챙기세요.'
    },
    '식신': {
      keywords: ['표현', '여유', '건강'],
      score: 8,
      summary: '2027년은 내 안의 재능과 여유가 밖으로 흐르는 해예요. 즐기며 하는 일이 성과와 인연으로 이어져요.',
      wealth: '재능과 활동이 자연스레 수입으로 이어져요. 꾸준히 쌓는 실속형 수입에 좋은 해예요.',
      career: '내가 좋아하고 잘하는 일을 펼치기 좋아요. 표현·콘텐츠·서비스처럼 손이 가는 분야에서 성과가 나요.',
      social: '유쾌한 기운 덕에 사람들이 편하게 다가와요. 식사·취미 모임에서 좋은 인연이 생겨요.',
      health: '심신이 편안하고 식욕이 좋아지는 해예요. 과식·과음만 조심하면 더 좋아요.'
    },
    '상관': {
      keywords: ['재능 발산', '도전', '말조심'],
      score: 5,
      summary: '2027년은 재능과 표현욕이 확 올라오는 해예요. 도전하기 좋지만 윗사람·말다툼에서는 말을 아끼는 게 좋아요.',
      wealth: '재능이 돈이 되는 해예요. 부업·창작·영업에서 실적이 나지만 과한 욕심은 화를 키워요.',
      career: '새로운 시도와 변화의 기운이 있어요. 다만 직장 관계에서는 직설적인 표현을 한 번만 눌러주세요.',
      social: '매력이 돋보여 인기가 따르지만, 말이 세면 오해도 생겨요. 진심을 다정하게 전하세요.',
      health: '열정이 넘쳐 밤늦게까지 몰두하기 쉬워요. 목·피부·수면 컨디션을 틈틈이 살피세요.'
    },
    '정재': {
      keywords: ['안정 수입', '실속', '내실'],
      score: 8,
      summary: '2027년은 실속과 안정이 들어오는 해예요. 작아 보여도 꾸준히 쌓는 것이 큰 성과로 돌아와요.',
      wealth: '안정적인 수입·저축에 가장 좋은 해예요. 고정 수입을 관리하고 실속형 지출을 지켜보세요.',
      career: '맡은 일을 성실히 해내면 인정받는 해예요. 계약·정산처럼 숫자가 걸린 일은 꼼꼼히 확인하세요.',
      social: '신뢰감 있고 믿을 만한 사람으로 비쳐요. 소개·중매 같은 든든한 인연이 들어오기 좋아요.',
      health: '생활 리듬이 안정되고 컨디션이 고른 편이에요. 규칙적인 식사와 가벼운 걷기로 유지하세요.'
    },
    '편재': {
      keywords: ['기회', '부수입', '과욕 주의'],
      score: 3,
      summary: '2027년은 뜻밖의 기회와 부수입이 들어오는 해예요. 발 빠르게 잡되 투기·과욕은 경계하세요.',
      wealth: '부수입·외주·영업처럼 움직여야 나오는 돈에 좋아요. 큰 투자는 나눠서, 확인 후에 움직이세요.',
      career: '활동 범위가 넓어지고 새 거래·기회가 생겨요. 조건은 문서로 남기고 서두르지 마세요.',
      social: '활동적이고 호탕한 매력이 통하는 해예요. 약속이 겹치면 관계에도 흠이 생길 수 있어요.',
      health: '바빠지면서 식사·수면이 불규칙해지기 쉬워요. 무리한 일정은 하루 비워가며 조절하세요.'
    },
    '정관': {
      keywords: ['승진', '책임', '명예'],
      score: 7,
      summary: '2027년은 책임과 명예가 올라가는 해예요. 규칙과 절차를 지키면 좋은 자리와 평가가 따라와요.',
      wealth: '성실하게 일한 만큼 안정적으로 들어와요. 급여·상여를 점검하고 공과금·보험을 정리하기 좋아요.',
      career: '승진·자격·계약 같은 좋은 소식이 기대돼요. 윗사람과의 신뢰를 쌓고 서류·절차를 꼼꼼히 챙기세요.',
      social: '책임감 있고 예의 바른 모습이 호감을 줘요. 공적인 자리에서 좋은 인연을 만나기 쉬워요.',
      health: '무난한 편이지만 책임감으로 어깨·목이 뻐근해질 수 있어요. 틈틈이 스트레칭하세요.'
    },
    '편관': {
      keywords: ['변화', '압박 돌파', '건강 관리'],
      score: 1,
      summary: '2027년은 압박과 변화 속에서 크는 해예요. 부담이 크지만 버텨내면 실력과 자리가 한 단계 올라가요.',
      wealth: '수입이 성과에 따라 들쭉날쭉할 수 있어요. 비상금을 남겨두고 고정 지출을 줄이면 든든해요.',
      career: '시험·평가·고난도 과제가 몰릴 수 있어요. 작은 목표로 쪼개 하나씩 끝내면 성장의 해가 돼요.',
      social: '강한 인연이나 라이벌이 등장할 수 있어요. 감정적으로 맞서기보다 한 걸음 물러서면 존경을 받아요.',
      health: '긴장과 과로가 쌓이기 쉬운 해예요. 수면과 스트레스 관리를 평소보다 신경 쓰세요.'
    },
    '정인': {
      keywords: ['귀인', '공부', '문서'],
      score: 7,
      summary: '2027년은 나를 돕는 귀인과 배움의 기운이 들어오는 해예요. 문서·자격·공부에 좋은 기회가 와요.',
      wealth: '큰 돈보다는 도움과 지원이 들어오는 해예요. 지원금·혜택·보험금처럼 받을 수 있는 돈을 꼼꼼히 챙기세요.',
      career: '자격증·교육·시험에 좋은 해예요. 윗사람이나 스승의 조언이 결정적인 도움이 돼요.',
      social: '어른·선배·멘토의 도움이 따르고 따뜻한 관계가 늘어요. 감사 표현을 아끼지 않으면 더 좋아요.',
      health: '회복력이 좋아지고 마음이 안정돼요. 규칙적인 수면과 산책이 몸의 기운을 살려줘요.'
    },
    '편인': {
      keywords: ['직관', '아이디어', '집중'],
      score: 2,
      summary: '2027년은 직관과 아이디어가 번뜩이는 해예요. 혼자 몰입하기 좋지만 변덕과 고립은 조심하세요.',
      wealth: '생각지 못한 곳에서 작은 수입이 들어올 수 있어요. 충동 지출만 막으면 실속은 나쁘지 않아요.',
      career: '전문기술·연구·기획처럼 깊이 파고드는 일에서 성과가 나요. 결정을 미루지 말고 마감을 정해두세요.',
      social: '혼자가 편해지는 해예요. 마음이 통하는 한두 명과의 깊은 관계면 충분해요.',
      health: '생각이 많아져 잠이 얕아지기 쉬워요. 잠들기 전 화면을 멀리하고 호흡을 가다듬어 보세요.'
    }
  };

  // 개운템 세트 — 오행별 쿠팡 파트너스 링크
  var ITEM_SETS = {
    mok: {
      key: 'mok', elem: '목', label: '木(목)', badge: '원목 · 자세 균형',
      intro: '목(木)은 성장·시작·유연함의 기운이에요. 앉은 자세와 몸의 균형을 받쳐주는 원목·받침 아이템으로 2027년의 시작 기운을 채워보세요.',
      items: [
        {
          name: '셀링온 발받침대', tag: '편안한 자세 · 원목/데스크 균형',
          pitch: '책상 아래 발을 편히 올려 자세를 정돈해 주는 발받침대예요. 하루 종일 앉아 일하는 날에 특히 잘 맞아요.',
          url: 'https://link.coupang.com/a/jAmwL8h3BY'
        }
      ]
    },
    hwa: {
      key: 'hwa', elem: '화', label: '火(화)', badge: '온기 · 활력 보충',
      intro: '화(火)는 온기·활력·표현의 기운이에요. 몸을 따뜻하게 지켜주는 보온 아이템으로 2027년의 온기를 채워보세요.',
      items: [
        {
          name: '토끼털 보온 물주머니 2세트', tag: '따뜻한 온기 · 활력 보충',
          pitch: '손발이 차가운 날 몸을 따뜻하게 데워주는 보온 물주머니 2세트예요. 하나는 집에서, 하나는 챙겨 다니기 좋아요.',
          url: 'https://link.coupang.com/a/jAmTZSe1lc'
        },
        {
          name: '국산 탁텔 넥워머', tag: '따뜻한 온기 · 활력 보충',
          pitch: '목을 따뜻하게 감싸주는 국산 탁텔 넥워머예요. 겨울 바람을 막고 체온을 지키는 데 좋아요.',
          url: 'https://link.coupang.com/a/jAmzhH1YAK'
        }
      ]
    },
    to: {
      key: 'to', elem: '토', label: '土(토)', badge: '안정 · 틈새 막이',
      intro: '토(土)는 중심·안정·경계의 기운이에요. 집안의 온기가 새지 않게 틈새를 막아주는 생활 아이템으로 채워보세요.',
      items: [
        {
          name: '키밍 문풍지', tag: '집안의 안정 · 틈새 막이',
          pitch: '문틈으로 들어오는 찬 바람을 막아 집안 온기를 지켜주는 문풍지예요. 작은 틈부터 막아보세요.',
          url: 'https://link.coupang.com/a/jAmOdyR2Zg'
        }
      ]
    },
    geum: {
      key: 'geum', elem: '금', label: '金(금)', badge: '실속 관리 · 생활 정돈',
      intro: '금(金)은 결단·정리·실속의 기운이에요. 생활 동선을 정돈하고 실속 있게 관리하는 아이템으로 채워보세요.',
      items: [
        {
          name: '로만가구 높이조절 식탁', tag: '실속 관리 · 생활 정돈',
          pitch: '높이를 조절할 수 있어 공간과 생활 동선에 맞게 쓰는 식탁이에요. 집 안을 정리하고 실속 있게 활용하기 좋아요.',
          url: 'https://link.coupang.com/a/jA21k8zWbk'
        },
        {
          name: '바겐 자동차 성에방지커버', tag: '실속 관리 · 생활 정돈',
          pitch: '겨울철 차 앞유리 성에·서리를 막아주는 커버예요. 아침 출근 준비 시간을 줄여주는 생활 정돈 아이템이에요.',
          url: 'https://link.coupang.com/a/jAmBv9jCTc'
        }
      ]
    },
    su: {
      key: 'su', elem: '수', label: '水(수)', badge: '실속 관리 · 생활 정돈',
      intro: '수(水)는 지혜·흐름·유연함의 기운이에요. 생활 동선을 정돈하고 실속 있게 관리하는 아이템으로 채워보세요.',
      items: [
        {
          name: '로만가구 높이조절 식탁', tag: '실속 관리 · 생활 정돈',
          pitch: '높이를 조절할 수 있어 공간과 생활 동선에 맞게 쓰는 식탁이에요. 집 안을 정리하고 실속 있게 활용하기 좋아요.',
          url: 'https://link.coupang.com/a/jA21k8zWbk'
        },
        {
          name: '바겐 자동차 성에방지커버', tag: '실속 관리 · 생활 정돈',
          pitch: '겨울철 차 앞유리 성에·서리를 막아주는 커버예요. 아침 출근 준비 시간을 줄여주는 생활 정돈 아이템이에요.',
          url: 'https://link.coupang.com/a/jAmBv9jCTc'
        }
      ]
    }
  };

  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

  // ───────────────────────── 분석(운세 산출) ─────────────────────────
  function analyze(input) {
    var y = input.year, m = input.month, d = input.day;
    var hourBranch = (input.hourBranch == null) ? null : input.hourBranch;
    var gender = input.gender === 'F' ? 'F' : 'M';

    var p = pillars(y, m, d, hourBranch);
    var dayStem = p.day.stem;
    var dayElem = STEM_ELEM[dayStem];

    // 오행 개수
    var counts = [0, 0, 0, 0, 0];
    function addStem(s) { counts[STEM_ELEM[s]]++; }
    function addBranch(b) { counts[BRANCH_ELEM[b]]++; }
    addStem(p.year.stem); addBranch(p.year.branch);
    addStem(p.month.stem); addBranch(p.month.branch);
    addStem(p.day.stem); addBranch(p.day.branch);
    if (p.hour) { addStem(p.hour.stem); addBranch(p.hour.branch); }
    var total = p.hour ? 8 : 6;
    var pct = counts.map(function (c) { return Math.round(c / total * 100); });

    var minC = Math.min.apply(null, counts);
    var maxC = Math.max.apply(null, counts);
    var weakest = [];
    var strongest = [];
    for (var i = 0; i < 5; i++) {
      if (counts[i] === minC) weakest.push(i);
      if (counts[i] === maxC && maxC >= 2) strongest.push(i);
    }
    var primaryWeak = weakest[0];

    // 십성
    var god = tenGod(dayStem, 3); // 丁 = index 3
    var S = SIPSUNG[god];

    // 부족 오행 보정
    var lackAdjMap = { 0: -1, 1: 10, 2: 9, 3: 3, 4: -5 };
    var lackAdj = lackAdjMap[primaryWeak];
    if (minC === 0 && (primaryWeak === 1 || primaryWeak === 2)) lackAdj += 1;

    // 지지 관계
    var relDay = branchRel(p.day.branch);          // 未 ↔ 일지
    var relYear = branchRel(p.year.branch);        // 未 ↔ 년지
    var heavyAdj = (maxC >= 4) ? -3 : 0;

    var totalScore = clamp(Math.round(58 + S.score + lackAdj + relDay.score + relYear.score * 0.5 + heavyAdj), 55, 96);

    // 기운 보충 문장
    var weakLabel = ELEM_H[primaryWeak] + '(' + ELEM_KO[primaryWeak] + ')';
    var josa = (primaryWeak === 0 || primaryWeak === 3) ? '을' : '를'; // 목·금은 받침 '을'
    var replenish;
    if (primaryWeak === 1) replenish = '2027년 丁未(정미)는 火의 해예요. 부족한 火 기운을 해가 직접 채워주니 기운이 한결 살아나요.';
    else if (primaryWeak === 2) replenish = '2027년 丁未(정미)는 土의 해예요. 부족한 土 기운을 해가 직접 채워주니 중심이 잡히는 한 해가 돼요.';
    else if (primaryWeak === 3) replenish = '2027년 未(미)의 土가 金을 낳아주니, 부족한 金 기운이 조금씩 채워져요.';
    else if (primaryWeak === 0) replenish = '2027년 丁火가 木을 쓰며 기운이 오가는 해예요. 부족한 木은 잠과 휴식으로 챙기면 좋아요.';
    else replenish = '2027년은 火·土의 해라 부족한 水는 더 마르기 쉬워요. 물을 자주 마시고 휴식을 챙기세요.';

    // 운세 4종 점수
    var wealthElem = (dayElem + 2) % 5;       // 일간이 극하는 오행
    var careerElem = (dayElem + 3) % 5;       // 일간을 극하는 오행 (관성): de === (oe+2)%5 → oe = de+3
    var resourceElem = (dayElem + 4) % 5;     // 일간을 생하는 오행 (인성): de === (oe+1)%5 → oe = de+4
    var elem2027 = [1, 2];                     // 丁(火), 未(土)

    function has(list, v) { return list.indexOf(v) >= 0; }

    // 재물운
    var wScore = 62;
    if (has(elem2027, wealthElem)) wScore += 10;
    if (god === '정재') wScore += 12; else if (god === '편재') wScore += 9;
    else if (god === '식신') wScore += 9; else if (god === '상관') wScore += 5;
    else if (god === '정인' || god === '편인') wScore += 3;
    if (counts[wealthElem] === 0) wScore -= 4;
    if (counts[wealthElem] >= 3) wScore -= 3;
    wScore = clamp(Math.round(wScore), 48, 95);

    // 일·직장운
    var cScore = 62;
    if (god === '정관') cScore += 12; else if (god === '편관') cScore += 6;
    else if (god === '정인') cScore += 10; else if (god === '편인') cScore += 6;
    else if (god === '식신' || god === '상관') cScore += 5;
    if (has(elem2027, careerElem)) cScore += 7;
    if (has(elem2027, resourceElem)) cScore += 5;
    if (counts[careerElem] === 0 && (god === '정관' || god === '편관')) cScore += 2;
    cScore = clamp(Math.round(cScore), 48, 95);

    // 대인운
    var sScore = 62;
    if (god === '식신') sScore += 7; else if (god === '상관') sScore += 4;
    else if (god === '정재' || god === '정관' || god === '정인') sScore += 6;
    else if (god === '비견') sScore += 5; else if (god === '겁재') sScore -= 4;
    else if (god === '편인') sScore -= 2;
    sScore += relDay.score * 1.2 + relYear.score * 0.6;
    // 성별에 따른 인연(배우자) 십성 보정: 남성은 재성, 여성은 관성
    var spouseGod = (gender === 'F') ? ['정관', '편관'] : ['정재', '편재'];
    var isSpouseYear = spouseGod.indexOf(god) >= 0;
    if (isSpouseYear) sScore += 5;
    var socialText = S.social + (isSpouseYear ? (gender === 'F'
      ? ' 2027년은 인연(관성)이 들어오는 해라 연애·결혼 이야기가 함께 따라올 수 있어요.'
      : ' 2027년은 인연(재성)이 들어오는 해라 연애·가정에 좋은 소식이 있을 수 있어요.') : '');
    sScore = clamp(Math.round(sScore), 48, 95);

    // 건강운
    var hScore = 62;
    if (primaryWeak === 1 || primaryWeak === 2) hScore += 8; // 2027 온기·중심 보충
    if (primaryWeak === 4) hScore -= 6;
    if (counts[1] >= 3) hScore -= 5;  // 火 과다
    if (counts[4] >= 3) hScore -= 4;  // 水 과다
    if (god === '정인' || god === '정관' || god === '식신') hScore += 5;
    if (god === '편관' || god === '상관') hScore -= 4;
    if (relDay.score <= -3) hScore -= 3;
    hScore = clamp(Math.round(hScore), 48, 95);

    // 좋은 달 / 조심할 달 (2027 정미년 월운: 인월 壬寅 … 축월 癸丑)
    var months = [];
    for (var k = 0; k < 12; k++) {
      var mb = (2 + k) % 12;
      var ms = (8 + k) % 10; // 丁년 인월 = 壬寅(8)
      var relDayM = relBetween(mb, p.day.branch);
      var relYearM = relBetween(mb, p.year.branch);
      var sc = relDayM.score * 1.0 + relYearM.score * 0.5;
      var reasons = [];
      if (relDayM.score >= 2) reasons.push({ s: relDayM.score, t: relDayM.text });
      if (relDayM.score <= -2) reasons.push({ s: relDayM.score, t: relDayM.text });
      if (has(weakest, STEM_ELEM[ms])) { sc += 3; reasons.push({ s: 3, t: '부족한 ' + ELEM_H[STEM_ELEM[ms]] + ' 기운 보충' }); }
      if (has(weakest, BRANCH_ELEM[mb])) { sc += 2; reasons.push({ s: 2, t: '부족한 ' + ELEM_H[BRANCH_ELEM[mb]] + ' 기운 보충' }); }
      if (has(strongest, BRANCH_ELEM[mb]) && maxC >= 3) { sc -= 1; reasons.push({ s: -1, t: ELEM_H[BRANCH_ELEM[mb]] + ' 기운 과다' }); }
      if (has(strongest, STEM_ELEM[ms]) && maxC >= 3) { sc -= 1; reasons.push({ s: -1, t: ELEM_H[STEM_ELEM[ms]] + ' 기운 과다' }); }
      var calMon = k === 11 ? '2028년 1월' : (k + 2) + '월';
      var calShort = k === 11 ? '\'28.1월' : (k + 2) + '월';
      months.push({
        idx: k, label: calMon, short: calShort,
        pillar: STEMS[ms] + BRANCHES[mb], pillarKo: STEMS_KO[ms] + BRANCHES_KO[mb],
        stem: ms, branch: mb, score: sc,
        posReason: reasons.filter(function (r) { return r.s > 0; }).sort(function (a, b) { return b.s - a.s; })[0],
        negReason: reasons.filter(function (r) { return r.s < 0; }).sort(function (a, b) { return a.s - b.s; })[0],
        reasons: reasons
      });
    }
    var sorted = months.slice().sort(function (a, b) { return b.score - a.score; });
    var goodMonths = sorted.slice(0, 2).map(function (mo) {
      return { label: mo.label, short: mo.short, pillar: mo.pillar, reason: mo.posReason ? mo.posReason.t : '무난한 흐름' };
    });
    var cautionMonths = sorted.slice(-2).reverse().map(function (mo) {
      return { label: mo.label, short: mo.short, pillar: mo.pillar, reason: mo.negReason ? mo.negReason.t : '흐름이 다소 무거움' };
    });

    // 개운템
    var itemSet = ITEM_SETS[ELEM_KEYS[primaryWeak]];
    var tieNote = weakest.length > 1 ? ('함께 부족: ' + weakest.slice(1).map(function (i) { return ELEM_H[i] + '(' + ELEM_KO[i] + ')'; }).join(', ')) : '';
    var weakSentence = '가장 부족한 오행은 ' + weakLabel + '예요.' + (weakest.length > 1 ? ' (' + tieNote + ')' : '');
    var itemNote = '2027년 丁未(정미)는 火·土의 해예요. ' + (primaryWeak === 1 || primaryWeak === 2
      ? '올해 기운이 부족한 ' + weakLabel + josa + ' 직접 채워주니 개운템과 함께라면 더 좋아요.'
      : '부족한 ' + weakLabel + josa + ' 스스로 챙길 때 채워져요. 작은 생활 아이템부터 시작해 보세요.');

    var hour = p.hour ? {
      stem: p.hour.stem, branch: p.hour.branch,
      hanja: STEMS[p.hour.stem] + BRANCHES[p.hour.branch],
      ko: STEMS_KO[p.hour.stem] + BRANCHES_KO[p.hour.branch],
      stemElem: STEM_ELEM[p.hour.stem], branchElem: BRANCH_ELEM[p.hour.branch],
      god: tenGod(dayStem, p.hour.stem),
      hourName: HOURS[p.hour.branch].name
    } : null;

    function pillarObj(o) {
      return {
        stem: o.stem, branch: o.branch,
        hanja: STEMS[o.stem] + BRANCHES[o.branch],
        ko: STEMS_KO[o.stem] + BRANCHES_KO[o.branch],
        stemElem: STEM_ELEM[o.stem], branchElem: BRANCH_ELEM[o.branch],
        stemKo: STEMS_KO[o.stem], branchKo: BRANCHES_KO[o.branch],
        stemHanja: STEMS[o.stem], branchHanja: BRANCHES[o.branch],
        stemElemKo: ELEM_KO[STEM_ELEM[o.stem]], branchElemKo: ELEM_KO[BRANCH_ELEM[o.branch]],
        god: tenGod(dayStem, o.stem)
      };
    }

    return {
      input: { year: y, month: m, day: d, hourBranch: hourBranch, gender: gender },
      sajuYear: p.sajuYear,
      pillars: {
        year: pillarObj(p.year), month: pillarObj(p.month), day: pillarObj(p.day), hour: hour ? pillarObj(p.hour) : null
      },
      hourName: p.hour ? HOURS[p.hour.branch].name + ' (' + HOURS[p.hour.branch].range + ')' : null,
      gender: gender,
      yearGZ: { hanja: STEMS[p.year.stem] + BRANCHES[p.year.branch], ko: STEMS_KO[p.year.stem] + BRANCHES_KO[p.year.branch], animal: ANIMALS[p.year.branch] },
      monthGZ: { hanja: STEMS[p.month.stem] + BRANCHES[p.month.branch], ko: STEMS_KO[p.month.stem] + BRANCHES_KO[p.month.branch] },
      dayGZ: { hanja: STEMS[p.day.stem] + BRANCHES[p.day.branch], ko: STEMS_KO[p.day.stem] + BRANCHES_KO[p.day.branch], animal: ANIMALS[p.day.branch] },
      hourGZ: p.hour ? { hanja: STEMS[p.hour.stem] + BRANCHES[p.hour.branch], ko: STEMS_KO[p.hour.stem] + BRANCHES_KO[p.hour.branch] } : null,
      dayMaster: {
        stemIdx: dayStem,
        hanja: STEMS[dayStem], ko: STEMS_KO[dayStem],
        elemIdx: dayElem, elemH: ELEM_H[dayElem], elemKo: ELEM_KO[dayElem],
        title: STEMS[dayStem] + ELEM_H[dayElem] + '(' + STEMS_KO[dayStem] + ELEM_KO[dayElem] + ')',
        yinYang: dayStem % 2 === 0 ? '양(陽)' : '음(陰)',
        text: DAY_MASTER_TEXT[dayStem]
      },
      elements: {
        counts: counts, total: total, pct: pct,
        minCount: minC, maxCount: maxC,
        weakest: weakest, strongest: strongest,
        primaryWeak: primaryWeak,
        weakLabel: weakLabel,
        weakSentence: weakSentence,
        tieNote: tieNote
      },
      god: god,
      fortune: {
        yearLabel: '2027 정미(丁未)년',
        score: totalScore,
        keywords: S.keywords,
        summary: S.summary + ' ' + replenish,
        replenish: replenish,
        wealth: { score: wScore, text: S.wealth },
        career: { score: cScore, text: S.career },
        social: { score: sScore, text: socialText },
        health: { score: hScore, text: S.health },
        goodMonths: goodMonths,
        cautionMonths: cautionMonths,
        allMonths: months
      },
      itemSet: itemSet,
      itemNote: itemNote,
      itemTieNote: tieNote
    };
  }

  var api = {
    STEMS: STEMS, STEMS_KO: STEMS_KO, BRANCHES: BRANCHES, BRANCHES_KO: BRANCHES_KO,
    ELEM_KO: ELEM_KO, ELEM_H: ELEM_H, HOURS: HOURS,
    pillars: pillars,
    analyze: analyze,
    tenGod: tenGod,
    solarTermUTCms: solarTermUTCms,
    solarTermKST: solarTermKST,
    julianDay: julianDay,
    sunApparentLon: sunApparentLon,
    _itemSets: ITEM_SETS
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.SajuEngine = api;
})(typeof window !== 'undefined' ? window : this);
