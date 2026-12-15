// Creality 공식 영상·문서 (기종별, student=기본편 / teacher=고급편: 교사 화면과 학생 화면의 고급편 탭에 쓴다)
// - 영상: Creality 공식 A/S 유튜브 채널(Creality After-sale) / 문서: wiki.creality.com
// - captions: 유튜브 자막(영어 자동 자막 포함)이 있는지 2026-12-15에 확인한 값. 없는 영상은 자막을 켤 수 없다.
// - topic "filament"는 필라멘트 교체 화면에도 함께 보여 준다.

const video = (id, title, original, captions, topic = "") => ({ type: "video", id, title, original, captions, topic });
const doc = (url, title, original, topic = "") => ({ type: "doc", url, title, original, topic });

export const officialMedia = {
  K1C: {
    student: [
      video("iP5FkRTpIyU", "기본 사용법", "K1C Operation video", true),
      video("plioBsiCTkc", "출력 중 필라멘트 교체", "Service Tutorial K1C Replacing Filament During Printing", false, "filament"),
      doc("https://wiki.creality.com/en/k1-flagship-series/k1c/load-unload-replace-filament", "필라멘트 넣기·빼기·교체", "K1C/K1C 2025 Load/Unload/Replace Filament", "filament"),
      doc("https://wiki.creality.com/en/k1-flagship-series/k1c/troubleshooting/plate-use-and-maintenance", "출력판 사용·관리", "K1C Plate Usage and Maintenance"),
    ],
    teacher: [
      video("4g7iAuLft8U", "개봉·설치 (K1C 2025)", "K1C 2025 UNBOX & SETUP", false),
      video("WJDVvHWPKD4", "레벨링", "Service Tutorial K1C Leveling", false),
      video("mjHXjQ1CWNI", "압출기 걸림 (K1 시리즈 공통)", "Service Tutorial K1 Series Extruder Jamming", false),
      video("5M8DOHWg7cg", "튜브 청소", "Service Tutorial K1C Cleaning Tube", false),
      doc("https://wiki.creality.com/en/k1-flagship-series/k1c/troubleshooting/filament-clogging", "필라멘트 공급 불량·막힘", "K1C Filament Feeding Issue / Filament Clogging Issue"),
      doc("https://wiki.creality.com/en/k1-flagship-series/k1c/troubleshooting/filament-clogged-in-the-extruder", "압출기 안에서 막힘", "K1C Filament Clogged in the Extruder"),
      doc("https://wiki.creality.com/en/k1-flagship-series/k1c/maintenance-tips", "정기 점검", "K1C/K1C 2025 Maintenance Tips"),
      doc("https://wiki.creality.com/en/k1-flagship-series/k1c", "기종 위키 (오류 코드 포함)", "K1C/K1C 2025 3D Printer"),
      doc("https://www.youtube.com/playlist?list=PLW9O3eZmo5E2_wB0X3iZSYp0lgZTXPsF3", "전체 영상 모음 (재생목록)", "K1C Related tutorials"),
    ],
  },
  "K1 Max": {
    student: [
      video("fcfT_iS6GL0", "기본 사용법", "K1 Max Operation video", true),
      video("YsokEgT0Ol8", "출력 중 필라멘트 교체", "Service Tutorial K1 Max Replacing Filament During Printing", false, "filament"),
      doc("https://wiki.creality.com/en/k1-flagship-series/k1-max/quick-start-guide/load-filament", "필라멘트 넣기", "K1 Max Load Filament", "filament"),
      doc("https://wiki.creality.com/en/k1-flagship-series/k1-max/quick-start-guide/unload-filament", "필라멘트 빼기", "K1 Max Unload Filament", "filament"),
      doc("https://wiki.creality.com/en/k1-flagship-series/k1-max/quick-start-guide/change-filament", "다 떨어졌을 때 교체", "K1 Max Replace filament when it is ran out", "filament"),
      doc("https://wiki.creality.com/en/k1-flagship-series/k1-max/troubleshooting/cannot-read-the-usb-disk", "USB를 읽지 못할 때", "K1 Max Unable to Read The USB Disk"),
    ],
    teacher: [
      video("rjmgqkEj_Ew", "레벨링", "Service Tutorial K1 MAX Leveling Printing", false),
      video("mjHXjQ1CWNI", "압출기 걸림 (K1 시리즈 공통)", "Service Tutorial K1 Series Extruder Jamming", false),
      video("iqziu-qJfcs", "막힘 뚫기", "Service tutorial K1 Max Plug cleaning", true),
      video("arJb0RUPlL0", "목(스로트) 청소·노즐 교체 (구형 노즐)", "Service Tutorial K1 MAX Clean the throat and replace the nozzle", false),
      doc("https://wiki.creality.com/en/k1-flagship-series/k1-max/troubleshooting/filament-feed-issue", "공급 불량·막힘 처리", "K1 Max Filament Feed Issue / Clog Handling Procedure"),
      doc("https://wiki.creality.com/en/k1-flagship-series/k1-max/troubleshooting/hotend-clogging-toubleshooting-after-printing-abs-by-k1-series-machine", "ABS 출력 후 막힘", "Hotend Clogging Troubleshooting After Printing ABS"),
      doc("https://wiki.creality.com/en/k1-flagship-series/k1-max/troubleshooting/leveling-trouble-shooting", "레벨링 문제", "K1 Max leveling Troubleshooting"),
      doc("https://wiki.creality.com/en/k1-flagship-series/k1-max/quick-start-guide/users-manual", "사용 설명서", "K1 Max/K1 Max 2025 User Manual"),
      doc("https://www.youtube.com/playlist?list=PLW9O3eZmo5E3SM2gKyspnuf8yvGQzyVzT", "전체 영상 모음 (재생목록)", "K1 MAX Related Tutorial"),
    ],
  },
  K2: {
    student: [
      doc("https://wiki.creality.com/en/k2-flagship-series/k2/spool-holder-filament", "외부 스풀로 필라멘트 넣기·빼기·교체", "K2 Use Spool Holder to load/unload/replace filament", "filament"),
      doc("https://wiki.creality.com/en/k2-flagship-series/k2/cfs-filament", "CFS로 필라멘트 넣기·빼기·교체", "K2 Use CFS to load/unload/replace filament", "filament"),
      doc("https://wiki.creality.com/en/k2-flagship-series/k2/first-layer-adhesion-compression", "첫 층이 안 붙거나 눌릴 때", "Troubleshooting for K2 First Layer Adhesion and Layer Compression"),
    ],
    teacher: [
      video("5cCAl27LR9w", "개봉·설치", "K2 UNBOX & SETUP", true),
      video("inFHfPD8I2A", "개봉·설치 (Combo)", "K2 Combo UNBOX & SETUP", true),
      video("WjrVECGYSmc", "핫엔드 막힘", "Service Tutorial K2 Hotend Clog Troubleshooting Guide", true),
      doc("https://wiki.creality.com/en/k2-flagship-series/k2/jammed-filament", "필라멘트 걸림", "Troubleshooting for K2 Jammed Filament"),
      doc("https://wiki.creality.com/en/k2-flagship-series/k2/extruder-jammed-filament", "압출기 걸림", "Troubleshooting for K2 Extruder Jammed Filament"),
      doc("https://wiki.creality.com/en/k2-flagship-series/k2/maintenance-tips", "정기 점검", "K2 Maintenance Tips"),
      doc("https://wiki.creality.com/en/k2-flagship-series/k2", "기종 위키", "K2 User Guide"),
    ],
  },
  "K2 Plus": {
    student: [
      video("0wXeGH8L0fI", "기본 사용법", "K2 Plus Operation video", true),
      video("A_abV_3mo-U", "기본 사용법 (Combo)", "K2 Plus Combo Operation video", true),
      video("2Uud0UEsq4U", "단색 출력 따라 하기", "Service Tutorial K2 Plus Monochrome operation printing", true),
      video("p2u88XqqR_U", "다색 출력 (Combo)", "Service Tutorial K2 Plus Combo Multi color printing", true),
      video("Qp-N2iQXd1g", "필라멘트 끊김 감지 → 일시 정지 → 교체", "Service Tutorial K2 Plus Combo Filament break detection pause filament replacement operation", false, "filament"),
      video("gZtlMzeE9I0", "자동 리필 출력", "Service Tutorial K2 Plus Combo Automatic refill printing", false, "filament"),
      doc("https://wiki.creality.com/en/k2-flagship-series/k2-plus/spool-holder-filament", "외부 스풀로 필라멘트 넣기·빼기·교체", "Use Spool Holder to Load/Unload/Replace Filament", "filament"),
      doc("https://wiki.creality.com/en/k2-flagship-series/k2-plus/cfs-filament", "CFS로 필라멘트 넣기·빼기·교체", "Use CFS to load/unload/replace filament", "filament"),
      doc("https://wiki.creality.com/en/k2-flagship-series/k2-plus/filament-runs-out", "필라멘트가 다 떨어졌을 때", "K2 Plus Filament Runs Out", "filament"),
      doc("https://wiki.creality.com/en/k2-flagship-series/k2-plus/non-stick-platform", "출력물이 안 붙을 때", "Troubleshooting for K2 Plus Non-stick Platform"),
    ],
    teacher: [
      video("rk52UrHrxv8", "필라멘트 걸림", "Service Tutorial K2 Plus Troubleshooting for jammed filament", false),
      video("qVP_eEkfTy4", "노즐 막힘", "Service Tutorial K2 Plus Troubleshooting for clogged nozzle", false),
      video("glCAg5x8rk8", "압출 모터 보정", "Service Tutorial K2 Plus Extrusion Servo Motor Calibration Process", false),
      doc("https://wiki.creality.com/en/k2-flagship-series/k2-plus/filament-load-and-unload-troubleshooting", "넣기·빼기가 안 될 때", "General Troubleshooting Steps for K2 Plus Filament Loading and Unloading"),
      doc("https://wiki.creality.com/en/k2-flagship-series/k2-plus/jammed-filament", "필라멘트 걸림 (문서)", "Troubleshooting for K2 Plus Jammed Filament"),
      doc("https://wiki.creality.com/en/k2-flagship-series/k2-plus/hotend-clumping", "핫엔드에 재료 뭉침", "Troubleshooting for K2 Plus Hotend Clumping"),
      doc("https://wiki.creality.com/en/k2-flagship-series/k2-plus/waste-chute-blockage", "폐기물 배출구 막힘", "Troubleshooting for K2 Plus Waste Chute Blockage"),
      doc("https://wiki.creality.com/en/printers-general-documents", "Creality OS 오류 코드 전체", "Printers General Documents"),
      doc("https://wiki.creality.com/en/k2-flagship-series/k2-plus/maintenance-tips", "정기 점검", "K2 Plus Periodic Maintenance Tips"),
      doc("https://wiki.creality.com/en/k2-flagship-series/k2-plus", "기종 위키", "K2 Plus User Guide"),
    ],
  },
};

