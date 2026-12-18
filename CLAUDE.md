# CLAUDE.md — 와우고등학교 3D 프린팅 안내

상위 폴더 `D:\Claude Code\CLAUDE.md`의 규칙(한국어 응답·주석·커밋 메시지, 요청 범위만 변경, 커밋·푸시는 요청 시에만)을 그대로 따른다.
작업을 시작할 때 아래 **현황**을 먼저 읽고, 작업이 끝나면 현황을 갱신한다.

## 목적

- 학생: 기종별 3D 프린터 사용 안내, 문제 해결, 필라멘트 교체·출력물 분리 방법, 기기 번호별 고장 신고
- 교사: 신고 관리(통계·필터·처리 메모), 학생에게 보일 문제 해결 안내 추가, 새 신고 웹 알림·평일 미해결 메일 알림
- 학교 기종: Creality K1C, K1 MAX, K2, K2 PLUS (K2 Pro 아님)

## 배포와 저장

- 화면: Vercel (https://3dprinter-drab.vercel.app/), GitHub `RiverStone913/3DPrinter`의 main에 푸시하면 자동 배포
- 데이터: Google Apps Script 웹 앱 + 구글 시트 (시트: 신고 / 교사명단 / 문제해결). 설정은 `APPS-SCRIPT-SETUP.md`
- `config.js`에 Apps Script 주소와 구글 로그인 클라이언트 ID(공개 가능한 값만). 비상용 암호 등 비밀 값은 Apps Script 스크립트 속성에만 둔다.
- `apps-script/Code.gs`를 고치면 Apps Script 편집기에 붙여 넣고 "배포 관리 → 수정 → 새 버전"으로 재배포해야 주소가 유지된다.

## 파일 구성

| 파일 | 역할 |
|---|---|
| `index.html` | 모든 화면(홈, 처음 사용하기, 문제 해결, 필라멘트, 출력물 분리, 고장 신고, 교사 관리, 업데이트 소식) |
| `app.js` | 학생 화면 동작, 기종 선택 동기화, 공식 영상 재생 창, 업데이트 소식 그리기 |
| `teacher.js` | 교사 관리 화면 (구글 로그인, 통계, 필터, 안내 관리, 웹 알림) |
| `api-client.js` | Apps Script 호출 (`text/plain` JSON POST) |
| `media.js` | Creality 공식 영상·문서 (기종별 student=기본편 / teacher=고급편, 자막 유무) |
| `changelog.js` | 업데이트 소식 화면 데이터. 맨 위 버전이 화면의 버전 표시가 됨 |
| `styles.css` `readability.css` `responsive.css` `teacher.css` `media.css` `changelog.css` | 화면 모양 |
| `apps-script/` | 백엔드 (Code.gs, appsscript.json) |
| `vite.config.js` | 로컬 미리보기와 테스트용 가짜 서버(`/local-api`) |
| `docs/creality-official-links.md` | 공식 자료 목록 (media.js와 내용을 같게 유지) |
| `backup/vercel-supabase-766c74e/`, `api/`, `lib/`, `supabase/` | 예전 Vercel + Supabase 버전 보관 (지우지 않음) |
| `offline/` | 예전 Windows 오프라인판 (최근 변경 미반영) |

## 기술 결정과 이유

- Supabase 무료 플랜이 7일 미사용 시 멈춰서 Apps Script + 구글 시트로 이전 (Vercel 정적 화면과 Apps Script는 미사용 중지 없음)
- 교사 인증: 교사명단 시트의 구글 계정 로그인 + 비상용 암호. 교사들은 학교 계정(goedu.kr)을 개인 사용
- 공식 영상은 youtube-nocookie 임베드에 `cc_load_policy=1&cc_lang_pref=en`으로 영어 자막을 켠다. 자막 트랙이 없는 영상은 켤 수 없으므로 "자막 없음" 표시
- 고급편(교사용 자료)은 학생에게도 "보고 이해하기" 용도로 공개하되, 선생님과 함께 하라는 경고를 함께 보인다
- 새 라이브러리 없음. 테스트도 의존성 없이 Chrome 헤드리스 + DevTools Protocol 스크립트로 한다

## 버전 관리

- `주.부.수` (주: 저장 방식 등 큰 변화 / 부: 새 기능 / 수: 오류·문구 수정)
- 새 버전: `changelog.js` 맨 위 + `CHANGELOG.md` + `package.json` version 수정 → 커밋 → `git tag -a vX.Y.Z` → main과 태그 푸시
- 태그: v1.0.0(2915b43) v1.0.1(766c74e) v2.0.0(a38489f) v2.1.0(3a5c15d) v2.2.0(75b7a1e) v2.3.0

## 검증 방법

- 로컬: `npx --yes vite --host 127.0.0.1 --port 3000` 후 Chrome 헤드리스(CDP)로 화면 시험. `config.js`가 운영 Apps Script를 가리키므로 로컬 시험에서는 신고를 쓰거나 지우지 않는다.
- 빌드: `npx --yes vite build` (출력 폴더는 임시 폴더로)
- 시험 뒤 생기는 `node_modules/.vite`, `.vite-temp`는 지운다.
- 배포 확인: GitHub 커밋 상태의 Vercel 항목이 success인지, 운영 사이트 HTML에 새 내용이 있는지

## 현황 (2026-12-18 기준)

### 완료
- v2.0.0 Apps Script 이전·교사 관리·웹/메일 알림 — 선생님이 운영 사이트에서 9단계 직접 확인
- v2.1.0 K2 기종(260×260×260), Creality 공식 영상(영어 자막)·문서, 기본편/고급편
- v2.2.0 업데이트 소식 페이지, 버전 관리 체계(태그 5개 푸시)
- v2.3.0 처음 사용하기 화면에서 기종 바꾸기 (홈 화면 선택과 동기화)

### 미확인
- 실제 크롬북·휴대폰에서 직접 눌러 본 확인 (자동 시험만 함)
- 공식 영상의 자막이 실제 재생 중에 켜지는지 (임베드 설정만 확인)
- 학교망에서 Vercel 일부 서버 주소(216.198.79.3 등)로 연결이 안 되는 현상 (2026-12-15 관찰, 사이트 자체는 정상)

### 해 볼 만한 다음 작업 (요청 전에는 만들지 않음)
- `offline/` 오프라인판을 현재 버전에 맞게 갱신하거나 정리
- 기획서의 "사진을 찍으면 AI가 문제 안내" 기능
- 학교망 문제가 계속되면 GitHub Pages에 화면을 함께 올리기
- GitHub Releases 페이지 만들기 (웹에서 태그별 Create release)
- 루트의 기획서 txt 파일은 커밋하지 않음 (사용자 결정)
