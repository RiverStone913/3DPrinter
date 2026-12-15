// 로컬 미리보기(npm run dev)용 테스트 서버
// config.js의 APPS_SCRIPT_URL이 비어 있으면 화면이 /local-api 로 요청한다.
// Apps Script(Code.gs)와 같은 action 형식을 흉내 내며, 데이터는 data/ 폴더의 JSON 파일에 저장한다.
// 구글 로그인은 로컬에서 확인할 수 없으므로 .env의 REPORT_ADMIN_PASSWORD(비상용 암호)로만 로그인한다.
import { createHash, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const dataDirectory = fileURLToPath(new URL("./data/", import.meta.url));
const files = {
  reports: fileURLToPath(new URL("./data/reports.json", import.meta.url)),
  guides: fileURLToPath(new URL("./data/guides.json", import.meta.url)),
};
const statuses = ["확인 대기", "확인 중", "해결 완료"];
const sessionSeconds = 6 * 60 * 60;
const sessions = new Map();
let writeQueue = Promise.resolve();

function apiError(message, code = "") {
  const error = new Error(message);
  error.isApiError = true;
  error.code = code;
  return error;
}

async function readAdminPassword() {
  if (process.env.REPORT_ADMIN_PASSWORD) return process.env.REPORT_ADMIN_PASSWORD;
  for (const filename of [".env.local", ".env"]) {
    try {
      const contents = await readFile(new URL(`./${filename}`, import.meta.url), "utf8");
      const assignment = contents.split(/\r?\n/).find((line) => line.trimStart().startsWith("REPORT_ADMIN_PASSWORD="));
      if (!assignment) continue;
      let value = assignment.slice(assignment.indexOf("=") + 1).trim();
      if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) value = value.slice(1, -1);
      if (value) return value;
    } catch {
      // 이 컴퓨터에 아직 .env가 없을 수 있다
    }
  }
  return "";
}

async function readList(name) {
  try {
    const value = JSON.parse(await readFile(files[name], "utf8"));
    return Array.isArray(value) ? value : [];
  } catch (error) {
    if (error.code === "ENOENT") return [];
    throw error;
  }
}

function updateList(name, mutate) {
  const operation = writeQueue.then(async () => {
    const list = await readList(name);
    const result = mutate(list);
    await mkdir(dataDirectory, { recursive: true });
    await writeFile(`${files[name]}.tmp`, JSON.stringify(list, null, 2), "utf8");
    await rename(`${files[name]}.tmp`, files[name]);
    return result;
  });
  writeQueue = operation.then(() => undefined, () => undefined);
  return operation;
}

function text(value, maxLength, message, required) {
  if (value === undefined || value === null) value = "";
  if (typeof value !== "string" || value.trim().length > maxLength || (required && !value.trim())) throw apiError(message);
  return value.trim();
}

function validateReport(body, { partial, teacher }) {
  if (!body || typeof body !== "object") throw apiError("요청 형식이 올바르지 않습니다.");
  const changes = {};
  if (!partial || "deviceNumber" in body) {
    const deviceNumber = Number(body.deviceNumber);
    if (!Number.isInteger(deviceNumber) || deviceNumber < 1 || deviceNumber > 10) throw apiError("기기 번호는 1번부터 10번까지 선택해 주세요.");
    changes.deviceNumber = deviceNumber;
  }
  if (!partial || "symptom" in body) changes.symptom = text(body.symptom, 100, "문제 유형을 확인해 주세요.", true);
  if (!partial || "description" in body) changes.description = text(body.description, 500, "상황 설명을 확인해 주세요.", true);
  if (!partial || "name" in body) changes.name = text(body.name, 40, "이름 또는 별명을 확인해 주세요.", false);
  if (teacher && "status" in body) {
    if (!statuses.includes(body.status)) throw apiError("처리 상태를 확인해 주세요.");
    changes.status = body.status;
  }
  if (teacher && "memo" in body) changes.memo = text(body.memo, 500, "처리 메모는 500자 이내로 적어 주세요.", false);
  if (!Object.keys(changes).length) throw apiError("변경할 항목이 없습니다.");
  return changes;
}

function validateGuide(body) {
  if (!body || typeof body !== "object") throw apiError("요청 형식이 올바르지 않습니다.");
  const steps = (Array.isArray(body.steps) ? body.steps : []).map((step) => String(step).trim()).filter(Boolean);
  if (!steps.length || steps.length > 10 || steps.some((step) => step.length > 300)) throw apiError("점검 단계를 1~10줄로 적어 주세요.");
  const order = body.order === undefined ? 100 : Number(body.order);
  if (!Number.isInteger(order) || order < 0 || order > 9999) throw apiError("순서는 0~9999 사이 숫자로 적어 주세요.");
  return {
    id: body.id ? String(body.id) : "",
    title: text(body.title, 60, "제목을 60자 이내로 적어 주세요.", true),
    intro: text(body.intro, 300, "설명은 300자 이내로 적어 주세요.", false),
    steps,
    stop: text(body.stop, 300, "주의 사항은 300자 이내로 적어 주세요.", false),
    visible: body.visible !== false,
    order,
  };
}

function toClientReport(report) {
  return { memo: "", handledBy: "", updatedAt: "", ...report, status: statuses.includes(report.status) ? report.status : statuses[0] };
}

function sortGuides(list) {
  return [...list].sort((a, b) => a.order - b.order || a.title.localeCompare(b.title));
}

