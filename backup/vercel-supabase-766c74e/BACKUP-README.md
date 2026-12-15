# 백업: Vercel + Supabase 버전 (커밋 766c74e)

Apps Script로 옮기기 전, 2026년 12월 15일까지 https://3dprinter-drab.vercel.app/ 에서 서비스하던 버전의 파일입니다.
GitHub `main` 브랜치의 커밋 `766c74e`(Supabase 연결 오류 처리 보완 및 문제 해결 안내 추가)와 내용이 같습니다.

## 이 버전의 구성

| 구분 | 내용 |
| --- | --- |
| 화면 | `index.html`, `app.js`, `styles.css`, `readability.css`, `responsive.css`, `assets/` |
| 서버 함수 (Vercel) | `api/reports.js` (신고 목록·등록·수정·삭제), `api/admin/login.js`·`logout.js`·`session.js` (관리자 암호 로그인, 쿠키 8시간) |
| 공통 코드 | `lib/` (Supabase 요청, 관리자 인증, 입력 검사) |
| 데이터베이스 | Supabase `reports` 표, 구조는 `supabase/schema.sql` |
| 로컬 미리보기 | `vite.config.js` (`data/reports.json`에 저장) |
| 설정 안내 | `VERCEL-SUPABASE-SETUP.md` |

## 사용하던 환경 변수 (값은 Vercel 설정 화면에만 있음)

| 이름 | 용도 |
| --- | --- |
| `SUPABASE_URL` | Supabase 프로젝트 주소 |
| `SUPABASE_SERVICE_ROLE_KEY` 또는 `SUPABASE_SECRET_KEY` | 서버 전용 비밀 키 |
| `REPORT_ADMIN_PASSWORD` | 관리자 로그인 암호 |

실제 값은 이 백업에 없습니다. Vercel 프로젝트의 Settings → Environment Variables에 그대로 남아 있으니 지우지 마세요.

## 알려진 문제 (Apps Script로 옮긴 이유)

Supabase 무료 프로젝트는 7일 정도 사용이 적으면 자동으로 일시 중지되고, 그동안 신고 목록과 관리자 기능이 동작하지 않습니다. 다시 쓰려면 Supabase 대시보드에서 Restore해야 합니다.

## 이 버전으로 되돌리는 방법

Apps Script 버전에서도 최상위의 `api/`, `lib/`, `supabase/`는 그대로 남겨 두었으므로, 화면 쪽 파일만 되돌리면 됩니다.

방법 1 (Git 사용)

```powershell
cd "D:\Claude Code\3dprinter"
git checkout 766c74e -- index.html app.js vite.config.js README.md
git commit -m "신고 기능을 Vercel+Supabase 버전으로 되돌리기"
git push
```

방법 2 (파일 복사)

이 폴더의 `index.html`, `app.js`, `vite.config.js`, `README.md`를 저장소 최상위로 복사해 덮어쓴 뒤 커밋·푸시합니다.

어느 방법이든 새 버전에서 추가된 `config.js`, `api-client.js`, `teacher.js`, `teacher.css`, `apps-script/`는 쓰이지 않게 될 뿐 지울 필요는 없습니다.

되돌린 뒤에는 Supabase 프로젝트가 일시 중지 상태인지 확인하고, 중지되어 있으면 Restore하세요.

## 주의

- 이 폴더는 보관용입니다. Vercel은 저장소 최상위의 `api/` 폴더만 서버 함수로 쓰므로, 이 폴더 안의 `api/`는 실행되지 않습니다.
- 이 폴더의 파일을 고치지 마세요. 고칠 일이 있으면 최상위 파일을 고칩니다.
