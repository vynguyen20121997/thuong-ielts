import crypto from "crypto";

import { pool } from "./index";

/**
 * Câu hỏi nhanh — cô hỏi miệng, cả lớp điền đáp án vào ô.
 *
 * Một bài giao `skill = 'hoi-nhanh'` là cả buổi; mỗi câu là một dòng
 * `quick_questions`. Ở `packages/db` vì admin đẩy câu / khoá câu / đọc bảng,
 * còn web cho học sinh đọc câu đang mở và nộp.
 *
 * Ba luật:
 *
 * 1. **Đáp án đúng không bao giờ rời server về phía học sinh.** `cauDangMo`
 *    (thứ web gửi cho trình duyệt) không SELECT cột `answer_key`. Muốn lộ thì
 *    phải cố tình viết truy vấn khác.
 * 2. **Mỗi lúc chỉ một câu mở.** Đẩy câu mới là khoá câu cũ — trang học sinh
 *    thấy câu cũ bị khoá thì tự nộp những gì đang gõ.
 * 3. **Khoá rồi vẫn nhận bài TỰ NỘP thêm `AN_HAN_GIAY`.** Trang học sinh hỏi
 *    server mỗi 2 giây; em ấy gõ xong chữ cuối đúng lúc cô bấm khoá thì request
 *    tự nộp tới sau cú khoá một nhịp. Bài tự bấm nộp thì không có ân hạn.
 */

export const SO_O_TOI_DA = 10;
const AN_HAN_GIAY = 20;

export interface CauHoiNhanh {
  id: string;
  seq: number;
  slots: number;
  locked: boolean;
}

/** Chuẩn hoá để so: bỏ hoa thường, khoảng trắng thừa, dấu chấm phẩy cuối câu. */
function chuan(s: string): string {
  return s.trim().toLowerCase().replace(/\s+/g, " ").replace(/[.,!?;:]+$/, "");
}

/** `key` dạng "smog / pollution" — nhiều đáp án đúng ngăn bằng "/". */
export function khopDapAn(key: string, given: string): boolean {
  const g = chuan(given);
  if (!g) return false;
  return key.split("/").map(chuan).filter(Boolean).includes(g);
}

/** Đáp án cô gõ → mảng đúng bằng số ô, ô trống thành null (không chấm ô đó). */
export function chuanDapAn(input: unknown, slots: number): (string | null)[] | null {
  if (!Array.isArray(input)) return null;
  const out = Array.from({ length: slots }, (_, i) => {
    const v = input[i];
    return typeof v === "string" && v.trim() ? v.trim().slice(0, 200) : null;
  });
  return out.some((v) => v !== null) ? out : null;
}

async function laChuBai(assignmentId: string, teacherId: string): Promise<boolean> {
  const { rowCount } = await pool.query(
    `SELECT 1 FROM assignments WHERE id = $1 AND teacher_id = $2 AND skill = 'hoi-nhanh'`,
    [assignmentId, teacherId],
  );
  return !!rowCount;
}

/**
 * Cô bấm "Câu tiếp": khoá câu đang mở rồi mở câu mới, trong MỘT transaction
 * để không bao giờ có hai câu cùng mở. Trả về null nếu không phải bài của cô
 * hoặc bài đã đóng.
 */
