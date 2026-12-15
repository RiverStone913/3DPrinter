/**
 * 와우고등학교 3D 프린터 안내 웹앱 - 신고·교사 관리 백엔드 (Google Apps Script)
 *
 * 구글 시트에 붙은(컨테이너 바인딩) 스크립트로 사용한다.
 *  - 시트 메뉴 [확장 프로그램] > [Apps Script]에 이 파일과 appsscript.json을 붙여 넣는다.
 *  - setup 함수를 한 번 실행해 시트·검증 규칙·알림 예약을 만든다.
 *  - [배포] > [새 배포] > 웹 앱 (실행: 나, 액세스: 모든 사용자)으로 배포한다.
 *
 * 스크립트 속성 (프로젝트 설정 > 스크립트 속성)
 *  - GOOGLE_CLIENT_ID : 구글 로그인용 OAuth 클라이언트 ID (필수)
 *  - ADMIN_PASSWORD   : 비상용 관리자 암호 (선택, 비워 두면 암호 로그인 불가)
 *  - SITE_URL         : 알림 메일에 넣을 웹앱 주소 (선택)
 *  - ALERT_HOUR       : 미해결 알림 시각, 0~23 (선택, 기본 17시)
 */

const SHEETS = {
  reports: {
    name: '신고',
    headers: ['ID', '기기 번호', '문제 유형', '상황 설명', '이름', '처리 상태', '처리 메모', '처리 교사', '등록 시각', '수정 시각'],
  },
  teachers: {
    name: '교사명단',
    headers: ['이메일', '이름', '미해결 알림(Y/N)'],
  },
  guides: {
    name: '문제해결',
    headers: ['ID', '제목', '설명', '점검 단계(한 줄에 하나)', '주의 사항', '학생 화면 표시(Y/N)', '순서', '수정 교사', '수정 시각'],
  },
};

// 신고 시트 열 위치 (0부터 시작)
const R = { id: 0, device: 1, symptom: 2, description: 3, name: 4, status: 5, memo: 6, handledBy: 7, createdAt: 8, updatedAt: 9 };
// 문제해결 시트 열 위치
const G = { id: 0, title: 1, intro: 2, steps: 3, stop: 4, visible: 5, order: 6, updatedBy: 7, updatedAt: 8 };
// 교사명단 시트 열 위치
const T = { email: 0, name: 1, alert: 2 };

const STATUSES = ['확인 대기', '확인 중', '해결 완료'];
const MAX_DEVICE_NUMBER = 10;
const SESSION_SECONDS = 6 * 60 * 60; // CacheService가 보관할 수 있는 최대 시간(6시간)
const PASSWORD_FAIL_LIMIT = 10;
const PASSWORD_LOCK_SECONDS = 15 * 60;
const TIME_ZONE = 'Asia/Seoul';

const ACTIONS = {
  // 누구나 사용
  listReports: listReports,
  createReport: createReport,
  listGuides: listGuides,
  loginGoogle: loginGoogle,
  loginPassword: loginPassword,
  getSession: getSession,
  logout: logout,
  // 교사 전용
  updateReport: updateReport,
  deleteReport: deleteReport,
  listAllGuides: listAllGuides,
  saveGuide: saveGuide,
  deleteGuide: deleteGuide,
};

/* ───────────── 웹 앱 진입점 ───────────── */

function doGet() {
  return json_({ ok: true, data: { service: '3d-printer-reports', time: new Date().toISOString() } });
}

function doPost(e) {
  let request;
  try {
    request = JSON.parse(e && e.postData ? e.postData.contents : '');
  } catch (error) {
    return json_({ ok: false, error: '요청 형식이 올바르지 않습니다.' });
  }
  if (!request || typeof request !== 'object' || Array.isArray(request)) {
    return json_({ ok: false, error: '요청 형식이 올바르지 않습니다.' });
  }
  try {
    const handler = Object.prototype.hasOwnProperty.call(ACTIONS, request.action) ? ACTIONS[request.action] : null;
    if (!handler) throw apiError_('알 수 없는 요청입니다.');
    return json_({ ok: true, data: handler(request) });
  } catch (error) {
    if (error && error.isApiError) return json_({ ok: false, error: error.message, code: error.code || '' });
    console.error(error && error.stack ? error.stack : error);
    return json_({ ok: false, error: '서버에서 요청을 처리하지 못했습니다.' });
  }
}

