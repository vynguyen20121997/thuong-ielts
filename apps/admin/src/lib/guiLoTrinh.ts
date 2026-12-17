import crypto from "crypto";
import { DANG_O_LOP_SQL, pool } from "@thuong-ielts/db";
import { RULES_VERSION } from "@thuong-ielts/diagnostic";
import type { PoolClient } from "pg";

import { LoiGiao, docHan, giaoBai } from "./giaoBai";
import { changMaySoan } from "./nguoiMoi";
import { TOI_DA_BAI_LUC_GUI, TOI_DA_LOI_NHAN, type Chang } from "./nguoiMoiKieu";

/**
 * Ghi lộ trình học thử. Mọi lỗi người dùng ném `LoiGiao` để route trả đúng mã.
 */

async function giaoDich<T>(viec: (db: PoolClient) => Promise<T>): Promise<T> {
  const db = await pool.connect();
  try {
    await db.query("BEGIN");
    const kq = await viec(db);
    await db.query("COMMIT");
    return kq;
  } catch (err) {
    await db.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    db.release();
  }
}

const chu = (v: unknown, toiDa: number, ten: string): string => {
  const s = typeof v === "string" ? v.trim() : "";
  if (s.length > toiDa) throw new LoiGiao(400, `${ten} dài quá ${toiDa} ký tự.`);
  return s;
};

const docLoiNhan = (v: unknown) => chu(v, TOI_DA_LOI_NHAN, "Lời nhắn");

/**
 * Nhận bản cô sửa, đối chiếu với `goc` (bản máy soạn, hoặc bản đã gửi).
 *
 * Bỏ chặng thì được; thêm, lặp hay đổi thứ tự thì không. `skills` lấy từ gốc:
 * nó là thứ duy nhất ngoài tên mà người học thử thấy ở chặng khoá, và không có
 * ô nào cho cô sửa.
 */
function docChang(raw: unknown, goc: Chang[]): Chang[] {
  if (!Array.isArray(raw) || raw.length === 0) throw new LoiGiao(400, "Lộ trình cần ít nhất một chặng.");
  let truoc = -1;
  return raw.map((c: Record<string, unknown>) => {
    const viTri = goc.findIndex((g) => g.id === c?.id);
    if (viTri < 0) throw new LoiGiao(400, "Có chặng không thuộc lộ trình này.");
    if (viTri <= truoc) throw new LoiGiao(400, "Thứ tự các chặng không đúng.");
    truoc = viTri;

    const title = chu(c.title, 120, "Tên chặng");
    if (!title) throw new LoiGiao(400, "Chặng nào cũng cần có tên.");
    const months = Number(c.months);
    if (!Number.isInteger(months) || months < 1 || months > 24)
      throw new LoiGiao(400, `Số tháng của “${title}” phải từ 1 đến 24.`);
    const steps = (Array.isArray(c.steps) ? c.steps : []).map((s) => chu(s, 500, "Mỗi bước")).filter(Boolean);
    if (steps.length > 12) throw new LoiGiao(400, `“${title}” có quá 12 bước.`);

    return {
      id: goc[viTri].id,
      title,
      skills: goc[viTri].skills,
      months,
      aim: chu(c.aim, 1000, "Mục tiêu chặng"),
      steps,
      checkpoint: chu(c.checkpoint, 1000, "Mốc kiểm tra"),
    };
  });
}

async function giaoVaoChang(
  teacherId: string,
  bai: unknown,
  dich: { pathId: string; phaseId: string; db: PoolClient },
  so = 1,
) {
  const b = (bai ?? {}) as { skill?: unknown; target?: unknown; hanNop?: unknown };
  try {
    await giaoBai(teacherId, { skill: b.skill, target: b.target, hanNop: b.hanNop }, dich);
  } catch (err) {
    // Gửi nhiều bài một lúc: phải nói rõ bài nào hỏng thì cô mới sửa được.
    if (err instanceof LoiGiao) throw new LoiGiao(err.status, `Bài số ${so} (${String(b.target ?? "")}): ${err.message}`);
    throw err;
  }
}

/**
 * Gửi lộ trình lần đầu: lộ trình và mọi bài của chặng đầu, được cả hoặc không
 * gì cả. `student_id` UNIQUE là trọng tài khi hai cô cùng gửi hay bấm hai lần.
 */
