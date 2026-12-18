// Authenticated middle/high assessment APIs.
// Only complete answer arrays are accepted for temporary server storage.
import { resolveStudentSession } from "./session.js";

const encoder = new TextEncoder();
const noStore = { "Cache-Control": "no-store" };

function fail(error, status = 400) {
  return Response.json({ ok: false, error }, { status, headers: noStore });
}

function sha256Hex(value) {
  return crypto.subtle.digest("SHA-256", encoder.encode(value)).then(bytes =>
    Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2, "0")).join("")
  );
}

async function getAssessmentSession(request, env) {
  const session = await resolveStudentSession(request, env);
  if (!session) return { error: fail("SESSION_INVALID", 401) };
  if (!((session.school_type === "MIDDLE" && session.version_id === "m-v1") || (session.school_type === "HIGH" && session.version_id === "h-v1"))) {
    return { error: fail("ASSESSMENT_TYPE_MISMATCH", 403) };
  }
  if (!Number.isInteger(session.question_count) || session.question_count !== 64) {
    return { error: fail("QUESTION_VERSION_NOT_SUPPORTED", 409) };
  }
  return { session };
}

const QUESTIONS_SQL = `
SELECT
  q.id AS question_id,
  q.question_number,
  q.question_text,
  q.response_type,
  q.min_value,
  q.max_value,
  q.is_scored,
  d.name AS domain_name,
  f.name AS factor_name
FROM assessment_questions q
JOIN assessment_factors f
  ON f.id = q.factor_id AND f.version_id = q.version_id
JOIN assessment_domains d
  ON d.id = f.domain_id AND d.version_id = q.version_id
WHERE q.version_id = ?1
ORDER BY q.question_number
`;

const OPTIONS_SQL = `
SELECT o.question_id, o.numeric_value, o.option_label
FROM assessment_question_options o
JOIN assessment_questions q ON q.id = o.question_id
WHERE q.version_id = ?1
ORDER BY q.question_number, o.numeric_value
`;

const RESPONSE_SQL = `
SELECT revision, answers_json, current_page, updated_at
FROM assessment_responses
WHERE assessment_id = ?1
LIMIT 1
`;

function parseStoredAnswers(row, questionCount) {
  if (!row) return {
    revision: 0,
    answers: Array(questionCount).fill(null),
    currentPage: 0,
    updatedAt: null
  };

  let answers;
  try {
    answers = JSON.parse(row.answers_json);
  } catch {
    throw new Error("INVALID_STORED_RESPONSES");
  }

  if (!Array.isArray(answers) || answers.length !== questionCount) {
    throw new Error("INVALID_STORED_RESPONSES");
  }

  return {
    revision: row.revision,
    answers,
    currentPage: row.current_page,
    updatedAt: row.updated_at
  };
}

export async function getAssessmentBootstrap(request, env) {
  const auth = await getAssessmentSession(request, env);
  if (auth.error) return auth.error;
  const session = auth.session;

  const batch = await env.DB.batch([
    env.DB.prepare(QUESTIONS_SQL).bind(session.version_id),
    env.DB.prepare(OPTIONS_SQL).bind(session.version_id),
    env.DB.prepare(RESPONSE_SQL).bind(session.assessment_id)
  ]);

  const questionRows = batch[0]?.results || [];
  const optionRows = batch[1]?.results || [];
  const responseRow = batch[2]?.results?.[0] || null;

  if (questionRows.length !== session.question_count) {
    return fail("QUESTION_VERSION_NOT_READY", 503);
  }

  const optionsByQuestion = new Map();
  for (const option of optionRows) {
    const list = optionsByQuestion.get(option.question_id) || [];
    list.push({ value: option.numeric_value, label: option.option_label });
    optionsByQuestion.set(option.question_id, list);
  }

  const questions = questionRows.map(row => ({
    number: row.question_number,
    text: row.question_text,
    responseType: row.response_type,
    minValue: row.min_value,
    maxValue: row.max_value,
    isScored: Boolean(row.is_scored),
    domain: row.domain_name,
    factor: row.factor_name,
    options: optionsByQuestion.get(row.question_id) || []
  }));

  let draft;
  try {
    draft = parseStoredAnswers(responseRow, session.question_count);
  } catch {
    return fail("INVALID_STORED_RESPONSES", 503);
  }

  return Response.json({
    ok: true,
    assessment: {
      assessmentId: session.assessment_id,
      versionId: session.version_id,
      schoolType: session.school_type,
      grade: session.grade,
      questionCount: session.question_count,
      expiresAt: session.expires_at
    },
    questions,
    draft
  }, { headers: noStore });
}

