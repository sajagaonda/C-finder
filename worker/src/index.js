// LOCAL MVP. Do not deploy this worker to DEV or PROD yet.
import { enterStudent } from "./auth.js";

const allowedOrigins = new Set(["http://localhost:14000", "http://127.0.0.1:14000"]);
function withHeaders(response, origin) {
  const headers = new Headers(response.headers);
  headers.set("Cache-Control", "no-store");
  headers.append("Vary", "Origin");
  if (allowedOrigins.has(origin)) {
    headers.set("Access-Control-Allow-Origin", origin);
    headers.set("Access-Control-Allow-Credentials", "true");
    headers.set("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    headers.set("Access-Control-Allow-Headers", "Content-Type");
  }
  return new Response(response.body, { status: response.status, headers });
}
async function health(env) {
  try {
    const { results } = await env.DB.prepare(
      "SELECT version_id, COUNT(*) AS question_count FROM assessment_questions GROUP BY version_id ORDER BY version_id"
    ).all();
    const ok = results.length === 2 && results[0].version_id === "h-v1" &&
      results[1].version_id === "m-v1" && results.every(row => row.question_count === 64);
    return Response.json({ ok, questions: results }, { status: ok ? 200 : 503 });
  } catch {
    return Response.json({ ok: false, error: "DATABASE_NOT_READY" }, { status: 503 });
  }
}
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = request.headers.get("Origin");
    if (origin && !allowedOrigins.has(origin)) return withHeaders(
      Response.json({ ok: false, error: "ORIGIN_NOT_ALLOWED" }, { status: 403 }), origin);
    let response;
    try {
      if (request.method === "OPTIONS" && url.pathname === "/api/v1/student/enter")
        response = new Response(null, { status: 204 });
      else if (request.method === "GET" && url.pathname === "/api/v1/health")
        response = await health(env);
      else if (request.method === "POST" && url.pathname === "/api/v1/student/enter")
        response = await enterStudent(request, env);
      else response = Response.json({ ok: false, error: "NOT_FOUND" }, { status: 404 });
    } catch {
      // Never log the submitted access code, cookie, or student identifiers.
      response = Response.json({ ok: false, error: "INTERNAL_ERROR" }, { status: 500 });
    }
    return withHeaders(response, origin);
  }
};