/* ───────────── 신고 ───────────── */

function listReports() {
  return readReports_();
}

function createReport(request) {
  const changes = validateReport_(request.report || {}, { partial: false, teacher: false });
  return withLock_(function () {
    const now = new Date();
    const id = Utilities.getUuid();
    sheet_('reports').appendRow([
      id,
      changes.deviceNumber,
      safeText_(changes.symptom),
      safeText_(changes.description),
      safeText_(changes.name),
      STATUSES[0],
      '',
      '',
      now,
      '',
    ]);
    return {
      id: id, deviceNumber: changes.deviceNumber, symptom: changes.symptom, description: changes.description,
      name: changes.name, status: STATUSES[0], memo: '', handledBy: '', createdAt: now.toISOString(), updatedAt: '',
    };
  });
}

function updateReport(request) {
  const session = requireTeacher_(request);
  const id = validId_(request.id);
  const changes = validateReport_(request.changes || {}, { partial: true, teacher: true });
  return withLock_(function () {
    const sheet = sheet_('reports');
    const rowNumber = findRow_(sheet, id);
    if (!rowNumber) throw apiError_('신고를 찾을 수 없습니다.');
    const width = SHEETS.reports.headers.length;
    const row = sheet.getRange(rowNumber, 1, 1, width).getValues()[0];
    if ('deviceNumber' in changes) row[R.device] = changes.deviceNumber;
    if ('symptom' in changes) row[R.symptom] = safeText_(changes.symptom);
    if ('description' in changes) row[R.description] = safeText_(changes.description);
    if ('name' in changes) row[R.name] = safeText_(changes.name);
    if ('status' in changes) row[R.status] = changes.status;
    if ('memo' in changes) row[R.memo] = safeText_(changes.memo);
    row[R.handledBy] = session.name;
    row[R.updatedAt] = new Date();
    const range = sheet.getRange(rowNumber, 1, 1, width);
    range.setValues([row]);
    // safeText_가 붙인 ' 없이 시트에 저장된 값을 다시 읽어 돌려준다
    return toClientReport_(range.getValues()[0]);
  });
}

function deleteReport(request) {
  requireTeacher_(request);
  const id = validId_(request.id);
  return withLock_(function () {
    const sheet = sheet_('reports');
    const rowNumber = findRow_(sheet, id);
    if (!rowNumber) throw apiError_('신고를 찾을 수 없습니다.');
    sheet.deleteRow(rowNumber);
    return { deleted: true };
  });
}

function readReports_() {
  return rows_('reports')
    .filter(function (row) { return row[R.id]; })
    .map(toClientReport_)
    .sort(function (a, b) { return String(b.createdAt).localeCompare(String(a.createdAt)); });
}

function toClientReport_(row) {
  const status = STATUSES.indexOf(row[R.status]) >= 0 ? row[R.status] : STATUSES[0];
  return {
    id: String(row[R.id]),
    deviceNumber: Number(row[R.device]) || 0,
    symptom: String(row[R.symptom] || ''),
    description: String(row[R.description] || ''),
    name: String(row[R.name] || ''),
    status: status,
    memo: String(row[R.memo] || ''),
    handledBy: String(row[R.handledBy] || ''),
    createdAt: toIso_(row[R.createdAt]),
    updatedAt: toIso_(row[R.updatedAt]),
  };
}

