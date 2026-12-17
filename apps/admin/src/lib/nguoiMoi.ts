import { DANG_O_LOP_SQL, nhomCua, pool } from "@thuong-ielts/db";
import { buildRoadmap, type Report } from "@thuong-ielts/diagnostic";

import {
  docKyThi,
  type BaiLoTrinh,
  type Chang,
  type ChiTietNguoiMoi,
  type Diem,
  type LuotChuaYeuCau,
  type NguoiMoi,
} from "./nguoiMoiKieu";

/**
 * Mỗi em một dòng theo yêu cầu mới nhất, kèm mọi thứ để suy ra nhóm. `m` là
 * tên mà `DANG_O_LOP_SQL` chờ.
 *
 * Dấu "Không học" chỉ còn hiệu lực khi được đánh SAU yêu cầu mới nhất.
 */
const NGUOI_SQL = `
  WITH m AS (
    SELECT DISTINCT ON (student_id) student_id, token_hash, profile, result, writing,
           zalo, requested_at, submitted_at, started_at
      FROM diagnostic_attempts
     WHERE student_id IS NOT NULL AND requested_at IS NOT NULL AND result IS NOT NULL
     ORDER BY student_id, requested_at DESC
  )
  SELECT m.*, s.name, s.email, g.id AS path_id, g.teacher_id AS chu, g.sent_at, g.message, g.phases,
         t.name AS co_gui, ${DANG_O_LOP_SQL} AS dang_o_lop,
         COALESCE(d.created_at >= m.requested_at, false) AS khong_hoc
    FROM m
    JOIN students s ON s.id = m.student_id
    LEFT JOIN guide_paths g ON g.student_id = m.student_id
    LEFT JOIN teachers t ON t.id = g.teacher_id
    LEFT JOIN lead_dismissals d ON d.student_id = m.student_id`;

/** Bài của lộ trình kèm lượt nộp gần nhất của đúng em đó. */
const BAI_SQL = `
  SELECT a.id, a.path_id, a.phase_id, a.skill, a.title, a.closes_at,
         (a.is_open AND (a.closes_at IS NULL OR a.closes_at > now())) AS con_mo,
         COALESCE(l.submitted_at, w.submitted_at) AS nop_luc, l.correct, l.total, l.band
    FROM guide_paths g
    JOIN assignments a ON a.path_id = g.id
    LEFT JOIN LATERAL (
      SELECT submitted_at, correct, total, band FROM attempts
       WHERE assignment_id = a.id AND student_id = g.student_id AND status = 'submitted'
       ORDER BY submitted_at DESC LIMIT 1) l ON true
    LEFT JOIN LATERAL (
      SELECT submitted_at FROM writing_submissions
       WHERE assignment_id = a.id AND student_id = g.student_id
       ORDER BY submitted_at DESC LIMIT 1) w ON true`;

const iso = (v: unknown) => (v ? new Date(v as string).toISOString() : null);
const diemCua = (r: Report): Diem => ({
  Listening: r.scores.Listening,
  Reading: r.scores.Reading,
  Grammar: r.scores.Grammar,
});
/** Nhóm nội dung yếu nhất trước: mức thấp trước, cùng mức thì tỷ lệ đúng thấp trước. */
const yeuNhat = (r: Report) =>
  r.areas
    .filter((a) => a.correct < a.total)
    .sort((a, b) => a.correct / a.total - b.correct / b.total);

export async function danhSachNguoiMoi(
  teacherId: string,
): Promise<{ nguoi: NguoiMoi[]; chuaYeuCau: LuotChuaYeuCau[] }> {
  const [nguoi, bai, chua] = await Promise.all([
    pool.query(`${NGUOI_SQL} ORDER BY m.requested_at`),
    pool.query(`${BAI_SQL} WHERE g.teacher_id = $1`, [teacherId]),
    /*
      Lượt demo mang email của miền ví dụ (faker) nên lọc theo miền. Một người
      làm nhiều lần thì chỉ giữ lượt mới nhất; đã xin ở lượt khác thì thôi hiện.
    */
    pool.query(
      `SELECT DISTINCT ON (lower(a.profile->>'email')) a.token_hash, a.profile, a.result, a.submitted_at
         FROM diagnostic_attempts a
        WHERE a.submitted_at > now() - interval '90 days' AND a.student_id IS NULL AND a.result IS NOT NULL
          AND lower(a.profile->>'email') !~ '@example[.](com|net|org|invalid)$'
          AND NOT EXISTS (SELECT 1 FROM diagnostic_attempts b
                           WHERE b.requested_at IS NOT NULL
                             AND lower(b.profile->>'email') = lower(a.profile->>'email'))
        ORDER BY lower(a.profile->>'email'), a.submitted_at DESC`,
    ),
  ]);

  const baiTheo = new Map<string, typeof bai.rows>();
  for (const b of bai.rows) baiTheo.set(b.path_id, [...(baiTheo.get(b.path_id) ?? []), b]);

  return {
    nguoi: nguoi.rows.map((r) => {
      const daGui = r.path_id !== null;
      const cuaToi = !daGui || r.chu === teacherId;
      const cua = baiTheo.get(r.path_id) ?? [];
      const nop = cua.map((b) => iso(b.nop_luc)).filter((x): x is string => x !== null).sort();
      return {
        studentId: r.student_id,
        ten: r.name || r.profile.name || "(chưa có tên)",
        nhom: nhomCua({ daGui, dangOLop: r.dang_o_lop, khongHoc: r.khong_hoc }),
        requestedAt: iso(r.requested_at)!,
        sentAt: iso(r.sent_at),
        cuaToi,
        coGui: cuaToi ? null : (r.co_gui ?? "cô khác"),
        email: cuaToi ? (r.email ?? r.profile.email) : null,
        zalo: cuaToi ? r.zalo : null,
        target: cuaToi ? r.profile.target : null,
        kyThi: cuaToi ? docKyThi(r.profile) : null,
        diem: cuaToi ? diemCua(r.result) : null,
        yeu: cuaToi ? yeuNhat(r.result).slice(0, 2).map((a) => a.name) : [],
        daNop: nop.length,
        tongBai: cua.length,
        nopLanCuoi: nop.at(-1) ?? null,
        testLai: cuaToi && daGui && new Date(r.requested_at) > new Date(r.sent_at),
      };
    }),
    chuaYeuCau: chua.rows
      .map((r) => ({
        id: r.token_hash as string,
        ten: r.profile.name as string,
        email: r.profile.email as string,
        phone: r.profile.contactOptIn === true && r.profile.phone ? (r.profile.phone as string) : null,
        target: (r.profile.target ?? "") as string,
        diem: diemCua(r.result),
        submittedAt: iso(r.submitted_at)!,
      }))
      .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt)),
  };
}