export async function getAssessmentResponses(request, env) {
  const auth = await getAssessmentSession(request, env);
  if (auth.error) return auth.error;
  const session = auth.session;

  const row = await env.DB.prepare(RESPONSE_SQL)
    .bind(session.assessment_id)
    .first();

  let draft;
  try {
    draft = parseStoredAnswers(row, session.question_count);
  } catch {
    return fail("INVALID_STORED_RESPONSES", 503);
  }

  return Response.json({
    ok: true,
    assessmentId: session.assessment_id,
    questionCount: session.question_count,
    ...draft
  }, { headers: noStore });
}

export async function saveAssessmentResponses(request, env) {
  const auth = await getAssessmentSession(request, env);
  if (auth.error) return auth.error;
  const session = auth.session;

  if (!request.headers.get("Content-Type")?.toLowerCase().startsWith("application/json")) {
    return fail("INVALID_CONTENT_TYPE", 415);
  }

  let input;
  try {
    const raw = await request.text();
    if (raw.length > 8192) return fail("INVALID_INPUT", 400);
    input = JSON.parse(raw);
  } catch {
    return fail("INVALID_INPUT", 400);
  }

  if (!input || typeof input !== "object" ||
      input.assessmentId !== session.assessment_id ||
      !Array.isArray(input.answers) ||
      input.answers.length !== session.question_count ||
      !Number.isInteger(input.currentPage) ||
      !Number.isInteger(input.expectedRevision) ||
      input.expectedRevision < 0) {
    return fail("INVALID_INPUT", 400);
  }

  // The first answer is the student's authenticated school grade.
  // Reject a mismatch before saving any response data.
  if (input.answers[0] !== session.grade) {
    return fail("GRADE_MISMATCH", 409);
  }

  const pageCount = Math.ceil(session.question_count / 6);
  if (input.currentPage !== pageCount - 1) {
    return fail("INVALID_INPUT", 400);
  }

  // Read canonical answer ranges from the published question version.
  const { results: constraints } = await env.DB.prepare(`
    SELECT question_number, min_value, max_value
    FROM assessment_questions
    WHERE version_id = ?1
    ORDER BY question_number
  `).bind(session.version_id).all();

  if (!constraints || constraints.length !== session.question_count) {
    return fail("QUESTION_VERSION_NOT_READY", 503);
  }

  for (let index = 0; index < input.answers.length; index += 1) {
    const answer = input.answers[index];
    if (answer === null) return fail("INVALID_ANSWER_VALUE", 400);
    const rule = constraints[index];
    if (!Number.isInteger(answer) || answer < rule.min_value || answer > rule.max_value) {
      return fail("INVALID_ANSWER_VALUE", 400);
    }
  }

  // The three subject-preference questions (Q4-Q6) must not repeat a choice.
  const subjectAnswers = input.answers.slice(3, 6).filter(value => value !== null);
  if (new Set(subjectAnswers).size !== subjectAnswers.length) {
    return fail("DUPLICATE_SUBJECT", 400);
  }

  const answersJson = JSON.stringify(input.answers);
  const answersHash = await sha256Hex(answersJson);
  const updatedAt = new Date().toISOString();

  // First save inserts revision 1. Later saves require the revision observed by
  // the client, preventing a stale tab from silently overwriting newer answers.
  const result = await env.DB.prepare(`
    INSERT INTO assessment_responses (
      assessment_id, revision, answers_json, answers_hash, current_page, updated_at
    )
    SELECT ?1, 1, ?2, ?3, ?4, ?5
    WHERE ?6 = 0 OR EXISTS (SELECT 1 FROM assessment_responses WHERE assessment_id = ?1)
    ON CONFLICT(assessment_id) DO UPDATE SET
      revision = assessment_responses.revision + 1,
      answers_json = excluded.answers_json,
      answers_hash = excluded.answers_hash,
      current_page = excluded.current_page,
      updated_at = excluded.updated_at
    WHERE assessment_responses.revision = ?6
    RETURNING revision
  `).bind(
    session.assessment_id,
    answersJson,
    answersHash,
    input.currentPage,
    updatedAt,
    input.expectedRevision
  ).all();

  const saved = result.results?.[0];
  if (!saved) return fail("RESPONSE_REVISION_CONFLICT", 409);

  return Response.json({
    ok: true,
    revision: saved.revision,
    updatedAt
  }, { headers: noStore });
}