function validateReport_(body, options) {
  const partial = options.partial;
  const changes = {};
  if (!body || typeof body !== 'object') throw apiError_('요청 형식이 올바르지 않습니다.');
  if (!partial || 'deviceNumber' in body) {
    const deviceNumber = Number(body.deviceNumber);
    if (!isInteger_(deviceNumber) || deviceNumber < 1 || deviceNumber > MAX_DEVICE_NUMBER) {
      throw apiError_('기기 번호는 1번부터 ' + MAX_DEVICE_NUMBER + '번까지 선택해 주세요.');
    }
    changes.deviceNumber = deviceNumber;
  }
  if (!partial || 'symptom' in body) changes.symptom = requiredText_(body.symptom, 100, '문제 유형을 확인해 주세요.');
  if (!partial || 'description' in body) changes.description = requiredText_(body.description, 500, '상황 설명을 확인해 주세요.');
  if (!partial || 'name' in body) changes.name = optionalText_(body.name, 40, '이름 또는 별명을 확인해 주세요.');
  if (options.teacher && 'status' in body) {
    if (STATUSES.indexOf(body.status) < 0) throw apiError_('처리 상태를 확인해 주세요.');
    changes.status = body.status;
  }
  if (options.teacher && 'memo' in body) changes.memo = optionalText_(body.memo, 500, '처리 메모는 500자 이내로 적어 주세요.');
  if (!Object.keys(changes).length) throw apiError_('변경할 항목이 없습니다.');
  return changes;
}

/* ───────────── 문제 해결 안내 (교사가 추가하는 항목) ───────────── */

function listGuides() {
  return readGuides_().filter(function (guide) { return guide.visible; });
}

function listAllGuides(request) {
  requireTeacher_(request);
  return readGuides_();
}

function saveGuide(request) {
  const session = requireTeacher_(request);
  const guide = validateGuide_(request.guide || {});
  return withLock_(function () {
    const sheet = sheet_('guides');
    const now = new Date();
    const row = [
      guide.id || Utilities.getUuid(),
      safeText_(guide.title),
      safeText_(guide.intro),
      safeText_(guide.steps.join('\n')),
      safeText_(guide.stop),
      guide.visible ? 'Y' : 'N',
      guide.order,
      session.name,
      now,
    ];
    let rowNumber;
    if (guide.id) {
      rowNumber = findRow_(sheet, guide.id);
      if (!rowNumber) throw apiError_('수정할 안내 항목을 찾을 수 없습니다.');
      sheet.getRange(rowNumber, 1, 1, row.length).setValues([row]);
    } else {
      sheet.appendRow(row);
      rowNumber = sheet.getLastRow();
    }
    // safeText_가 붙인 ' 없이 시트에 저장된 값을 다시 읽어 돌려준다
    return toClientGuide_(sheet.getRange(rowNumber, 1, 1, row.length).getValues()[0]);
  });
}

function deleteGuide(request) {
  requireTeacher_(request);
  const id = validId_(request.id);
  return withLock_(function () {
    const sheet = sheet_('guides');
    const rowNumber = findRow_(sheet, id);
    if (!rowNumber) throw apiError_('안내 항목을 찾을 수 없습니다.');
    sheet.deleteRow(rowNumber);
    return { deleted: true };
  });
}

function readGuides_() {
  return rows_('guides')
    .filter(function (row) { return row[G.id] && row[G.title]; })
    .map(toClientGuide_)
    .sort(function (a, b) { return a.order - b.order || a.title.localeCompare(b.title); });
}

function toClientGuide_(row) {
  return {
    id: String(row[G.id]),
    title: String(row[G.title] || ''),
    intro: String(row[G.intro] || ''),
    steps: String(row[G.steps] || '').split(/\r?\n/).map(function (step) { return step.trim(); }).filter(Boolean),
    stop: String(row[G.stop] || ''),
    visible: isYes_(row[G.visible]),
    order: Number(row[G.order]) || 0,
    updatedBy: String(row[G.updatedBy] || ''),
    updatedAt: toIso_(row[G.updatedAt]),
  };
}

