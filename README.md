# 와우고등학교 3D 프린팅 안내

학생용 3D 프린터 사용 안내, 문제 해결, 기기 번호별 고장 신고 웹앱입니다.

## 실행 방법

1. Node.js와 npm이 설치된 컴퓨터에서 프로젝트 폴더를 엽니다.
2. `environment.example`을 복사해 `.env` 파일로 이름을 바꾸고 `REPORT_ADMIN_PASSWORD`에 관리자 비밀번호를 설정합니다.
3. 터미널에서 `npm run dev`를 실행합니다.
4. 브라우저에서 `http://localhost:3000`을 엽니다.

## 신고 데이터와 교사 관리 기능

- 배포된 사이트는 신고·교사 로그인·문제 해결 안내를 **Google Apps Script + 구글 시트**에 저장합니다. 설정 방법은 `APPS-SCRIPT-SETUP.md`를 참고하세요.
- 연결 주소와 구글 로그인 클라이언트 ID는 `config.js`에 적습니다. `APPS_SCRIPT_URL`이 비어 있으면 로컬 미리보기용 테스트 서버(`/local-api`)를 사용합니다.
- 로컬 미리보기는 데이터를 `data/reports.json`, `data/guides.json`에 저장하고, 구글 로그인 대신 `.env`의 `REPORT_ADMIN_PASSWORD`(비상용 암호)로만 로그인할 수 있습니다.
- 교사 관리 화면(`#teacher`)에서 신고 현황 통계, 기기·상태·기간 필터, 처리 메모, 문제 해결 안내 추가를 할 수 있습니다.
- 교사 관리 화면을 열어 두면 1분마다 새 신고를 확인해 브라우저 알림으로 알려 줍니다.
- 실제 비밀번호가 들어 있는 `.env` 파일은 다른 사람과 공유하지 마세요.

## 이전 버전 백업

- Apps Script로 옮기기 전 Vercel + Supabase 버전은 `backup/vercel-supabase-766c74e/`에 보관되어 있습니다. 되돌리는 방법은 그 폴더의 `BACKUP-README.md`를 참고하세요.
- 최상위의 `api/`, `lib/`, `supabase/`, `VERCEL-SUPABASE-SETUP.md`도 그대로 남겨 두었으므로, Vercel 환경 변수와 Supabase 프로젝트를 지우지 않으면 예전 서버 함수도 계속 동작합니다.

## 버전 관리

- 현재 버전과 변경 기록은 `CHANGELOG.md`에 있고, 웹의 **업데이트 소식** 페이지(`#updates`)는 `changelog.js`를 읽어 보여 줍니다.
- 각 버전에는 git 태그(`v1.0.0`, `v2.0.0` …)가 붙어 있습니다. GitHub 저장소의 **Tags** 화면에서 버전별 소스를 내려받을 수 있습니다.
- 새 버전을 낼 때 순서
  1. `changelog.js` 맨 위에 새 버전 항목 추가 (화면의 버전 표시는 자동으로 바뀝니다)
  2. `CHANGELOG.md`에 같은 내용 추가, `package.json`의 `version` 수정
  3. 커밋한 뒤 태그 만들기: `git tag -a v2.3.0 -m "v2.3.0 요약"`
  4. 올리기: `git push origin main` 그리고 `git push origin v2.3.0`
