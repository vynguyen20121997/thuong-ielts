import { laMaDeTest, pool, taoBaiGiao } from "@thuong-ielts/db";
import type { PoolClient } from "pg";

/**
 * Tạo một bài giao — MỘT bản cài đặt cho cả trang Giao bài lẫn AI agent (MCP).
 * Hai lối vào mà hai luật là có ngày agent giao được thứ trang admin chặn.
 *
 * `title` lấy từ DB chứ không lấy từ body: tên đề là sự thật của bảng đề, còn
 * thứ gửi lên thì sửa được. Bước tra này cũng chính là bước kiểm đề có thật.
 */

export class LoiGiao extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

/** Chỉ nhận đúng ba giá trị; thứ lạ thì về mặc định an toàn nhất là "ngay". */
function mucHien(v: unknown): "ngay" | "khi_co_mo" | "khong" {
  return v === "khi_co_mo" || v === "khong" ? v : "ngay";
}

/** Hạn nộp: đọc được, ở tương lai, trong vòng 90 ngày. */
export function docHan(raw: string): Date {
  const hanNop = new Date(raw);
  if (Number.isNaN(hanNop.getTime())) throw new LoiGiao(400, "Hạn nộp không đọc được.");
  if (hanNop.getTime() <= Date.now()) throw new LoiGiao(400, "Hạn nộp phải ở sau bây giờ.");
  if (hanNop.getTime() > Date.now() + 90 * 24 * 3600 * 1000)
    throw new LoiGiao(400, "Hạn nộp xa quá 90 ngày.");
  return hanNop;
}

/**
 * Lớp và hạn nộp — kiểm ở ĐÂY để trang admin lẫn agent MCP cùng một luật.
 *
 * Lớp phải của chính cô: id lớp do client gửi, không kiểm là cô A giao được
 * bài vào lớp cô B và học sinh cô B thấy bài lạ trong Góc học viên.
 */
async function lopVaHan(
  teacherId: string,
  body: Record<string, unknown>
): Promise<{ classId: string | null; hanNop: Date | null }> {
  let classId: string | null = null;
  if (typeof body.classId === "string" && body.classId) {
    const { rows } = await pool.query(
      "SELECT id FROM classes WHERE id = $1 AND teacher_id = $2 AND is_active",
      [body.classId, teacherId]
    );
    if (!rows.length) throw new LoiGiao(404, "Không tìm thấy lớp này trong các lớp của cô.");
    classId = rows[0].id;
  }

  const hanNop = typeof body.hanNop === "string" && body.hanNop ? docHan(body.hanNop) : null;
  return { classId, hanNop };
}

/**
 * `rieng` là bài của một lộ trình học thử: chỉ một em, không khách, không lớp,
 * bắt buộc có hạn, và sống chết cùng transaction của nơi gọi. Nơi gọi PHẢI
 * kiểm lộ trình thuộc đúng cô trước.
 */
export async function giaoBai(
  teacherId: string,
  body: Record<string, unknown>,
  rieng?: { pathId: string; phaseId: string; db: PoolClient }
): Promise<{ id: string; token: string; title: string }> {
  const db = rieng?.db ?? pool;
  if (rieng && body.skill === "hoi-nhanh")
    throw new LoiGiao(400, "Câu hỏi nhanh chỉ dùng trong buổi học, không giao vào lộ trình được.");
  if (rieng && !body.hanNop) throw new LoiGiao(400, "Bài tập cần hạn nộp.");

  // Câu hỏi nhanh không có đề: cô hỏi miệng, câu hỏi đẩy dần trong buổi.
  if (body.skill === "hoi-nhanh") {
    const tieuDe = "Câu hỏi nhanh";
    const bai = await taoBaiGiao({
      teacherId,
      skill: "hoi-nhanh",
      scope: "test",
      target: "hoi-nhanh",
      title: tieuDe,
      label: typeof body.label === "string" ? body.label.slice(0, 120) : null,
      allowGuest: body.allowGuest !== false,
      // Mỗi CÂU một lần; còn link thì vào lại được suốt buổi.
      oneAttempt: false,
      audience: "class",
      showScore: "ngay",
      showAnswers: mucHien(body.showAnswers),
      dongSauGio: typeof body.dongSauGio === "number" ? body.dongSauGio : 12,
    });
    return { id: bai.id, token: bai.shareToken, title: tieuDe };
  }

  const skill =
    body.skill === "listening" ? "listening" : body.skill === "writing" ? "writing" : "reading";
  const target = String(body.target ?? "");
  if (!/^[a-z0-9-]+$/.test(target)) throw new LoiGiao(400, "Mã đề không hợp lệ.");

  /*
    PHẠM VI suy ra từ chính mã đề, không nhận từ body.

    Reading có hai dạng: mã đề cả bài (`cam10-test1`, ghép ba passage) và slug
    của một passage lẻ (`vol-5-test-2-passage-3`, hay đề nội bộ `rieng-…`).
    Trước đây luôn đặt `scope: "test"`, nên bài giao cho một passage lẻ tạo ra
    xong là hỏng — phía học sinh đòi `isTestId` cho phạm vi "test" và từ chối mở.
  */
  const scope: "test" | "paper" =
    skill === "listening" || (skill === "reading" && laMaDeTest(target)) ? "test" : "paper";

  const title =
    skill === "writing"
      ? // Writing giao qua link chỉ có đề nội bộ, và chỉ của chính cô.
        (
          await db.query(
            `SELECT title FROM writing_prompts WHERE id = $1 AND owner_id = $2 AND published LIMIT 1`,
            [target, teacherId]
          )
        ).rows[0]?.title
      : skill === "listening"
      ? (
          await db.query(
            `SELECT title FROM listening_tests WHERE slug = $1 AND status = 'published' LIMIT 1`,
            [target]
          )
        ).rows[0]?.title
      : (
          await db.query(
            scope === "test"
              ? `SELECT min(title) AS title FROM reading_tests
                  WHERE slug LIKE $1 || '-%' AND status = 'published'`
              : // Đề nội bộ chỉ giao được bởi chính cô soạn ra nó, và chỉ khi
                // đã `published` — đề AI soạn nằm `draft` tới khi cô duyệt.
                `SELECT title FROM reading_tests
                  WHERE slug = $1 AND status = 'published'
                    AND (owner_id IS NULL OR owner_id = $2) LIMIT 1`,
            scope === "test" ? [target] : [target, teacherId]
          )
        ).rows[0]?.title;

  if (!title) throw new LoiGiao(404, "Không tìm thấy đề này (hoặc đề chưa được duyệt).");

  const tenDe = String(title).replace(/ · Passage \d+.*$/, "");
  const { classId, hanNop } = await lopVaHan(teacherId, rieng ? { hanNop: body.hanNop } : body);
  const bai = await taoBaiGiao({
    classId,
    hanNop,
    ...(rieng ?? {}),
    teacherId,
    skill,
    scope,
    target,
    // Tên passage đầu bị cắt đuôi để thành tên cả đề.
    title: tenDe,
    label: typeof body.label === "string" ? body.label.slice(0, 120) : null,
    allowGuest: !rieng && body.allowGuest !== false,
    audience: rieng || body.audience === "one" ? "one" : "class",
    showScore: mucHien(body.showScore),
    showAnswers: mucHien(body.showAnswers),
    dongSauGio: typeof body.dongSauGio === "number" ? body.dongSauGio : 12,
  });

  return { id: bai.id, token: bai.shareToken, title: tenDe };
}