export async function dayCauMoi(
  assignmentId: string,
  teacherId: string,
  slots: number,
  dapAn: unknown,
): Promise<CauHoiNhanh | null> {
  const soO = Math.max(1, Math.min(SO_O_TOI_DA, Math.round(slots) || 1));
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const { rows: bai } = await client.query(
      `SELECT id FROM assignments
        WHERE id = $1 AND teacher_id = $2 AND skill = 'hoi-nhanh' AND is_open
          AND (closes_at IS NULL OR closes_at > now())
        FOR UPDATE`,
      [assignmentId, teacherId],
    );
    if (bai.length === 0) {
      await client.query("ROLLBACK");
      return null;
    }
    await client.query(
      `UPDATE quick_questions SET locked_at = now()
        WHERE assignment_id = $1 AND locked_at IS NULL`,
      [assignmentId],
    );
    const id = crypto.randomUUID();
    const { rows } = await client.query(
      `INSERT INTO quick_questions (id, assignment_id, seq, slots, answer_key)
       VALUES ($1, $2,
               COALESCE((SELECT max(seq) FROM quick_questions WHERE assignment_id = $2), 0) + 1,
               $3, $4)
       RETURNING seq`,
      [id, assignmentId, soO, JSON.stringify(chuanDapAn(dapAn, soO))],
    );
    await client.query("COMMIT");
    return { id, seq: rows[0].seq, slots: soO, locked: false };
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

/** Cô khoá câu đang mở (không mở câu mới). Lọc theo chủ bài. */
export async function khoaCauDangMo(assignmentId: string, teacherId: string): Promise<void> {
  if (!(await laChuBai(assignmentId, teacherId))) return;
  await pool.query(
    `UPDATE quick_questions SET locked_at = now()
      WHERE assignment_id = $1 AND locked_at IS NULL`,
    [assignmentId],
  );
}

/**
 * Câu mới nhất của buổi, cho trình duyệt HỌC SINH. Không có `answer_key` —
 * xem luật 1 ở đầu file.
 */
export async function cauMoiNhat(assignmentId: string): Promise<CauHoiNhanh | null> {
  const { rows } = await pool.query(
    `SELECT id, seq, slots, (locked_at IS NOT NULL) AS locked
       FROM quick_questions WHERE assignment_id = $1
      ORDER BY seq DESC LIMIT 1`,
    [assignmentId],
  );
  return rows[0] ?? null;
}

export async function traLoiCua(
  questionId: string,
  who: string,
): Promise<{ answers: string[]; auto: boolean } | null> {
  const { rows } = await pool.query(
    `SELECT answers, auto_submitted FROM quick_answers WHERE question_id = $1 AND who = $2`,
    [questionId, who],
  );
  return rows[0] ? { answers: rows[0].answers, auto: rows[0].auto_submitted } : null;
}

/**
 * Học sinh nộp. Một lần mỗi câu (`ON CONFLICT DO NOTHING`): nộp trùng thì giữ
 * bài đầu. Câu đã khoá chỉ nhận bài tự nộp trong `AN_HAN_GIAY`.
 * Trả về false nếu không nhận.
 */
export async function nopTraLoi(input: {
  assignmentId: string;
  questionId: string;
  who: string;
  name: string;
  answers: unknown;
  auto: boolean;
}): Promise<boolean> {
  const { rows: cau } = await pool.query(
    `SELECT slots,
            (locked_at IS NULL
              OR ($3::boolean AND locked_at > now() - make_interval(secs => $4::int))) AS nhan
       FROM quick_questions WHERE id = $1 AND assignment_id = $2`,
    [input.questionId, input.assignmentId, input.auto, AN_HAN_GIAY],
  );
  if (!cau[0]?.nhan) return false;

  const slots: number = cau[0].slots;
  const raw = Array.isArray(input.answers) ? input.answers : [];
  const answers = Array.from({ length: slots }, (_, i) =>
    typeof raw[i] === "string" ? (raw[i] as string).slice(0, 200) : "",
  );

  await pool.query(
    `INSERT INTO quick_answers (question_id, who, name, answers, auto_submitted)
     VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (question_id, who) DO NOTHING`,
    [input.questionId, input.who, input.name.slice(0, 80), JSON.stringify(answers), input.auto],
  );
  return true;
}

export interface BangCau {
  id: string;
  seq: number;
  slots: number;
  locked: boolean;
  dapAn: (string | null)[] | null;
  traLoi: Array<{
    name: string;
    answers: string[];
    /** null = ô đó cô không đặt đáp án, không chấm. */
    dung: (boolean | null)[];
    auto: boolean;
  }>;
}

/** Bảng của CÔ: mọi câu kèm đáp án và bài nộp đã chấm. Lọc theo chủ bài. */
export async function bangHoiNhanh(
  assignmentId: string,
  teacherId: string,
): Promise<BangCau[] | null> {
  if (!(await laChuBai(assignmentId, teacherId))) return null;
  const { rows: caus } = await pool.query(
    `SELECT id, seq, slots, answer_key, (locked_at IS NOT NULL) AS locked
       FROM quick_questions WHERE assignment_id = $1 ORDER BY seq DESC`,
    [assignmentId],
  );
  const { rows: tls } = await pool.query(
    `SELECT a.question_id, a.name, a.answers, a.auto_submitted
       FROM quick_answers a JOIN quick_questions q ON q.id = a.question_id
      WHERE q.assignment_id = $1 ORDER BY a.submitted_at`,
    [assignmentId],
  );
  return caus.map((c) => {
    const dapAn: (string | null)[] | null = c.answer_key ?? null;
    return {
      id: c.id,
      seq: c.seq,
      slots: c.slots,
      locked: c.locked,
      dapAn,
      traLoi: tls
        .filter((t) => t.question_id === c.id)
        .map((t) => ({
          name: t.name,
          answers: t.answers,
          auto: t.auto_submitted,
          dung: (t.answers as string[]).map((g, i) => (dapAn?.[i] ? khopDapAn(dapAn[i]!, g) : null)),
        })),
    };
  });
}

/**
 * Đúng/sai từng ô cho chính em ấy, sau khi nộp. Chỉ gọi khi bài giao cho phép
 * hiện đáp án — và chỉ trả cờ đúng/sai, KHÔNG trả đáp án đúng.
 */
export async function chamChoHocSinh(questionId: string, answers: string[]): Promise<(boolean | null)[]> {
  const { rows } = await pool.query(`SELECT answer_key FROM quick_questions WHERE id = $1`, [questionId]);
  const key: (string | null)[] | null = rows[0]?.answer_key ?? null;
  return answers.map((g, i) => (key?.[i] ? khopDapAn(key[i]!, g) : null));
}
