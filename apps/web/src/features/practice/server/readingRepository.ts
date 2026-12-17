import { duocVaoBaiRieng, pool } from "@thuong-ielts/db";
import { unstable_cache } from "next/cache";

import { passageLabelFromTitle, passageNumberFromTitle, testLabelFromTitle } from "../domain/paper";
import { practiceDisplayName } from "../domain/displayNames";
import { keyPracticeLevel } from "../domain/keyPracticeDifficulty";
import { normalizeReadingQuestion } from "../domain/readingQuestionType";
import type {
  AnswerKeyEntry,
  ExamOutline,
  Question,
  ReadingPaper,
  ReadingPassage,
  ReadingTest,
  ReadingTestSummary,
} from "../domain/types";

/**
 * Infrastructure layer — the ONLY module in the feature that knows Postgres
 * exists. Everything above it receives plain domain objects, so swapping the
 * store (or adding a cache) touches this file and nothing else.
 *
 * Postgres is the single source of truth for exam content. There is deliberately
 * no in-repo fallback copy: serving stale content from a bundled file during an
 * outage would look like success while quietly contradicting whatever the
 * teacher last edited. A failed read is raised, not papered over — the practice
 * routes render an error boundary and the log says why.
 *
 * One rule enforced here: public reads never mention `answer_key`. That column
 * is only selected by `getAnswerKeyBySlug`, called exclusively by the submit
 * route.
 */

const SUMMARY_COLUMNS = `
  id, slug, title, collection, topic, level, duration_seconds, question_count,
  attempt_count, is_free, cover_image_url, published_at,
  COALESCE((SELECT array_agg(DISTINCT q ->> 'type') FROM jsonb_array_elements(questions) q), '{}') AS question_types
`;

interface SummaryRow {
  id: string;
  slug: string;
  title: string;
  collection: string | null;
  topic: string | null;
  level: string;
  duration_seconds: number;
  question_count: number;
  attempt_count: number;
  is_free: boolean;
  cover_image_url: string | null;
  published_at: string | null;
  question_types: ReadingTestSummary["questionTypes"] | null;
}

function toSummary(row: SummaryRow): ReadingTestSummary {
  return {
    id: row.id,
    slug: row.slug,
    title: practiceDisplayName(row.title),
    collection: practiceDisplayName(row.collection ?? ""),
    topic: row.topic ?? "",
    level: keyPracticeLevel("reading", row.slug, (row.level as ReadingTestSummary["level"]) ?? "medium"),
    durationSeconds: row.duration_seconds ?? 1200,
    questionCount: row.question_count ?? 0,
    attemptCount: row.attempt_count ?? 0,
    isFree: row.is_free ?? true,
    coverImageUrl: row.cover_image_url ?? undefined,
    publishedAt: row.published_at ?? "",
    questionTypes: row.question_types ?? [],
  };
}

/*
 * Luật lọc của trang học sinh: CHỈ kho chung.
 *
 *   owner_id IS NULL       -> kho chung (Cam 10–18)
 *   owner_id = <giáo viên> -> đề riêng của người đó
 *
 * Hôm nay chưa có dòng nào owner_id khác NULL, nên điều kiện này không đổi kết
 * quả gì. Nó có mặt từ bây giờ chính vì thế: ngày ai đó thêm đề riêng đầu tiên,
 * đề ấy không tự động nằm sẵn trên trang công khai. Thêm lọc sau nghĩa là phải
 * đi soát lại từng truy vấn và nhớ không sót — viết trước thì không có ngày đó.
 *
 * Cố ý KHÔNG áp cho `getAnswerKeyBySlug`/`getAnswerKeyByTestId`: khi cô giao
 * một đề riêng cho lớp, học sinh có quyền làm và có quyền được chấm. Chặn hiển
 * thị trong danh mục là đúng; chặn chấm bài là hỏng.
 */
const CHI_KHO_CHUNG = `owner_id IS NULL`;

const listReadingTestsCached = unstable_cache(async (): Promise<ReadingTestSummary[]> => {
  const { rows } = await pool.query<SummaryRow>(
    `SELECT ${SUMMARY_COLUMNS}
       FROM reading_tests
      WHERE status = 'published' AND ${CHI_KHO_CHUNG}
      ORDER BY sort_order ASC, published_at DESC NULLS LAST`,
  );
  return rows.map(toSummary);
}, ["practice-reading-catalog-v5"], { revalidate: 3600, tags: ["practice-reading-catalog"] });

export async function listReadingTests(): Promise<ReadingTestSummary[]> {
  return listReadingTestsCached();
}

