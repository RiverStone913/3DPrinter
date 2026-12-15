import { APPS_SCRIPT_URL } from "./config.js";

const endpoint = APPS_SCRIPT_URL || "/local-api";

export class APIError extends Error {
  constructor(message, code = "") {
    super(message);
    this.code = code;
  }
}

// Apps Script 웹 앱은 CORS 사전 요청(OPTIONS)을 받지 못하므로
// text/plain 본문의 POST 한 가지 방식으로만 요청한다.
export async function callAPI(action, payload = {}, token) {
  let response;
  try {
    response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ ...payload, action, token }),
      cache: "no-store",
      redirect: "follow",
    });
  } catch {
    throw new APIError("서버에 연결하지 못했어요. 인터넷 연결을 확인해 주세요.", "NETWORK");
  }
  let result;
  try {
    result = await response.json();
  } catch {
    throw new APIError("서버 응답을 읽지 못했어요. Apps Script 배포 설정을 확인해 주세요.", "BAD_RESPONSE");
  }
  if (!result || result.ok !== true) throw new APIError(result?.error || "요청을 처리하지 못했어요.", result?.code || "");
  return result.data;
}