// 자막을 켠 채로 재생하는 임베드 주소
// cc_load_policy=1: 자막 표시 강제 / cc_lang_pref=en: 영어 자막(자동 자막 포함) 우선 / hl=ko: 플레이어 메뉴 한국어
export function embedURL(id) {
  const params = new URLSearchParams({ autoplay: "1", cc_load_policy: "1", cc_lang_pref: "en", hl: "ko", rel: "0", modestbranding: "1" });
  return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?${params}`;
}

export function watchURL(id) {
  return `https://www.youtube.com/watch?v=${encodeURIComponent(id)}`;
}

// 영상·문서 카드 목록 HTML (데이터는 위 상수뿐이지만 그래도 이스케이프한다)
export function renderMediaList(items, escapeHTML) {
  if (!items.length) return '<p class="media-empty">이 기종에 맞는 자료가 아직 없어요.</p>';
  return items.map((item) => {
    if (item.type === "video") {
      const badge = item.captions
        ? '<span class="media-badge cc">CC 영어 자막</span>'
        : '<span class="media-badge no-cc">자막 없음 · 화면 위주</span>';
      return `<button class="media-card" type="button" data-video-id="${escapeHTML(item.id)}" data-video-title="${escapeHTML(item.title)}" data-video-captions="${item.captions ? "1" : "0"}"><span class="media-kind">▶ 영상</span><strong>${escapeHTML(item.title)}</strong><span class="media-original">${escapeHTML(item.original)}</span>${badge}</button>`;
    }
    return `<a class="media-card" href="${escapeHTML(item.url)}" target="_blank" rel="noreferrer"><span class="media-kind">↗ 문서</span><strong>${escapeHTML(item.title)}</strong><span class="media-original">${escapeHTML(item.original)}</span><span class="media-badge doc">영어 · 브라우저 번역 가능</span></a>`;
  }).join("");
}
