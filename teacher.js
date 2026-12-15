import { callAPI } from "./api-client.js";
import { GOOGLE_CLIENT_ID } from "./config.js";

const tokenKey = "printcare_teacher_token";
const reportStatuses = ["확인 대기", "확인 중", "해결 완료"];
const deviceCount = 10;
const dayMs = 24 * 60 * 60 * 1000;
const pollIntervalMs = 60 * 1000; // 교사 화면이 열려 있는 동안 새 신고를 확인하는 간격
const baseTitle = document.title;

const $ = (selector) => document.querySelector(selector);

function isUnresolved(report) {
  return report.status !== "해결 완료";
}

function statusClass(status) {
  return status === "해결 완료" ? "status-resolved" : status === "확인 중" ? "status-in-progress" : "status-pending";
}

function elapsedText(iso) {
  const time = new Date(iso).getTime();
  if (Number.isNaN(time)) return "";
  const hours = Math.floor((Date.now() - time) / (60 * 60 * 1000));
  if (hours < 1) return "1시간 이내";
  if (hours < 24) return `${hours}시간 경과`;
  return `${Math.floor(hours / 24)}일 경과`;
}

function isSameLocalDay(iso, now = new Date()) {
  const date = new Date(iso);
  return !Number.isNaN(date.getTime()) && date.toDateString() === now.toDateString();
}