function validateGuide_(body) {
  if (!body || typeof body !== 'object') throw apiError_('요청 형식이 올바르지 않습니다.');
  const steps = Array.isArray(body.steps) ? body.steps : String(body.steps || '').split(/\r?\n/);
  const cleanSteps = steps.map(function (step) { return String(step).trim(); }).filter(Boolean);
  if (!cleanSteps.length || cleanSteps.length > 10) throw apiError_('점검 단계를 1~10줄로 적어 주세요.');
  cleanSteps.forEach(function (step) {
    if (step.length > 300) throw apiError_('점검 단계 한 줄은 300자 이내로 적어 주세요.');
  });
  const order = body.order === '' || body.order === undefined ? 100 : Number(body.order);
  if (!isInteger_(order) || order < 0 || order > 9999) throw apiError_('순서는 0~9999 사이 숫자로 적어 주세요.');
  return {
    id: body.id ? validId_(body.id) : '',
    title: requiredText_(body.title, 60, '제목을 60자 이내로 적어 주세요.'),
    intro: optionalText_(body.intro, 300, '설명은 300자 이내로 적어 주세요.'),
    steps: cleanSteps,
    stop: optionalText_(body.stop, 300, '주의 사항은 300자 이내로 적어 주세요.'),
    visible: body.visible !== false,
    order: order,
  };
}

/* ───────────── 교사 로그인 ───────────── */

function loginGoogle(request) {
  const account = verifyGoogleCredential_(request.credential);
  const teacher = findTeacher_(account.email);
  if (!teacher) {
    throw apiError_(account.email + ' 계정은 교사 명단에 없습니다. 교사명단 시트에 이메일을 추가해 주세요.', 'NOT_TEACHER');
  }
  return createSession_({ email: teacher.email, name: teacher.name || account.name || teacher.email, method: 'google' });
}

function loginPassword(request) {
  const expected = prop_('ADMIN_PASSWORD');
  if (!expected) throw apiError_('비상용 관리자 암호가 설정되어 있지 않습니다.');
  const cache = CacheService.getScriptCache();
  const failCount = Number(cache.get('password_fail_count') || 0);
  if (failCount >= PASSWORD_FAIL_LIMIT) throw apiError_('암호를 여러 번 틀려 잠시 잠겼습니다. 15분 뒤 다시 시도해 주세요.');
  const password = request.password;
  if (typeof password !== 'string' || !password || password.length > 256 || sha256_(password) !== sha256_(expected)) {
    cache.put('password_fail_count', String(failCount + 1), PASSWORD_LOCK_SECONDS);
    throw apiError_('암호가 맞지 않습니다.');
  }
  cache.remove('password_fail_count');
  return createSession_({ email: '', name: '비상 관리자', method: 'password' });
}

function getSession(request) {
  const session = readSession_(request.token);
  if (!session || (session.method === 'google' && !findTeacher_(session.email))) return { authenticated: false };
  return sessionInfo_(session);
}

function logout(request) {
  if (isToken_(request.token)) CacheService.getScriptCache().remove('session_' + request.token);
  return { authenticated: false };
}

function createSession_(user) {
  const token = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '');
  const session = { email: user.email, name: user.name, method: user.method, expiresAt: Date.now() + SESSION_SECONDS * 1000 };
  CacheService.getScriptCache().put('session_' + token, JSON.stringify(session), SESSION_SECONDS);
  const info = sessionInfo_(session);
  info.token = token;
  return info;
}

function sessionInfo_(session) {
  const recipients = readTeachers_().filter(function (teacher) { return teacher.alert; }).length;
  return {
    authenticated: true,
    name: session.name,
    email: session.email,
    method: session.method,
    expiresAt: new Date(session.expiresAt).toISOString(),
    alert: { hour: alertHour_(), recipients: recipients },
  };
}

function readSession_(token) {
  if (!isToken_(token)) return null;
  const saved = CacheService.getScriptCache().get('session_' + token);
  if (!saved) return null;
  try {
    const session = JSON.parse(saved);
    return session.expiresAt > Date.now() ? session : null;
  } catch (error) {
    return null;
  }
}

