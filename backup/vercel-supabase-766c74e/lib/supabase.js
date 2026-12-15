import { apiError } from "./api-utils.js";

// 환경 변수에 붙여 넣을 때 흔히 생기는 실수(앞뒤 공백·줄바꿈, https:// 누락,
// 끝에 붙은 / 또는 /rest/v1)를 바로잡아 올바른 프로젝트 주소로 만든다.
function normalizeProjectURL(value) {
  let projectURL = (value || "").trim().replace(/^["']|["']$/g, "").trim();
  if (!projectURL) return "";
  if (!/^https?:\/\//i.test(projectURL)) projectURL = `https://${projectURL}`;
  return projectURL.replace(/\/+$/, "").replace(/\/rest\/v1$/i, "");
}

export async function supabaseRequest(path, { method = "GET", body, prefer } = {}) {
  const projectURL = normalizeProjectURL(process.env.SUPABASE_URL);
  const serviceKey = (process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
  if (!projectURL || !serviceKey) {
    throw apiError(503, "Vercel의 Supabase 환경 변수를 설정해 주세요.", true);
  }

  let host;
  try {
    host = new URL(projectURL).host;
  } catch {
    throw apiError(503, "SUPABASE_URL 형식이 올바르지 않습니다. https://프로젝트ID.supabase.co 형태로 설정해 주세요.", true);
  }

  const headers = {
    apikey: serviceKey,
    Accept: "application/json",
  };
  // 새 형식의 비밀 키(sb_secret_...)는 apikey 헤더만 사용한다
  if (!serviceKey.startsWith("sb_secret_")) {
    headers.Authorization = `Bearer ${serviceKey}`;
  }
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (prefer) headers.Prefer = prefer;

  let response;
  try {
    response = await fetch(`${projectURL}/rest/v1/${path}`, {
      method,
      headers,
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
  } catch (error) {
    // 정확한 원인은 Vercel > Logs 에서 확인할 수 있다. (키 값은 기록하지 않는다)
    const cause = error?.cause?.code || error?.cause?.message || error?.message;
    console.error(`[supabase] 연결 실패 host=${host} cause=${cause}`);
    if (error?.cause?.code === "ENOTFOUND") {
      throw apiError(502, "Supabase 프로젝트 주소를 찾을 수 없습니다. 프로젝트가 삭제·중지되었거나 SUPABASE_URL이 잘못되었습니다.", true);
    }
    throw apiError(502, "Supabase에 연결하지 못했습니다.", true);
  }

  const text = await response.text();
  if (!response.ok) {
    console.error(`[supabase] 요청 실패 host=${host} status=${response.status} body=${text.slice(0, 300)}`);
    throw apiError(502, `Supabase 요청이 실패했습니다. 프로젝트 설정과 SQL 표를 확인해 주세요. (상태 코드 ${response.status})`, true);
  }
  if (!text) return [];
  try {
    return JSON.parse(text);
  } catch {
    throw apiError(502, "Supabase에서 올바른 응답을 받지 못했습니다.", true);
  }
}