function readSession(token) {
  const session = typeof token === "string" && sessions.get(token);
  if (!session) return null;
  if (session.expiresAt <= Date.now()) {
    sessions.delete(token);
    return null;
  }
  return session;
}

function requireTeacher(request) {
  const session = readSession(request.token);
  if (!session) throw apiError("교사 로그인이 필요합니다.", "UNAUTHORIZED");
  return session;
}

function sessionInfo(session) {
  return { authenticated: true, name: session.name, email: session.email, method: session.method, expiresAt: new Date(session.expiresAt).toISOString(), alert: { hour: 17, recipients: 0 } };
}

function sha256(value) {
  return createHash("sha256").update(value).digest();
}

const actions = {
  async listReports() {
    return (await readList("reports")).map(toClientReport).sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  },
  async createReport(request) {
    const changes = validateReport(request.report, { partial: false, teacher: false });
    const report = { id: randomUUID(), ...changes, status: statuses[0], memo: "", handledBy: "", createdAt: new Date().toISOString(), updatedAt: "" };
    await updateList("reports", (list) => list.unshift(report));
    return report;
  },
  async updateReport(request) {
    const session = requireTeacher(request);
    const changes = validateReport(request.changes, { partial: true, teacher: true });
    const updated = await updateList("reports", (list) => {
      const report = list.find((item) => item.id === request.id);
      if (!report) return null;
      Object.assign(report, changes, { handledBy: session.name, updatedAt: new Date().toISOString() });
      return report;
    });
    if (!updated) throw apiError("신고를 찾을 수 없습니다.");
    return toClientReport(updated);
  },
  async deleteReport(request) {
    requireTeacher(request);
    const removed = await updateList("reports", (list) => {
      const index = list.findIndex((item) => item.id === request.id);
      return index === -1 ? null : list.splice(index, 1)[0];
    });
    if (!removed) throw apiError("신고를 찾을 수 없습니다.");
    return { deleted: true };
  },
  async listGuides() {
    return sortGuides((await readList("guides")).filter((guide) => guide.visible));
  },
  async listAllGuides(request) {
    requireTeacher(request);
    return sortGuides(await readList("guides"));
  },
  async saveGuide(request) {
    const session = requireTeacher(request);
    const guide = validateGuide(request.guide);
    const saved = await updateList("guides", (list) => {
      const value = { ...guide, id: guide.id || randomUUID(), updatedBy: session.name, updatedAt: new Date().toISOString() };
      if (!guide.id) {
        list.push(value);
        return value;
      }
      const index = list.findIndex((item) => item.id === guide.id);
      if (index === -1) return null;
      list[index] = value;
      return value;
    });
    if (!saved) throw apiError("수정할 안내 항목을 찾을 수 없습니다.");
    return saved;
  },
  async deleteGuide(request) {
    requireTeacher(request);
    const removed = await updateList("guides", (list) => {
      const index = list.findIndex((item) => item.id === request.id);
      return index === -1 ? null : list.splice(index, 1)[0];
    });
    if (!removed) throw apiError("안내 항목을 찾을 수 없습니다.");
    return { deleted: true };
  },
  async loginGoogle() {
    throw apiError("로컬 미리보기에서는 구글 로그인을 확인할 수 없어요. 비상용 암호로 로그인해 주세요.");
  },
  async loginPassword(request) {
    const expected = await readAdminPassword();
    if (!expected) throw apiError("비상용 관리자 암호가 설정되어 있지 않습니다. .env에 REPORT_ADMIN_PASSWORD를 설정해 주세요.");
    if (typeof request.password !== "string" || !request.password || request.password.length > 256 || !timingSafeEqual(sha256(request.password), sha256(expected))) {
      throw apiError("암호가 맞지 않습니다.");
    }
    const token = randomBytes(32).toString("hex");
    const session = { email: "", name: "비상 관리자", method: "password", expiresAt: Date.now() + sessionSeconds * 1000 };
    sessions.set(token, session);
    return { ...sessionInfo(session), token };
  },
  async getSession(request) {
    const session = readSession(request.token);
    return session ? sessionInfo(session) : { authenticated: false };
  },
  async logout(request) {
    if (typeof request.token === "string") sessions.delete(request.token);
    return { authenticated: false };
  },
};

async function readBody(request) {
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > 20_000) throw apiError("요청 내용이 너무 큽니다.");
    chunks.push(chunk);
  }
  try {
    const body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    if (body && typeof body === "object" && !Array.isArray(body)) return body;
  } catch {
    // 아래에서 같은 오류로 처리한다
  }
  throw apiError("요청 형식이 올바르지 않습니다.");
}

function sendJSON(response, value) {
  response.writeHead(200, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
  response.end(JSON.stringify(value));
}

export default {
  plugins: [{
    name: "printcare-local-api",
    configureServer(server) {
      server.middlewares.use(async (request, response, next) => {
        const pathname = new URL(request.url || "/", "http://localhost").pathname;
        if (pathname !== "/local-api") return next();
        try {
          if (request.method !== "POST") throw apiError("허용되지 않은 요청입니다.");
          const body = await readBody(request);
          const handler = Object.hasOwn(actions, body.action) ? actions[body.action] : null;
          if (!handler) throw apiError("알 수 없는 요청입니다.");
          sendJSON(response, { ok: true, data: await handler(body) });
        } catch (error) {
          if (!error.isApiError) console.error(error);
          sendJSON(response, { ok: false, error: error.isApiError ? error.message : "서버에서 요청을 처리하지 못했습니다.", code: error.code || "" });
        }
      });
    },
  }],
};