function requireTeacher_(request) {
  const session = readSession_(request.token);
  if (!session) throw apiError_('교사 로그인이 필요합니다.', 'UNAUTHORIZED');
  // 교사명단에서 빠진 계정은 남은 세션도 바로 막는다
  if (session.method === 'google' && !findTeacher_(session.email)) {
    CacheService.getScriptCache().remove('session_' + request.token);
    throw apiError_('교사 명단에서 제외된 계정입니다.', 'UNAUTHORIZED');
  }
  return session;
}

function verifyGoogleCredential_(credential) {
  const clientId = prop_('GOOGLE_CLIENT_ID');
  if (!clientId) throw apiError_('스크립트 속성에 GOOGLE_CLIENT_ID를 설정해 주세요.');
  if (typeof credential !== 'string' || !credential || credential.length > 4096) throw apiError_('구글 로그인 정보가 올바르지 않습니다.');
  const response = UrlFetchApp.fetch('https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(credential), { muteHttpExceptions: true });
  if (response.getResponseCode() !== 200) throw apiError_('구글 로그인 정보를 확인하지 못했습니다. 다시 로그인해 주세요.');
  const info = JSON.parse(response.getContentText());
  const issuerOk = info.iss === 'accounts.google.com' || info.iss === 'https://accounts.google.com';
  const notExpired = Number(info.exp) * 1000 > Date.now();
  if (info.aud !== clientId || !issuerOk || String(info.email_verified) !== 'true' || !notExpired || !info.email) {
    throw apiError_('구글 로그인 정보를 확인하지 못했습니다. 다시 로그인해 주세요.');
  }
  return { email: String(info.email).toLowerCase(), name: String(info.name || '') };
}

function readTeachers_() {
  return rows_('teachers')
    .map(function (row) {
      return { email: String(row[T.email] || '').trim().toLowerCase(), name: String(row[T.name] || '').trim(), alert: isYes_(row[T.alert]) };
    })
    .filter(function (teacher) { return teacher.email; });
}

function findTeacher_(email) {
  const target = String(email || '').trim().toLowerCase();
  if (!target) return null;
  return readTeachers_().filter(function (teacher) { return teacher.email === target; })[0] || null;
}

/* ───────────── 미해결 신고 알림 ───────────── */

// 시간 기반 트리거가 매일 실행한다. 주말은 건너뛴다.
function sendUnresolvedAlert() {
  const weekday = Number(Utilities.formatDate(new Date(), TIME_ZONE, 'u')); // 1=월 ~ 7=일
  if (weekday > 5) return;
  sendUnresolvedAlertNow();
}

// 편집기에서 직접 실행하면 요일과 관계없이 바로 알림 메일을 보낸다 (테스트용).
function sendUnresolvedAlertNow() {
  const unresolved = readReports_().filter(function (report) { return report.status !== '해결 완료'; });
  if (!unresolved.length) {
    console.log('미해결 신고가 없어 알림을 보내지 않았습니다.');
    return;
  }
  const recipients = readTeachers_().filter(function (teacher) { return teacher.alert; }).map(function (teacher) { return teacher.email; });
  if (!recipients.length) {
    console.log('교사명단에 알림을 받을 교사(Y)가 없습니다.');
    return;
  }
  const siteUrl = prop_('SITE_URL');
  const lines = unresolved.map(function (report) {
    return '- ' + report.deviceNumber + '번 기기 · ' + report.symptom + ' · ' + report.status + ' · 등록 ' + formatKoreanDate_(report.createdAt) + ' (' + elapsedText_(report.createdAt) + ')';
  });
  const rowsHtml = unresolved.map(function (report) {
    return '<tr><td>' + report.deviceNumber + '번</td><td>' + escapeHtml_(report.symptom) + '<br><small>' + escapeHtml_(report.description) + '</small></td><td>'
      + escapeHtml_(report.status) + '</td><td>' + escapeHtml_(formatKoreanDate_(report.createdAt)) + '<br><small>' + escapeHtml_(elapsedText_(report.createdAt)) + '</small></td></tr>';
  }).join('');
  const subject = '[3D 프린터] 미해결 고장 신고 ' + unresolved.length + '건';
  const body = '오늘 기준으로 해결되지 않은 고장 신고가 ' + unresolved.length + '건 있습니다.\n\n' + lines.join('\n')
    + (siteUrl ? '\n\n관리 화면: ' + siteUrl + '#teacher' : '');
  const htmlBody = '<p>오늘 기준으로 해결되지 않은 고장 신고가 <b>' + unresolved.length + '건</b> 있습니다.</p>'
    + '<table border="1" cellpadding="6" cellspacing="0" style="border-collapse:collapse;font-size:13px">'
    + '<tr style="background:#f0f3eb"><th>기기</th><th>내용</th><th>상태</th><th>등록</th></tr>' + rowsHtml + '</table>'
    + (siteUrl ? '<p><a href="' + escapeHtml_(siteUrl) + '#teacher">교사 관리 화면 열기</a></p>' : '');
  MailApp.sendEmail({ to: recipients.join(','), subject: subject, body: body, htmlBody: htmlBody });
  console.log(recipients.length + '명에게 미해결 ' + unresolved.length + '건 알림을 보냈습니다.');
}

function installAlertTrigger() {
  ScriptApp.getProjectTriggers().forEach(function (trigger) {
    if (trigger.getHandlerFunction() === 'sendUnresolvedAlert') ScriptApp.deleteTrigger(trigger);
  });
  ScriptApp.newTrigger('sendUnresolvedAlert').timeBased().atHour(alertHour_()).everyDays(1).inTimezone(TIME_ZONE).create();
  console.log('매일 ' + alertHour_() + '시 무렵 미해결 알림을 보내도록 예약했습니다. (주말 제외)');
}

/* ───────────── 처음 설정 · 시트 직접 관리 ───────────── */

// 편집기에서 한 번 실행한다. 시트를 만들고 검증 규칙과 알림 예약을 설정한다.
function setup() {
  Object.keys(SHEETS).forEach(function (key) { sheet_(key); });
  const statusRule = SpreadsheetApp.newDataValidation().requireValueInList(STATUSES, true).setAllowInvalid(false).build();
  const yesNoRule = SpreadsheetApp.newDataValidation().requireValueInList(['Y', 'N'], true).setAllowInvalid(false).build();
  sheet_('reports').getRange(2, R.status + 1, 999, 1).setDataValidation(statusRule);
  sheet_('reports').getRange(2, R.createdAt + 1, 999, 2).setNumberFormat('yyyy-mm-dd hh:mm');
  sheet_('teachers').getRange(2, T.alert + 1, 999, 1).setDataValidation(yesNoRule);
  sheet_('guides').getRange(2, G.visible + 1, 999, 1).setDataValidation(yesNoRule);
  sheet_('guides').getRange(2, G.updatedAt + 1, 999, 1).setNumberFormat('yyyy-mm-dd hh:mm');
  installAlertTrigger();
  console.log('설정을 마쳤습니다. 교사명단 시트에 교사 이메일을 적고, 스크립트 속성을 확인하세요.');
}

// 교사가 시트에서 직접 신고를 고치면 수정 시각과 처리 교사를 기록한다 (단순 트리거).
function onEdit(e) {
  if (!e || !e.range) return;
  const sheet = e.range.getSheet();
  if (sheet.getName() !== SHEETS.reports.name || e.range.getRow() < 2) return;
  const firstColumn = e.range.getColumn();
  if (firstColumn > R.memo + 1) return; // 처리 교사·시각 열을 고친 경우는 그대로 둔다
  const rows = e.range.getNumRows();
  let editor = '';
  try { editor = Session.getActiveUser().getEmail(); } catch (error) { editor = ''; }
  const teacher = editor ? findTeacher_(editor) : null;
  const handledBy = teacher ? (teacher.name || teacher.email) : '시트에서 수정';
  const now = new Date();
  const editors = [];
  const times = [];
  for (let i = 0; i < rows; i++) {
    editors.push([handledBy]);
    times.push([now]);
  }
  // 처리 교사 열과 수정 시각 열은 떨어져 있으므로(사이에 등록 시각) 따로 기록한다
  sheet.getRange(e.range.getRow(), R.handledBy + 1, rows, 1).setValues(editors);
  sheet.getRange(e.range.getRow(), R.updatedAt + 1, rows, 1).setValues(times);
}

/* ───────────── 공통 도우미 ───────────── */

function sheet_(key) {
  const definition = SHEETS[key];
  const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = spreadsheet.getSheetByName(definition.name);
  if (!sheet) {
    sheet = spreadsheet.insertSheet(definition.name);
    sheet.getRange(1, 1, 1, definition.headers.length).setValues([definition.headers]).setFontWeight('bold').setBackground('#f0f3eb');
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function rows_(key) {
  const sheet = sheet_(key);
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return [];
  return sheet.getRange(2, 1, lastRow - 1, SHEETS[key].headers.length).getValues();
}

function findRow_(sheet, id) {
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return 0;
  const ids = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
  for (let i = 0; i < ids.length; i++) {
    if (String(ids[i][0]) === id) return i + 2;
  }
  return 0;
}

function withLock_(work) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) throw apiError_('요청이 몰려 처리하지 못했습니다. 잠시 후 다시 시도해 주세요.');
  try {
    return work();
  } finally {
    lock.releaseLock();
  }
}

function json_(value) {
  return ContentService.createTextOutput(JSON.stringify(value)).setMimeType(ContentService.MimeType.JSON);
}

function apiError_(message, code) {
  const error = new Error(message);
  error.isApiError = true;
  error.code = code || '';
  return error;
}

function prop_(name) {
  return String(PropertiesService.getScriptProperties().getProperty(name) || '').trim();
}

function alertHour_() {
  const hour = Number(prop_('ALERT_HOUR') || 17);
  return isInteger_(hour) && hour >= 0 && hour <= 23 ? hour : 17;
}

function requiredText_(value, maxLength, message) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > maxLength) throw apiError_(message);
  return value.trim();
}