/**
 * `moRieng` = người gọi đã xác minh có bài giao trỏ đúng vào slug này (xem
 * `deRiengMoDuoc`). Chỉ khi đó đề nội bộ của cô mới hiện ra; mọi đường khác
 * vẫn chỉ thấy kho chung.
 */
async function loadReadingTestBySlug(slug: string, moRieng = false): Promise<ReadingTest | null> {
  const { rows } = await pool.query<SummaryRow & { passage: unknown; questions: Question[] }>(
    `SELECT ${SUMMARY_COLUMNS}, passage, questions
       FROM reading_tests
      WHERE slug = $1 AND status = 'published' AND (${CHI_KHO_CHUNG} OR $2::boolean)
      LIMIT 1`,
    [slug, moRieng],
  );
  if (rows.length === 0) return null;

  const row = rows[0];
  return {
    ...toSummary(row),
    passage: row.passage as ReadingTest["passage"],
    questions: (row.questions ?? []).map(normalizeReadingQuestion),
  };
}

export const getReadingTestBySlug = unstable_cache(loadReadingTestBySlug, ["reading-paper-v1"], { revalidate: 60, tags: ["practice-reading-catalog"] });

/**
 * Server-only. Returns the questions together with their answers so the submit
 * route can grade without trusting anything the browser sent beyond the raw
 * student input.
 */
export async function getAnswerKeyBySlug(
  slug: string,
): Promise<{ title: string; questions: Question[]; answerKey: AnswerKeyEntry[] } | null> {
  const { rows } = await pool.query<{
    title: string;
    questions: Question[];
    answer_key: AnswerKeyEntry[];
  }>(
    // `title` đi kèm để route nộp bài ghi được tên đề vào lượt làm mà không
    // phải truy vấn thêm một lần nữa cho đúng một chuỗi.
    `SELECT title, questions, answer_key FROM reading_tests WHERE slug = $1 LIMIT 1`,
    [slug],
  );
  if (rows.length === 0) return null;
  return {
    title: rows[0].title,
    questions: rows[0].questions ?? [],
    answerKey: rows[0].answer_key ?? [],
  };
}

/**
 * Bumps the "lượt làm" counter. Deliberately best-effort and the one place that
 * still swallows: a failed counter update must never turn a successfully graded
 * attempt into an error response.
 */
export async function recordAttempt(slug: string): Promise<void> {
  try {
    await pool.query(`UPDATE reading_tests SET attempt_count = attempt_count + 1 WHERE slug = $1`, [
      slug,
    ]);
  } catch (err) {
    console.error(`recordAttempt(${slug}) failed (ignored):`, err);
  }
}

/* ------------------------------------------------------------------ *
 * Thi cả test (3 passage, một đồng hồ)
 *
 * Không có cột `test` trong DB — quan hệ nằm trong slug (`cam10-test1-…`).
 * `testId` phải khớp đúng mẫu trước khi ghép vào LIKE: chặn cả injection lẫn
 * ký tự `%`/`_` của chính LIKE.
 *
 * Thứ tự passage lấy từ số câu hỏi đầu tiên chứ không phải theo slug —
 * "european-transport" đứng trước "stepwells" trong bảng chữ cái nhưng lại là
 * passage 2.
 * ------------------------------------------------------------------ */

const TEST_ID = /^(?:cam\d+|guide|train[12])-test\d+$/;

export function isTestId(value: string): boolean {
  return TEST_ID.test(value);
}

const SECTION_ORDER = `ORDER BY COALESCE((questions -> 0 ->> 'number')::int, 999), slug`;

interface SectionRow extends SummaryRow {
  passage: ReadingPassage;
  questions: Question[];
}

async function loadReadingPaper(testId: string): Promise<ReadingPaper | null> {
  if (!isTestId(testId)) return null;

  const { rows } = await pool.query<SectionRow>(
    `SELECT ${SUMMARY_COLUMNS}, passage, questions
       FROM reading_tests
      WHERE slug LIKE $1 AND status = 'published' AND ${CHI_KHO_CHUNG}
      ${SECTION_ORDER}`,
    [`${testId}-%`],
  );
  if (rows.length === 0) return null;

  const first = rows[0];
  return {
    id: testId,
    mode: "test",
    title: testLabelFromTitle(first.title),
    collection: first.collection ?? "",
    level: (first.level as ReadingPaper["level"]) ?? "medium",
    // Cộng đúng thời lượng từng passage: Cam 11 Test 1 là 50 phút, không phải 60.
    durationSeconds: rows.reduce((sum, row) => sum + (row.duration_seconds ?? 0), 0),
    sections: rows.map((row) => ({
      slug: row.slug,
      label: passageLabelFromTitle(row.title),
      passage: row.passage,
      questions: (row.questions ?? []).map(normalizeReadingQuestion),
    })),
  };
}

