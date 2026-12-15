// LOCAL database smoke test only. Do not deploy this worker.
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method !== "GET" || url.pathname !== "/api/v1/health") {
      return Response.json({ error: "NOT_FOUND" }, { status: 404 });
    }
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
};
