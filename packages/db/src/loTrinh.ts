import { pool } from "./index";
import { DANG_O_LOP_SQL } from "./baiGiao";
import type { Chang, LoTrinhCuaEm } from "./loTrinhKieu";

/** Lộ trình cô đã gửi cho em này, chặng khoá đã bị cắt nội dung ngay ở server. */
export async function loTrinhCuaEm(studentId: string): Promise<LoTrinhCuaEm | null> {
  const { rows } = await pool.query(
    `SELECT m.id, m.target, m.message, m.sent_at, m.phases, ${DANG_O_LOP_SQL} AS dang_o_lop
       FROM guide_paths m WHERE m.student_id = $1`,
    [studentId],
  );
  const r = rows[0];
  if (!r) return null;
  return {
    id: r.id,
    target: r.target,
    message: r.message,
    sentAt: new Date(r.sent_at).toISOString(),
    chang: (r.phases as Chang[]).map((c, i) =>
      i === 0 || r.dang_o_lop
        ? { ...c, mo: true as const }
        : { mo: false as const, id: c.id, title: c.title, skills: c.skills, months: c.months },
    ),
  };
}

/** Yêu cầu lộ trình mới nhất của em, nếu có. */
export async function yeuCauCuaEm(studentId: string): Promise<{ requestedAt: string } | null> {
  const { rows } = await pool.query(
    `SELECT requested_at FROM diagnostic_attempts
      WHERE student_id = $1 AND requested_at IS NOT NULL
      ORDER BY requested_at DESC LIMIT 1`,
    [studentId],
  );
  return rows[0] ? { requestedAt: new Date(rows[0].requested_at).toISOString() } : null;
}