function optionalText_(value, maxLength, message) {
  if (value === undefined || value === null) return '';
  if (typeof value !== 'string' || value.trim().length > maxLength) throw apiError_(message);
  return value.trim();
}

// =, +, -, @ 로 시작하는 글이 시트에서 수식으로 실행되지 않도록 앞에 ' 를 붙인다
function safeText_(value) {
  const text = String(value || '');
  return /^[=+\-@]/.test(text) ? "'" + text : text;
}

function validId_(value) {
  if (typeof value !== 'string' || !/^[0-9a-f-]{36}$/i.test(value)) throw apiError_('항목 번호가 올바르지 않습니다.');
  return value;
}

function isToken_(value) {
  return typeof value === 'string' && /^[0-9a-f]{64}$/.test(value);
}

function isInteger_(value) {
  return typeof value === 'number' && isFinite(value) && Math.floor(value) === value;
}

function isYes_(value) {
  return value === true || /^(y|yes|o|true|예)$/i.test(String(value || '').trim());
}

function sha256_(text) {
  return Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, text, Utilities.Charset.UTF_8));
}

function toIso_(value) {
  if (value instanceof Date && !isNaN(value.getTime())) return value.toISOString();
  return value ? String(value) : '';
}

function formatKoreanDate_(iso) {
  const date = new Date(iso);
  return isNaN(date.getTime()) ? '일시 미상' : Utilities.formatDate(date, TIME_ZONE, 'M/d HH:mm');
}

function elapsedText_(iso) {
  const date = new Date(iso);
  if (isNaN(date.getTime())) return '';
  const hours = Math.floor((Date.now() - date.getTime()) / 3600000);
  if (hours < 1) return '1시간 이내';
  if (hours < 24) return hours + '시간 경과';
  return Math.floor(hours / 24) + '일 경과';
}

function escapeHtml_(value) {
  return String(value).replace(/[&<>"']/g, function (character) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character];
  });
}