/**
 * Bìa đề cho màn chờ trước khi thi. Chỉ đụng các cột tóm tắt — không kéo
 * passage/questions về, vì lúc này học sinh chưa bấm bắt đầu.
 */
export const getReadingPaper = unstable_cache(loadReadingPaper, ["reading-full-paper-v1"], { revalidate: 60, tags: ["practice-reading-catalog"] });

async function loadExamOutline(
  mode: "passage" | "test",
  id: string,
  moRieng = false,
): Promise<ExamOutline | null> {
  const isTest = mode === "test";
  if (isTest && !isTestId(id)) return null;

  const { rows } = await pool.query<SummaryRow>(
    `SELECT ${SUMMARY_COLUMNS}
       FROM reading_tests
      WHERE ${isTest ? "slug LIKE $1" : "slug = $1"} AND status = 'published'
        AND (${CHI_KHO_CHUNG} OR ($2::boolean AND NOT ${isTest}))
      ORDER BY sort_order, slug`,
    [isTest ? `${id}-%` : id, moRieng],
  );
  if (rows.length === 0) return null;

  const parts = rows
    .map((row) => ({
      label: passageLabelFromTitle(row.title),
      questionCount: row.question_count ?? 0,
      durationSeconds: row.duration_seconds ?? 0,
      order: passageNumberFromTitle(row.title),
    }))
    .sort((a, b) => a.order - b.order);

  const first = rows[0];
  return {
    id,
    mode,
    title: isTest ? testLabelFromTitle(first.title) : first.title,
    collection: first.collection ?? "",
    level: (first.level as ExamOutline["level"]) ?? "medium",
    durationSeconds: parts.reduce((sum, part) => sum + part.durationSeconds, 0),
    questionCount: parts.reduce((sum, part) => sum + part.questionCount, 0),
    parts: parts.map(({ label, questionCount, durationSeconds }) => ({
      label,
      questionCount,
      durationSeconds,
    })),
  };
}

export const getExamOutline = unstable_cache(loadExamOutline, ["reading-outline-v1"], { revalidate: 60, tags: ["practice-reading-catalog"] });

/** Server-only, giống `getAnswerKeyBySlug` nhưng gộp cả ba passage. */
export async function getAnswerKeyByTestId(
  testId: string,
): Promise<{ title: string; questions: Question[]; answerKey: AnswerKeyEntry[] } | null> {
  if (!isTestId(testId)) return null;

  const { rows } = await pool.query<{
    title: string;
    questions: Question[];
    answer_key: AnswerKeyEntry[];
  }>(
    `SELECT title, questions, answer_key
       FROM reading_tests
      WHERE slug LIKE $1
      ${SECTION_ORDER}`,
    [`${testId}-%`],
  );
  if (rows.length === 0) return null;

  return {
    // Tên của cả bài ("Cam 12 · Reading Test 3"), không phải tên passage đầu.
    title: testLabelFromTitle(rows[0].title),
    questions: rows.flatMap((row) => row.questions ?? []),
    answerKey: rows.flatMap((row) => row.answer_key ?? []),
  };
}

/** Thi cả test thì cả ba passage đều được tính một lượt làm. */
export async function recordTestAttempt(testId: string): Promise<void> {
  if (!isTestId(testId)) return;
  try {
    await pool.query(
      `UPDATE reading_tests SET attempt_count = attempt_count + 1 WHERE slug LIKE $1`,
      [`${testId}-%`],
    );
  } catch (err) {
    console.error(`recordTestAttempt(${testId}) failed (ignored):`, err);
  }
}


/**
 * Đề nội bộ (`owner_id` khác null) chỉ mở khi học sinh cầm đúng link bài giao
 * TRỎ VÀO slug ấy. Cầm link của đề khác, hay đoán ra slug, đều không mở được.
 * Bài của một lộ trình riêng thì còn phải là đúng em đó.
 */
export async function deRiengMoDuoc(
  slug: string,
  token: string | null | undefined,
  studentId: string | null,
): Promise<boolean> {
  if (!token || token.length > 64) return false;
  const { rows } = await pool.query(
    `SELECT a.id, a.path_id FROM assignments a
       JOIN reading_tests r ON r.slug = a.target AND r.owner_id = a.teacher_id
      WHERE a.share_token = $1 AND a.skill = 'reading' AND a.target = $2
      LIMIT 1`,
    [token, slug],
  );
  return rows.length > 0 && duocVaoBaiRieng({ id: rows[0].id, pathId: rows[0].path_id }, studentId);
}