/**
 * Toàn bộ thứ cô cần để soạn hoặc sửa. `null` khi không có yêu cầu nào, hoặc
 * lộ trình là của cô khác — hai trường hợp cố ý trả lời giống nhau.
 */
export async function docNguoiMoi(teacherId: string, studentId: string): Promise<ChiTietNguoiMoi | null> {
  const { rows } = await pool.query(`${NGUOI_SQL} WHERE m.student_id = $1`, [studentId]);
  const r = rows[0];
  if (!r || (r.path_id !== null && r.chu !== teacherId)) return null;

  const [bai, lop] = await Promise.all([
    r.path_id
      ? pool.query(`${BAI_SQL} WHERE g.id = $1 ORDER BY a.created_at`, [r.path_id])
      : Promise.resolve({ rows: [] }),
    pool.query(
      `SELECT c.id, c.name FROM class_members cm JOIN classes c ON c.id = cm.class_id
        WHERE cm.student_id = $1 AND cm.left_on IS NULL AND c.teacher_id = $2
        ORDER BY c.is_active DESC, cm.joined_on DESC LIMIT 1`,
      [studentId, teacherId],
    ),
  ]);

  const daGui = r.path_id !== null;
  return {
    studentId,
    ten: r.name || r.profile.name || "(chưa có tên)",
    email: r.email ?? r.profile.email ?? null,
    zalo: r.zalo,
    nhom: nhomCua({ daGui, dangOLop: r.dang_o_lop, khongHoc: r.khong_hoc }),
    dangOLop: r.dang_o_lop,
    lop: lop.rows[0] ? { id: lop.rows[0].id, ten: lop.rows[0].name } : null,
    requestedAt: iso(r.requested_at)!,
    submittedAt: iso(r.submitted_at)!,
    target: r.profile.target ?? "",
    kyThi: docKyThi(r.profile),
    phutMoiNgay: Number(r.profile.dailyMinutes) || 0,
    diem: diemCua(r.result),
    writing: r.writing?.kind === "graded" ? r.writing.result.overall : null,
    yeu: yeuNhat(r.result).slice(0, 6).map((a) => ({ ten: a.name, dung: a.correct, tong: a.total })),
    testLai: daGui && new Date(r.requested_at) > new Date(r.sent_at),
    sentAt: iso(r.sent_at),
    message: r.message ?? "",
    chang: daGui ? (r.phases as Chang[]) : changMaySoan(r),
    bai: bai.rows.map(
      (b): BaiLoTrinh => ({
        id: b.id,
        phaseId: b.phase_id,
        skill: b.skill,
        title: b.title,
        hanNop: iso(b.closes_at),
        conMo: b.con_mo,
        nopLuc: iso(b.nop_luc),
        dung: b.correct ?? null,
        tong: b.total ?? null,
        band: b.band === null || b.band === undefined ? null : Number(b.band),
      }),
    ),
  };
}

/** Các chặng máy soạn cho một lượt test, rút về đúng phần sẽ gửi cho em. */
export function changMaySoan(luot: { result: Report; profile: unknown; started_at: string | Date }): Chang[] {
  return buildRoadmap(
    luot.result,
    luot.profile as Parameters<typeof buildRoadmap>[1],
    new Date(luot.started_at),
  ).phases.map((p) => ({
    id: p.id,
    title: p.title,
    skills: p.skills,
    months: p.months,
    aim: p.aim,
    steps: p.steps,
    checkpoint: p.checkpoint,
  }));
}
