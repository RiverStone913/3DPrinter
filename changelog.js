// 버전별 변경 사항 (최신 버전을 맨 위에 적는다)
// 새 버전을 낼 때: 여기와 CHANGELOG.md, package.json의 version을 함께 고치고 같은 이름의 git 태그(v2.2.0 등)를 만든다.
// audience: "all"(모두) / "student"(학생) / "teacher"(교사) — 화면의 꼬리표로 쓴다

export const changelog = [
  {
    version: "2.3.0",
    date: "2026-12-18",
    title: "처음 사용하기 화면에서 기종 바꾸기",
    items: [
      { audience: "student", text: "처음 사용하기 화면 맨 위에서 바로 기종을 바꿀 수 있어요. 홈 화면으로 돌아가지 않아도 돼요." },
      { audience: "student", text: "기종을 바꾸면 사용 단계 안내, 최대 출력 크기, 공식 영상·문서가 함께 바뀌고, 홈 화면의 선택도 같이 바뀌어요." },
    ],
  },
  {
    version: "2.2.0",
    date: "2026-12-15",
    title: "업데이트 소식 페이지",
    items: [
      { audience: "all", text: "버전별로 무엇이 바뀌었는지 볼 수 있는 업데이트 소식 페이지를 추가했어요." },
      { audience: "all", text: "왼쪽 메뉴 아래와 홈 화면 맨 아래에 현재 버전이 표시되고, 누르면 이 페이지로 이동해요." },
    ],
  },
  {
    version: "2.1.0",
    date: "2026-12-15",
    title: "K2 기종과 Creality 공식 영상",
    items: [
      { audience: "all", text: "기종 선택지의 K2 Pro Combo를 학교 기종인 Creality K2(최대 출력 크기 260 × 260 × 260)로 바꿨어요." },
      { audience: "student", text: "처음 사용하기 화면에 기종별 Creality 공식 영상·문서를 추가했어요. 영상은 영어 자막이 켜진 채로 재생돼요." },
      { audience: "student", text: "공식 자료를 기본편(따라 해도 되는 내용)과 고급편(선생님과 함께 해야 하는 점검·수리 내용)으로 나눴어요." },
      { audience: "student", text: "필라멘트 교체 화면에 기종별 필라멘트 교체 영상·문서를 추가했어요." },
      { audience: "teacher", text: "교사 관리 화면에서 기종별 점검·수리 영상과 문서를 볼 수 있어요." },
    ],
  },
  {
    version: "2.0.0",
    date: "2026-12-15",
    title: "구글 시트 저장과 교사 관리 화면",
    items: [
      { audience: "all", text: "신고 저장 서버를 Google Apps Script와 구글 시트로 옮겨, 오래 쓰지 않아도 서버가 멈추지 않아요." },
      { audience: "student", text: "고장 신고 목록에 선생님의 처리 메모가 함께 보여요." },
      { audience: "teacher", text: "학교 구글 계정으로 로그인하는 교사 관리 화면을 추가했어요. (비상용 암호 로그인도 가능)" },
      { audience: "teacher", text: "신고 현황 통계, 기기·증상별 그래프, 기기·상태·기간·검색 필터를 추가했어요." },
      { audience: "teacher", text: "신고별 처리 상태·메모 수정과 삭제, 학생 화면에 보일 문제 해결 안내 추가 기능을 넣었어요." },
      { audience: "teacher", text: "교사 화면을 열어 두면 새 신고를 1분마다 확인해 브라우저 알림으로 알려 주고, 평일 방과 후에는 미해결 신고를 메일로 알려 줘요." },
    ],
  },
  {
    version: "1.0.1",
    date: "2026-12-12",
    title: "신고 서버 연결 오류 보완",
    items: [
      { audience: "all", text: "신고 서버(Supabase)에 연결하지 못할 때 원인을 더 정확히 알려 주도록 고쳤어요." },
    ],
  },
  {
    version: "1.0.0",
    date: "2026-10-19",
    title: "첫 공개",
    items: [
      { audience: "student", text: "4개 기종(K1C, K1 MAX, K2 Pro Combo, K2 PLUS) 중에서 골라 처음 사용하기 6단계 안내와 출력 전 체크리스트를 볼 수 있어요." },
      { audience: "student", text: "증상별 문제 해결 안내, 필라멘트 교체 방법, 출력물 분리 방법을 추가했어요." },
      { audience: "student", text: "기기 번호별 고장 신고와 신고 목록을 추가했어요." },
    ],
  },
];

export const currentVersion = changelog[0].version;