// 교사 관리 화면: 구글 로그인(비상용 암호 포함), 신고 모니터링, 통계, 처리 메모, 문제 해결 안내 관리
export function createTeacherPanel({ escapeHTML, formatDate, showToast, reloadReports, reloadGuides }) {
  let session = null;
  let token = localStorage.getItem(tokenKey) || "";
  let reports = [];
  let guides = [];
  let editingReportId = null;
  let editingGuideId = null;
  let googleReady = false;
  let knownReportIds = null; // 이미 본 신고 ID. null이면 다음 목록을 기준으로 삼는다
  let pollTimer = null;
  let unseenCount = 0;
  let lastCheckedAt = null;

  const isAuthenticated = () => Boolean(session);

  /* ───── 새 신고 웹 알림 ───── */

  function notificationState() {
    if (!("Notification" in window)) return "unsupported";
    return Notification.permission; // default | granted | denied
  }

  function renderLiveStatus() {
    const state = notificationState();
    const labels = { granted: "켜짐", denied: "차단됨", default: "꺼짐", unsupported: "화면 안 알림만" };
    const help = {
      granted: "다른 탭이나 프로그램을 보고 있어도 새 신고가 들어오면 알림이 떠요. 이 화면은 열어 두세요.",
      denied: "브라우저가 알림을 막고 있어요. 주소창 왼쪽 아이콘 → 사이트 설정에서 알림을 허용해 주세요.",
      default: "알림을 켜면 다른 탭을 보고 있어도 새 신고를 바로 알려 드려요.",
      unsupported: "이 브라우저는 바탕화면 알림을 지원하지 않아요. 화면 안 알림과 탭 제목으로 알려 드려요.",
    };
    $("#live-status").textContent = labels[state];
    $("#live-status").dataset.state = state;
    $("#live-help").textContent = help[state];
    $("#enable-notifications").hidden = state !== "default";
    $("#live-last-check").textContent = lastCheckedAt
      ? `1분마다 확인 · 마지막 ${new Intl.DateTimeFormat("ko-KR", { hour: "2-digit", minute: "2-digit", hour12: false }).format(lastCheckedAt)}`
      : "1분마다 확인";
  }

  function clearUnseen() {
    unseenCount = 0;
    document.title = baseTitle;
  }

  function isTeacherPageVisible() {
    return !document.hidden && location.hash === "#teacher";
  }

  function announceNewReports(fresh) {
    const first = fresh[0];
    const summary = `${first.deviceNumber}번 기기 · ${first.symptom}${fresh.length > 1 ? ` 외 ${fresh.length - 1}건` : ""}`;
    showToast(`새 고장 신고: ${summary}`);
    if (!isTeacherPageVisible()) {
      unseenCount += fresh.length;
      document.title = `(${unseenCount}) 새 신고 · ${baseTitle}`;
    }
    if (notificationState() !== "granted") return;
    try {
      const notification = new Notification(`새 고장 신고 ${fresh.length}건`, {
        body: `${summary}\n${first.description.slice(0, 80)}`,
        tag: "printcare-new-report",
        icon: document.querySelector('link[rel="icon"]')?.href,
      });
      notification.onclick = () => {
        window.focus();
        location.hash = "#teacher";
        notification.close();
      };
    } catch {
      // 일부 모바일 브라우저는 페이지에서 바로 알림을 만들 수 없다. 화면 안 알림으로 대신한다.
    }
  }

  function detectNewReports(list) {
    if (knownReportIds) {
      const fresh = list.filter((report) => !knownReportIds.has(report.id));
      if (fresh.length) announceNewReports(fresh);
    }
    knownReportIds = new Set(list.map((report) => report.id));
    lastCheckedAt = new Date();
    renderLiveStatus();
  }

  function startPolling() {
    stopPolling();
    // 이미 불러온 목록이 있으면 그것을 기준으로 삼아, 로그인 전부터 있던 신고는 알리지 않는다
    knownReportIds = reports.length ? new Set(reports.map((report) => report.id)) : null;
    pollTimer = window.setInterval(() => { reloadReports(); }, pollIntervalMs);
    renderLiveStatus();
  }

  function stopPolling() {
    window.clearInterval(pollTimer);
    pollTimer = null;
    knownReportIds = null;
    clearUnseen();
  }

  async function teacherRequest(action, payload = {}) {
    try {
      return await callAPI(action, payload, token);
    } catch (error) {
      if (error.code === "UNAUTHORIZED") clearSession("로그인이 만료되었어요. 다시 로그인해 주세요.");
      throw error;
    }
  }

  function setMessage(message) {
    $("#admin-message").textContent = message;
  }

  function updateAuthUI() {
    const authenticated = isAuthenticated();
    $("#teacher-login").hidden = authenticated;
    $("#teacher-dashboard").hidden = !authenticated;
    $("#teacher-nav").hidden = !authenticated;
    $("#teacher-entry-text").textContent = authenticated ? "교사 관리 화면으로 이동" : "교사 로그인";
    if (!authenticated) return;
    const method = session.method === "google" ? "구글 계정" : "비상용 암호";
    $("#teacher-identity").textContent = session.email ? `${session.name} (${session.email})` : session.name;
    const expiresAt = new Date(session.expiresAt);
    const until = Number.isNaN(expiresAt.getTime()) ? "" : ` · ${new Intl.DateTimeFormat("ko-KR", { hour: "2-digit", minute: "2-digit", hour12: false }).format(expiresAt)}까지 유지`;
    $("#teacher-session-meta").textContent = `${method}으로 로그인${until}`;
    const alert = session.alert || {};
    $("#alert-info").innerHTML = `평일 <strong>${escapeHTML(alert.hour ?? 17)}시</strong> 무렵, 해결되지 않은 신고가 있으면 교사명단에서 <strong>알림 Y</strong>로 표시된 <strong>${escapeHTML(alert.recipients ?? 0)}명</strong>에게 메일을 보냅니다. 받는 사람은 구글 시트의 <strong>교사명단</strong>에서, 시각은 Apps Script의 <strong>ALERT_HOUR</strong> 속성에서 바꿀 수 있어요.`;
  }

  function saveSession(data) {
    session = data;
    if (data.token) {
      token = data.token;
      localStorage.setItem(tokenKey, token);
    }
    setMessage("");
    updateAuthUI();
  }

  function clearSession(message) {
    stopPolling();
    session = null;
    token = "";
    localStorage.removeItem(tokenKey);
    guides = [];
    updateAuthUI();
    if (message) setMessage(message);
    renderGoogleButton();
  }

  async function afterLogin(data, toast) {
    saveSession(data);
    showToast(toast);
    startPolling();
    renderDashboard();
    await Promise.all([reloadReports(), loadAllGuides()]);
  }

  /* ───── 구글 로그인 ───── */

  function loadGoogleScript() {
    if (window.google?.accounts?.id) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://accounts.google.com/gsi/client";
      script.async = true;
      script.onload = resolve;
      script.onerror = () => reject(new Error("구글 로그인 도구를 불러오지 못했어요."));
      document.head.append(script);
    });
  }

  async function renderGoogleButton() {
    const note = $("#google-login-note");
    if (isAuthenticated()) return;
    if (!GOOGLE_CLIENT_ID) {
      note.textContent = "구글 로그인이 아직 설정되지 않았어요. config.js의 GOOGLE_CLIENT_ID를 확인해 주세요.";
      return;
    }
    try {
      await loadGoogleScript();
      if (!googleReady) {
        window.google.accounts.id.initialize({ client_id: GOOGLE_CLIENT_ID, callback: handleGoogleCredential, ux_mode: "popup" });
        googleReady = true;
      }
      const container = $("#google-login-button");
      container.innerHTML = "";
      window.google.accounts.id.renderButton(container, { theme: "outline", size: "large", text: "signin_with", shape: "rectangular", locale: "ko", width: 260 });
      note.textContent = "교사명단에 등록된 학교 구글 계정으로 로그인하세요.";
    } catch (error) {
      note.textContent = error.message;
    }
  }

  async function handleGoogleCredential(response) {
    setMessage("구글 계정을 확인하고 있어요.");
    try {
      const data = await callAPI("loginGoogle", { credential: response.credential });
      await afterLogin(data, `${data.name} 선생님, 환영합니다.`);
    } catch (error) {
      setMessage(error.message);
    }
  }

  /* ───── 통계 · 알림 ───── */

  function renderStats() {
    const unresolved = reports.filter(isUnresolved);
    const overdue = unresolved.filter((report) => Date.now() - new Date(report.createdAt).getTime() > dayMs);
    const today = reports.filter((report) => isSameLocalDay(report.createdAt));
    const resolved = reports.length - unresolved.length;
    const tiles = [
      ["미해결", unresolved.length, "확인 대기 + 확인 중"],
      ["24시간 넘은 미해결", overdue.length, "먼저 확인이 필요해요"],
      ["오늘 들어온 신고", today.length, new Intl.DateTimeFormat("ko-KR", { month: "long", day: "numeric" }).format(new Date())],
      ["해결 완료", resolved, `전체 ${reports.length}건 중`],
    ];
    $("#teacher-stats").innerHTML = tiles.map(([label, value, note], index) => `<div class="stat-tile${index === 1 && value ? " is-warning" : ""}"><span class="stat-label">${label}</span><strong class="stat-value">${value}<small>건</small></strong><span class="stat-note">${escapeHTML(note)}</span></div>`).join("");

    const alertBox = $("#teacher-alert");
    if (overdue.length) {
      const devices = [...new Set(overdue.map((report) => report.deviceNumber))].sort((a, b) => a - b).map((number) => `${number}번`).join(", ");
      alertBox.innerHTML = `<span class="teacher-alert-mark" aria-hidden="true">!</span><p><strong>24시간 넘게 해결되지 않은 신고가 ${overdue.length}건 있어요.</strong> 기기 ${escapeHTML(devices)}을 확인해 주세요.</p><button type="button" class="admin-action-button" data-filter-overdue>모아 보기</button>`;
      alertBox.hidden = false;
    } else {
      alertBox.hidden = true;
      alertBox.innerHTML = "";
    }
  }

  // 막대 하나는 한 항목의 신고 수. 단일 계열이라 범례 없이 제목으로 설명한다.
  function barChart(rows, emptyText) {
    if (!rows.length || rows.every((row) => row.total === 0)) return `<p class="chart-empty">${emptyText}</p>`;
    const max = Math.max(...rows.map((row) => row.total), 1);
    return `<div class="bar-chart" role="table">${rows.map((row) => {
      const width = row.total ? Math.max((row.total / max) * 100, 3) : 0;
      const tooltip = `${row.label}: 신고 ${row.total}건, 미해결 ${row.unresolved}건`;
      return `<div class="bar-row" role="row" title="${escapeHTML(tooltip)}"><span class="bar-label" role="cell">${escapeHTML(row.label)}</span><span class="bar-track" role="cell" aria-label="${escapeHTML(tooltip)}"><span class="bar-fill" style="width:${width}%"></span></span><span class="bar-value" role="cell">${row.total}${row.unresolved ? `<small> · 미해결 ${row.unresolved}</small>` : ""}</span></div>`;
    }).join("")}</div>`;
  }

  function renderCharts() {
    const deviceRows = Array.from({ length: deviceCount }, (_, index) => {
      const number = index + 1;
      const list = reports.filter((report) => report.deviceNumber === number);
      return { label: `${number}번`, total: list.length, unresolved: list.filter(isUnresolved).length };
    });
    $("#device-chart").innerHTML = barChart(deviceRows, "아직 신고가 없어요.");

    const bySymptom = new Map();
    reports.forEach((report) => {
      const entry = bySymptom.get(report.symptom) || { label: report.symptom, total: 0, unresolved: 0 };
      entry.total += 1;
      if (isUnresolved(report)) entry.unresolved += 1;
      bySymptom.set(report.symptom, entry);
    });
    let symptomRows = [...bySymptom.values()].sort((a, b) => b.total - a.total);
    if (symptomRows.length > 7) {
      const rest = symptomRows.slice(6);
      symptomRows = [...symptomRows.slice(0, 6), { label: `그 밖의 ${rest.length}종`, total: rest.reduce((sum, row) => sum + row.total, 0), unresolved: rest.reduce((sum, row) => sum + row.unresolved, 0) }];
    }
    $("#symptom-chart").innerHTML = barChart(symptomRows, "아직 신고가 없어요.");
  }

  /* ───── 신고 모니터링 ───── */

  function filteredReports() {
    const device = $("#filter-device").value;
    const status = $("#filter-status").value;
    const period = $("#filter-period").value;
    const keyword = $("#filter-keyword").value.trim().toLowerCase();
    const now = Date.now();
    return reports.filter((report) => {
      if (device && report.deviceNumber !== Number(device)) return false;
      if (status === "unresolved" && !isUnresolved(report)) return false;
      if (status === "overdue" && !(isUnresolved(report) && now - new Date(report.createdAt).getTime() > dayMs)) return false;
      if (reportStatuses.includes(status) && report.status !== status) return false;
      if (period === "today" && !isSameLocalDay(report.createdAt)) return false;
      if (["7", "30"].includes(period) && now - new Date(report.createdAt).getTime() > Number(period) * dayMs) return false;
      if (keyword && ![report.symptom, report.description, report.name, report.memo].join(" ").toLowerCase().includes(keyword)) return false;
      return true;
    });
  }

  function renderReportList() {
    const list = filteredReports();
    $("#filter-count").textContent = `${list.length}건 / 전체 ${reports.length}건`;
    const container = $("#teacher-report-list");
    if (!list.length) {
      container.innerHTML = `<div class="empty-reports">${reports.length ? "조건에 맞는 신고가 없어요." : "아직 신고가 없어요."}</div>`;
      return;
    }
    container.innerHTML = list.map((report) => {
      const id = escapeHTML(report.id);
      const elapsed = isUnresolved(report) ? `<span class="elapsed${Date.now() - new Date(report.createdAt).getTime() > dayMs ? " is-overdue" : ""}">${escapeHTML(elapsedText(report.createdAt))}</span>` : "";
      const memo = report.memo
        ? `<p class="teacher-memo"><b>처리 메모</b> ${escapeHTML(report.memo)}${report.handledBy ? ` <span>— ${escapeHTML(report.handledBy)}</span>` : ""}</p>`
        : report.handledBy ? `<p class="teacher-memo is-empty">마지막 처리: ${escapeHTML(report.handledBy)}</p>` : "";
      const options = reportStatuses.map((item) => `<option${item === report.status ? " selected" : ""}>${item}</option>`).join("");
      return `<article class="teacher-report">
        <div class="teacher-report-main">
          <span class="report-device">${escapeHTML(report.deviceNumber)}번 기기</span>
          <div class="teacher-report-body">
            <strong>${escapeHTML(report.symptom)}</strong>
            <p>${escapeHTML(report.description)}</p>
            <small>${escapeHTML(report.name || "익명")} · ${escapeHTML(formatDate(report))} ${elapsed}</small>
            ${memo}
          </div>
        </div>
        <div class="teacher-report-actions">
          <select class="report-status-select ${statusClass(report.status)}" data-status-report="${id}" aria-label="처리 상태">${options}</select>
          <button type="button" class="admin-action-button" data-edit-report="${id}">메모·수정</button>
          <button type="button" class="admin-action-button danger" data-delete-report="${id}">삭제</button>
        </div>
      </article>`;
    }).join("");
  }

  function renderDashboard() {
    if (!isAuthenticated()) return;
    renderStats();
    renderCharts();
    renderReportList();
  }

  function openEditDialog(id) {
    const report = reports.find((item) => item.id === id);
    if (!report) return;
    editingReportId = id;
    $("#edit-device-number").value = String(report.deviceNumber);
    $("#edit-symptom").value = report.symptom;
    $("#edit-description").value = report.description;
    $("#edit-name").value = report.name || "";
    $("#edit-status").value = report.status || "확인 대기";
    $("#edit-memo").value = report.memo || "";
    $("#edit-report-dialog").showModal();
    $("#edit-memo").focus();
  }

  function closeEditDialog() {
    $("#edit-report-dialog").close();
    editingReportId = null;
  }

  /* ───── 문제 해결 안내 관리 ───── */

  async function loadAllGuides() {
    if (!isAuthenticated()) return;
    try {
      guides = await teacherRequest("listAllGuides");
    } catch (error) {
      guides = [];
      $("#guide-admin-list").innerHTML = `<div class="empty-reports">${escapeHTML(error.message)}</div>`;
      return;
    }
    renderGuideList();
  }

  function renderGuideList() {
    const container = $("#guide-admin-list");
    if (!guides.length) {
      container.innerHTML = '<div class="empty-reports">아직 추가한 안내가 없어요. 기본 안내 6가지는 그대로 표시됩니다.</div>';
      return;
    }
    container.innerHTML = guides.map((guide) => `<article class="guide-admin-item${guide.visible ? "" : " is-hidden"}">
      <div><strong>${escapeHTML(guide.title)}</strong><small>${guide.visible ? "학생 화면에 표시" : "숨김"} · 순서 ${escapeHTML(guide.order)} · 단계 ${guide.steps.length}개${guide.updatedBy ? ` · ${escapeHTML(guide.updatedBy)}` : ""}</small></div>
      <div class="guide-admin-actions"><button type="button" class="admin-action-button" data-edit-guide="${escapeHTML(guide.id)}">수정</button><button type="button" class="admin-action-button danger" data-delete-guide="${escapeHTML(guide.id)}">삭제</button></div>
    </article>`).join("");
  }

  function openGuideForm(guide) {
    editingGuideId = guide?.id || null;
    $("#guide-form-title").textContent = guide ? "안내 수정" : "새 안내 추가";
    $("#tguide-title").value = guide?.title || "";
    $("#tguide-intro").value = guide?.intro || "";
    $("#tguide-steps").value = guide?.steps.join("\n") || "";
    $("#tguide-stop").value = guide?.stop || "";
    $("#tguide-order").value = guide ? String(guide.order) : "100";
    $("#tguide-visible").checked = guide ? guide.visible : true;
    $("#guide-form").hidden = false;
    $("#tguide-title").focus();
  }

  function closeGuideForm() {
    editingGuideId = null;
    $("#guide-form").reset();
    $("#guide-form").hidden = true;
  }

  /* ───── 이벤트 연결 ───── */

  function bindEvents() {
    $("#enable-notifications").addEventListener("click", async () => {
      if (notificationState() !== "default") return;
      const permission = await Notification.requestPermission();
      renderLiveStatus();
      if (permission === "granted") {
        try {
          new Notification("새 신고 알림이 켜졌어요", { body: "이 화면을 열어 두면 새 고장 신고를 바로 알려 드려요.", tag: "printcare-test", icon: document.querySelector('link[rel="icon"]')?.href });
        } catch { /* 화면 안 안내로 충분하다 */ }
        showToast("새 신고 알림을 켰어요.");
      }
    });
    const resetWhenSeen = () => { if (isTeacherPageVisible()) clearUnseen(); };
    document.addEventListener("visibilitychange", resetWhenSeen);
    window.addEventListener("hashchange", resetWhenSeen);
    window.addEventListener("focus", resetWhenSeen);

    $("#admin-login-form").addEventListener("submit", async (event) => {
      event.preventDefault();
      const passwordInput = $("#admin-password");
      const button = event.currentTarget.querySelector('[type="submit"]');
      button.disabled = true;
      setMessage("암호를 확인하고 있어요.");
      try {
        const data = await callAPI("loginPassword", { password: passwordInput.value });
        passwordInput.value = "";
        await afterLogin(data, "비상용 암호로 로그인했어요.");
      } catch (error) {
        setMessage(error.message);
      } finally {
        button.disabled = false;
      }
    });

    $("#admin-logout").addEventListener("click", async () => {
      const oldToken = token;
      clearSession("로그아웃했어요.");
      window.google?.accounts?.id?.disableAutoSelect();
      try { await callAPI("logout", {}, oldToken); } catch { /* 로그아웃은 화면에서 이미 처리했다 */ }
    });

    ["#filter-device", "#filter-status", "#filter-period"].forEach((selector) => $(selector).addEventListener("change", renderReportList));
    $("#filter-keyword").addEventListener("input", renderReportList);
    $("#filter-reset").addEventListener("click", () => {
      $("#filter-device").value = "";
      $("#filter-status").value = "";
      $("#filter-period").value = "";
      $("#filter-keyword").value = "";
      renderReportList();
    });
    $("#teacher-alert").addEventListener("click", (event) => {
      if (!event.target.closest("[data-filter-overdue]")) return;
      $("#filter-status").value = "overdue";
      renderReportList();
      $("#teacher-monitor").scrollIntoView({ behavior: "smooth" });
    });
    $("#teacher-refresh").addEventListener("click", async () => {
      await reloadReports();
      showToast("신고 목록을 새로 불러왔어요.");
    });

    const reportList = $("#teacher-report-list");
    reportList.addEventListener("change", async (event) => {
      const control = event.target.closest("[data-status-report]");
      if (!control) return;
      control.disabled = true;
      try {
        await teacherRequest("updateReport", { id: control.dataset.statusReport, changes: { status: control.value } });
        await reloadReports();
        showToast(`처리 상태를 '${control.value}'(으)로 바꿨어요.`);
      } catch (error) {
        showToast(error.message);
        control.disabled = false;
      }
    });
    reportList.addEventListener("click", async (event) => {
      const editButton = event.target.closest("[data-edit-report]");
      if (editButton) {
        openEditDialog(editButton.dataset.editReport);
        return;
      }
      const deleteButton = event.target.closest("[data-delete-report]");
      if (!deleteButton || !window.confirm("이 신고를 삭제할까요? 삭제한 신고는 복구할 수 없습니다.")) return;
      try {
        await teacherRequest("deleteReport", { id: deleteButton.dataset.deleteReport });
        await reloadReports();
        showToast("신고를 삭제했어요.");
      } catch (error) {
        showToast(error.message);
      }
    });

    $("#edit-report-form").addEventListener("submit", async (event) => {
      event.preventDefault();
      const form = event.currentTarget;
      if (!form.reportValidity() || !editingReportId) return;
      const button = form.querySelector('[type="submit"]');
      button.disabled = true;
      try {
        await teacherRequest("updateReport", {
          id: editingReportId,
          changes: {
            deviceNumber: Number($("#edit-device-number").value),
            symptom: $("#edit-symptom").value.trim(),
            description: $("#edit-description").value.trim(),
            name: $("#edit-name").value.trim(),
            status: $("#edit-status").value,
            memo: $("#edit-memo").value.trim(),
          },
        });
        closeEditDialog();
        await reloadReports();
        showToast("신고 내용과 처리 메모를 저장했어요.");
      } catch (error) {
        showToast(error.message);
      } finally {
        button.disabled = false;
      }
    });
    $("#cancel-edit").addEventListener("click", closeEditDialog);
    $("#close-edit-dialog").addEventListener("click", closeEditDialog);

    $("#guide-new").addEventListener("click", () => openGuideForm(null));
    $("#guide-cancel").addEventListener("click", closeGuideForm);
    $("#guide-admin-list").addEventListener("click", async (event) => {
      const editButton = event.target.closest("[data-edit-guide]");
      if (editButton) {
        openGuideForm(guides.find((guide) => guide.id === editButton.dataset.editGuide));
        return;
      }
      const deleteButton = event.target.closest("[data-delete-guide]");
      if (!deleteButton || !window.confirm("이 안내를 삭제할까요? 학생 화면에서도 사라집니다.")) return;
      try {
        await teacherRequest("deleteGuide", { id: deleteButton.dataset.deleteGuide });
        await Promise.all([loadAllGuides(), reloadGuides()]);
        showToast("안내를 삭제했어요.");
      } catch (error) {
        showToast(error.message);
      }
    });
    $("#guide-form").addEventListener("submit", async (event) => {
      event.preventDefault();
      const form = event.currentTarget;
      if (!form.reportValidity()) return;
      const button = form.querySelector('[type="submit"]');
      button.disabled = true;
      try {
        await teacherRequest("saveGuide", {
          guide: {
            id: editingGuideId || undefined,
            title: $("#tguide-title").value.trim(),
            intro: $("#tguide-intro").value.trim(),
            steps: $("#tguide-steps").value.split("\n").map((step) => step.trim()).filter(Boolean),
            stop: $("#tguide-stop").value.trim(),
            order: Number($("#tguide-order").value || 100),
            visible: $("#tguide-visible").checked,
          },
        });
        closeGuideForm();
        await Promise.all([loadAllGuides(), reloadGuides()]);
        showToast("문제 해결 안내를 저장했어요.");
      } catch (error) {
        showToast(error.message);
      } finally {
        button.disabled = false;
      }
    });
  }

  async function init() {
    bindEvents();
    updateAuthUI();
    if (token) {
      try {
        const data = await callAPI("getSession", {}, token);
        if (data.authenticated) {
          saveSession(data);
          startPolling();
          renderDashboard();
          loadAllGuides();
        } else {
          clearSession("로그인이 만료되었어요. 다시 로그인해 주세요.");
        }
      } catch {
        // 서버 연결 실패 시 저장된 로그인 정보는 남겨 두고 다음 접속 때 다시 확인한다
      }
    }
    renderGoogleButton();
  }

  return {
    init,
    isAuthenticated,
    onReports(list) {
      reports = list;
      if (isAuthenticated()) detectNewReports(list);
      renderDashboard();
    },
  };
}