export async function guiLoTrinh(teacherId: string, studentId: string, body: Record<string, unknown>) {
  const { rows } = await pool.query(
    `SELECT token_hash, profile, result, started_at FROM diagnostic_attempts
      WHERE student_id = $1 AND requested_at IS NOT NULL AND result IS NOT NULL
      ORDER BY requested_at DESC LIMIT 1`,
    [studentId],
  );
  if (!rows[0]) throw new LoiGiao(404, "Không tìm thấy yêu cầu của em này.");

  const message = docLoiNhan(body.message);
  const phases = docChang(body.phases, changMaySoan(rows[0]));
  const bai = Array.isArray(body.bai) ? body.bai : [];
  if (bai.length === 0) throw new LoiGiao(400, "Chọn ít nhất một bài tập cho chặng đầu.");
  if (bai.length > TOI_DA_BAI_LUC_GUI) throw new LoiGiao(400, `Mỗi lần gửi tối đa ${TOI_DA_BAI_LUC_GUI} bài.`);

  await giaoDich(async (db) => {
    const { rows: moi } = await db.query(
      `INSERT INTO guide_paths (id, student_id, teacher_id, attempt_hash, target, message, phases, rules_version)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
       ON CONFLICT (student_id) DO NOTHING RETURNING id`,
      [crypto.randomUUID(), studentId, teacherId, rows[0].token_hash, rows[0].profile.target ?? "", message,
        JSON.stringify(phases), RULES_VERSION],
    );
    if (!moi[0]) throw new LoiGiao(409, "Em này đã được gửi lộ trình rồi. Tải lại trang để xem.");
    for (const [i, b] of bai.entries())
      await giaoVaoChang(teacherId, b, { pathId: moi[0].id, phaseId: phases[0].id, db }, i + 1);
  });
}

/** Lộ trình của CHÍNH cô này, khoá dòng để sửa chặng và thêm bài không giẫm nhau. */
async function khoaLoTrinh(db: PoolClient, teacherId: string, studentId: string) {
  const { rows } = await db.query(
    `SELECT m.id, m.phases, ${DANG_O_LOP_SQL} AS dang_o_lop
       FROM guide_paths m WHERE m.student_id = $1 AND m.teacher_id = $2 FOR UPDATE`,
    [studentId, teacherId],
  );
  if (!rows[0]) throw new LoiGiao(404, "Không tìm thấy lộ trình này.");
  return rows[0] as { id: string; phases: Chang[]; dang_o_lop: boolean };
}

export async function suaLoTrinh(teacherId: string, studentId: string, body: Record<string, unknown>) {
  await giaoDich(async (db) => {
    const lt = await khoaLoTrinh(db, teacherId, studentId);
    const message = docLoiNhan(body.message);
    const phases = docChang(body.phases, lt.phases);
    if (phases[0].id !== lt.phases[0].id) throw new LoiGiao(400, "Chặng đầu em đang học, không bỏ được.");
    const { rows } = await db.query("SELECT DISTINCT phase_id FROM assignments WHERE path_id = $1", [lt.id]);
    if (rows.some((r) => !phases.some((p) => p.id === r.phase_id)))
      throw new LoiGiao(400, "Chặng đã có bài giao thì không bỏ được.");
    await db.query("UPDATE guide_paths SET message = $2, phases = $3, updated_at = now() WHERE id = $1", [
      lt.id, message, JSON.stringify(phases),
    ]);
  });
}

export async function themBaiLoTrinh(teacherId: string, studentId: string, body: Record<string, unknown>) {
  await giaoDich(async (db) => {
    const lt = await khoaLoTrinh(db, teacherId, studentId);
    const viTri = lt.phases.findIndex((p) => p.id === body.phaseId);
    if (viTri < 0) throw new LoiGiao(400, "Không có chặng này trong lộ trình.");
    // Hạn nộp cũng là giờ đóng link: giao sớm thì em vừa đăng ký đã thấy bài quá hạn.
    if (viTri > 0 && !lt.dang_o_lop)
      throw new LoiGiao(400, "Chặng này chưa mở. Giao bài khi em đã vào lớp.");
    await giaoVaoChang(teacherId, body, { pathId: lt.id, phaseId: lt.phases[viTri].id, db });
  });
}

/** Dời hạn cũng mở lại bài đã quá hạn hay đã đóng. */
export async function doiHanBai(teacherId: string, studentId: string, body: Record<string, unknown>) {
  const hanNop = docHan(typeof body.hanNop === "string" ? body.hanNop : "");
  const { rowCount } = await pool.query(
    `UPDATE assignments a SET closes_at = $4, is_open = true
       FROM guide_paths g
      WHERE a.id = $1 AND g.id = a.path_id AND g.student_id = $2 AND g.teacher_id = $3`,
    [String(body.assignmentId ?? ""), studentId, teacherId, hanNop],
  );
  if (!rowCount) throw new LoiGiao(404, "Không tìm thấy bài này.");
}

export async function danhDauKhongHoc(teacherId: string, studentId: string, khongHoc: boolean) {
  if (!khongHoc) {
    await pool.query("DELETE FROM lead_dismissals WHERE student_id = $1", [studentId]);
    return;
  }
  const { rowCount } = await pool.query(
    `INSERT INTO lead_dismissals (student_id, teacher_id)
     SELECT $1, $2 WHERE EXISTS (SELECT 1 FROM diagnostic_attempts WHERE student_id = $1 AND requested_at IS NOT NULL)
     ON CONFLICT (student_id) DO UPDATE SET teacher_id = EXCLUDED.teacher_id, created_at = now()`,
    [studentId, teacherId],
  );
  if (!rowCount) throw new LoiGiao(404, "Không tìm thấy yêu cầu của em này.");
}
