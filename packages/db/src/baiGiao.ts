import crypto from "crypto";
import type { PoolClient } from "pg";

import { pool } from "./index";

/**
 * Bài cô giao qua link.
 *
 * Trước cái này cô không giao được bài: phải nhắn cả lớp "vào Cam 12 Test 3
 * nhé" rồi mở bảng lớp lên xem ai vào. Có link thì cô gửi một đường dẫn, học
 * sinh bấm là vào thẳng đúng đề.
 *
 * Để ở `packages/db` vì cả hai tiến trình đều đọc: `admin` tạo và quản lý,
 * `web` tra token khi học sinh bấm vào link.
 */

/**
 * Khi nào học sinh được xem.
 *
 *   'ngay'      — hiện ngay khi nộp
 *   'khi_co_mo' — chờ cô bấm mở, để cô chữa chung cả lớp trước
 *   'khong'     — không cho xem trong buổi này
 */
export type MucHien = "ngay" | "khi_co_mo" | "khong";

export interface BaiGiao {
  id: string;
  teacherId: string;
  skill: "reading" | "listening" | "writing" | "hoi-nhanh";
  scope: "paper" | "test";
  target: string;
  title: string;
  label: string | null;
  shareToken: string;
  allowGuest: boolean;
  oneAttempt: boolean;
  /** 'class' = giao cả lớp, 'one' = gửi riêng một bạn. */
  audience: "class" | "one";
  /** Học sinh được thấy ĐIỂM khi nào. */
  showScore: MucHien;
  /** Học sinh được thấy ĐÁP ÁN ĐÚNG khi nào. */
  showAnswers: MucHien;
  /** Lúc cô bấm mở kết quả cho cả lớp. */
  resultsOpenedAt: Date | null;
  isOpen: boolean;
  /** Giờ link đóng — với bài giao cho lớp, đây cũng chính là HẠN NỘP. */
  closesAt: Date | null;
  /** Lớp học được giao (`classes.id`). NULL = link thường, ai cầm link cũng vào. */
  classId: string | null;
  /** Bài riêng của một lộ trình học thử (`guide_paths.id`) và chặng của nó. */
  pathId: string | null;
  phaseId: string | null;
  createdAt: Date;
}

function toBaiGiao(row: Record<string, unknown>): BaiGiao {
  return {
    id: row.id as string,
    teacherId: row.teacher_id as string,
    skill: row.skill as BaiGiao["skill"],
    scope: row.scope as BaiGiao["scope"],
    target: row.target as string,
    title: row.title as string,
    label: (row.label as string) ?? null,
    shareToken: row.share_token as string,
    allowGuest: row.allow_guest as boolean,
    oneAttempt: row.one_attempt as boolean,
    audience: ((row.audience as string) ?? "class") as "class" | "one",
    showScore: ((row.show_score as string) ?? "ngay") as MucHien,
    showAnswers: ((row.show_answers as string) ?? "ngay") as MucHien,
    resultsOpenedAt: (row.results_opened_at as Date) ?? null,
    isOpen: row.is_open as boolean,
    closesAt: (row.closes_at as Date) ?? null,
    classId: (row.class_id as string) ?? null,
    pathId: (row.path_id as string) ?? null,
    phaseId: (row.phase_id as string) ?? null,
    createdAt: row.created_at as Date,
  };
}

/**
 * Token của link chia sẻ.
 *
 * 32 ký tự base64url từ 24 byte ngẫu nhiên thật. Đây là CHÌA KHOÁ — ai có link
 * là vào được — nên không dùng `Math.random()` và không dùng id tăng dần. Ngắn
 * hơn thì đủ để dò; dài hơn thì cô phải đọc một chuỗi vô tận cho lớp chép.
 */
function taoToken(): string {
  return crypto.randomBytes(24).toString("base64url");
}

export async function taoBaiGiao(input: {
  teacherId: string;
  skill: BaiGiao["skill"];
  scope: BaiGiao["scope"];
  target: string;
  title: string;
  label?: string | null;
  allowGuest?: boolean;
  oneAttempt?: boolean;
  audience?: "class" | "one";
  showScore?: MucHien;
  showAnswers?: MucHien;
  /** Số giờ nữa thì link tự đóng. Không truyền thì mặc định 12 tiếng. */
  dongSauGio?: number;
  /** Hạn nộp cụ thể. Có thì thắng `dongSauGio`. */
  hanNop?: Date | null;
  /** Lớp học được giao. Nơi gọi PHẢI kiểm lớp thuộc đúng cô trước. */
  classId?: string | null;
  /** Bài riêng của một lộ trình: có `pathId` thì phải có `phaseId`, không có lớp. */
  pathId?: string | null;
  phaseId?: string | null;
  /** Kết nối của transaction đang mở, khi bài phải sống chết cùng thứ khác. */
  db?: Pick<PoolClient, "query">;
}): Promise<BaiGiao> {
  const id = crypto.randomUUID();
  const gio = Math.max(1, Math.min(24 * 30, Math.round(input.dongSauGio ?? 12)));

  const { rows } = await (input.db ?? pool).query(
    `INSERT INTO assignments
       (id, teacher_id, skill, scope, target, title, label, share_token,
        allow_guest, one_attempt, audience, show_score, show_answers, closes_at, class_id,
        path_id, phase_id)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,
             COALESCE($15::timestamptz, now() + make_interval(hours => $14::int)), $16, $17, $18)
     RETURNING *`,
    [
      id,
      input.teacherId,
      input.skill,
      input.scope,
      input.target,
      input.title,
      input.label ?? null,
      taoToken(),
      input.allowGuest ?? true,
      input.oneAttempt ?? true,
      input.audience ?? "class",
      input.showScore ?? "ngay",
      input.showAnswers ?? "ngay",
      gio,
      input.hanNop ?? null,
      input.classId ?? null,
      input.pathId ?? null,
      input.phaseId ?? null,
    ]
  );
  return toBaiGiao(rows[0]);
}

/**
 * Tra bài giao theo token, và trả về CẢ khi đã đóng.
 *
 * Cố ý không lọc `is_open` ở đây: học sinh vào link đã đóng cần thấy dòng "buổi
 * này đã kết thúc" chứ không phải trang 404 để rồi tưởng mình gõ sai địa chỉ.
 * Nơi gọi tự quyết định.
 */
export async function timBaiGiaoTheoToken(token: string): Promise<BaiGiao | null> {
  if (!token || token.length > 64) return null;

  /*
    Thử lại tối đa ba lần.

    DNS của RDS chập chờn — đã đo được nhiều lần. Câu tra này nằm ở CỬA ĐẦU
    TIÊN học sinh chạm vào: mở link cô gửi, và gõ tên để vào. Một cú trượt ở
    đây thì em ấy thấy "Không vào được, thử lại nhé", và nếu cả lớp ba mươi em
    bấm cùng lúc thì vài em trượt cùng lúc — cô sẽ kết luận là link hỏng.

    Đây là câu ĐỌC, không đổi gì, nên thử lại hoàn toàn an toàn.
  */
  let loiCuoi: unknown = null;
  for (let lan = 1; lan <= 3; lan++) {
    try {
      const { rows } = await pool.query(
        `SELECT * FROM assignments WHERE share_token = $1 LIMIT 1`,
        [token]
      );
      return rows.length ? toBaiGiao(rows[0]) : null;
    } catch (err) {
      loiCuoi = err;
      if (lan < 3) await new Promise((r) => setTimeout(r, 300 * lan));
    }
  }

  console.error("timBaiGiaoTheoToken thất bại sau 3 lần thử:", loiCuoi);
  throw loiCuoi;
}

/** Link còn nhận người vào không. */
export function conMo(bai: BaiGiao, luc = new Date()): boolean {
  if (!bai.isOpen) return false;
  return !bai.closesAt || bai.closesAt.getTime() > luc.getTime();
}

export async function danhSachBaiGiao(teacherId: string): Promise<
  Array<BaiGiao & { daVao: number; daNop: number }>
> {
  const { rows } = await pool.query(
    /*
      Writing không đi qua `attempts` (không có câu nào để chấm đúng/sai): bài
      nộp nằm ở `writing_submissions`, và "vào" = "nộp" vì không có lượt mở dở.
    */
    `SELECT a.*,
            count(t.id) FILTER (WHERE t.id IS NOT NULL)
              + (SELECT count(*) FROM writing_submissions w WHERE w.assignment_id = a.id) AS da_vao,
            count(t.id) FILTER (WHERE t.status = 'submitted')
              + (SELECT count(*) FROM writing_submissions w WHERE w.assignment_id = a.id) AS da_nop
       FROM assignments a
       LEFT JOIN attempts t ON t.assignment_id = a.id
      -- Bài riêng của lộ trình xem ở trang "Người mới", để đây là ngập danh sách.
      WHERE a.teacher_id = $1 AND a.path_id IS NULL
      GROUP BY a.id
      ORDER BY a.created_at DESC
      LIMIT 100`,
    [teacherId]
  );
  return rows.map((r) => ({
    ...toBaiGiao(r),
    daVao: Number(r.da_vao),
    daNop: Number(r.da_nop),
  }));
}

export async function dongBaiGiao(id: string, teacherId: string): Promise<void> {
  // Lọc luôn theo `teacher_id`: không đóng được bài của thầy cô khác, kể cả
  // khi đoán đúng id.
  const { rowCount } = await pool.query(
    `UPDATE assignments SET is_open = false WHERE id = $1 AND teacher_id = $2`,
    [id, teacherId],
  );
  if (!rowCount) return;
  // Cô đóng là hết giờ cho mọi em đang làm dở: rút `expires_at` về lúc này.
  // Trang làm bài thấy bài đóng qua nhịp tiến độ và tự nộp; em nào đã tắt máy
  // thì `close-expired-attempts` chốt bằng tiến độ nhịp cuối, như lúc hết giờ.
  await pool.query(
    `UPDATE attempts SET expires_at = LEAST(expires_at, now())
      WHERE assignment_id = $1 AND status = 'in_progress'`,
    [id],
  );
}

/**
 * Lượt em này đã làm trong bài giao đó, nếu có.
 *
 * Dùng cho luật "một link làm một lần": vào lại thì thấy kết quả lần trước chứ
 * không mở lại đề. Học sinh có tài khoản thì nhận ra theo `student_id`; khách
 * vãng lai thì theo `guest_key` trong cookie — em ấy không có tài khoản để đối
 * chiếu, nên đây là tất cả những gì có.
 */
export async function luotDaLam(
  assignmentId: string,
  ai: { studentId?: string | null; guestKey?: string | null }
): Promise<{ id: string; status: string; correct: number; total: number; band: number | null } | null> {
  const { studentId, guestKey } = ai;
  if (!studentId && !guestKey) return null;

  const { rows } = await pool.query(
    `SELECT id, status, correct, total, band
       FROM attempts
      WHERE assignment_id = $1
        AND (($2::text IS NOT NULL AND student_id = $2) OR ($3::text IS NOT NULL AND guest_key = $3))
      ORDER BY started_at DESC
      LIMIT 1`,
    [assignmentId, studentId ?? null, guestKey ?? null]
  );
  if (!rows.length) return null;
  const r = rows[0];
  return {
    id: r.id,
    status: r.status,
    correct: r.correct,
    total: r.total,
    band: r.band === null ? null : Number(r.band),
  };
}

/**
 * Học sinh có được xem điểm / đáp án lúc này không.
 *
 * Không có bài giao (em tự luyện) thì luôn được xem — luật này chỉ tồn tại để
 * cô điều khiển buổi học của mình, không phải để giấu người tự học.
 */
export function duocXem(
  bai: Pick<BaiGiao, "showScore" | "showAnswers" | "resultsOpenedAt"> | null
): { diem: boolean; dapAn: boolean } {
  if (!bai) return { diem: true, dapAn: true };
  const daMo = bai.resultsOpenedAt !== null;
  const xet = (muc: MucHien) => muc === "ngay" || (muc === "khi_co_mo" && daMo);
  return { diem: xet(bai.showScore), dapAn: xet(bai.showAnswers) };
}

/** Cô bấm mở kết quả cho cả lớp. Mở rồi thì không đóng lại. */
export async function moKetQua(assignmentId: string, teacherId: string): Promise<void> {
  await pool.query(
    `UPDATE assignments SET results_opened_at = now()
      WHERE id = $1 AND teacher_id = $2 AND results_opened_at IS NULL`,
    [assignmentId, teacherId]
  );
}

/** Cài đặt hiển thị của lượt làm bài này, để route nộp bài biết cắt gì. */
export async function cachHienCuaLuot(
  attemptId: string
): Promise<{ diem: boolean; dapAn: boolean }> {
  const { rows } = await pool.query(
    `SELECT g.show_score, g.show_answers, g.results_opened_at
       FROM attempts a JOIN assignments g ON g.id = a.assignment_id
      WHERE a.id = $1`,
    [attemptId]
  );
  if (!rows.length) return { diem: true, dapAn: true };
  return duocXem({
    showScore: rows[0].show_score,
    showAnswers: rows[0].show_answers,
    resultsOpenedAt: rows[0].results_opened_at,
  });
}

/** Một dòng trong danh sách "bài được giao cho em". */
export interface BaiCuaEm {
  id: string;
  shareToken: string;
  skill: BaiGiao["skill"];
  title: string;
  label: string | null;
  /** Tên lớp, hoặc "Lộ trình riêng". */
  className: string;
  /** Chặng của lộ trình, khi là bài lộ trình. */
  phaseId: string | null;
  hanNop: Date | null;
  /** Còn nhận bài: link mở và chưa quá hạn. */
  conMo: boolean;
  /** Em đã nộp bài này chưa (trắc nghiệm ở `attempts`, Writing ở `writing_submissions`). */
  daNop: boolean;
}

/**
 * Ai được giao bài nào — MỘT luật cho cả Góc học viên lẫn trang lớp của cô.
 *
 * Chỉ em CÒN học (`left_on IS NULL`) và chỉ bài giao từ ngày em vào lớp: vào
 * giữa khoá không phải gánh "chưa nộp" cho bài giao trước khi em tới. Câu hỏi
 * nhanh bỏ ra ngoài — đó là hoạt động trong giờ, không phải bài tập.
 */
const BAI_CUA_LOP_SQL = `
       FROM class_members m
       JOIN classes c ON c.id = m.class_id
       JOIN assignments a ON a.class_id = m.class_id
      WHERE m.left_on IS NULL
        AND a.skill <> 'hoi-nhanh'
        AND a.created_at >= m.joined_on`;

const CON_MO_SQL = `(a.is_open AND (a.closes_at IS NULL OR a.closes_at > now()))`;

/** Trắc nghiệm nộp vào `attempts`, Writing nộp vào `writing_submissions`. */
const DA_NOP_SQL = `(EXISTS (SELECT 1 FROM attempts t
                      WHERE t.assignment_id = a.id AND t.student_id = m.student_id
                        AND t.status = 'submitted')
             OR EXISTS (SELECT 1 FROM writing_submissions w
                         WHERE w.assignment_id = a.id AND w.student_id = m.student_id))`;

/**
 * Em đang ở một lớp nào đó. Không xét `is_active`: lớp lưu trữ là học xong
 * khoá, không phải nghỉ học, nên không được khoá lộ trình của em lại.
 */
export const DANG_O_LOP_SQL = `EXISTS (SELECT 1 FROM class_members cm
                      WHERE cm.student_id = m.student_id AND cm.left_on IS NULL)`;

/**
 * Nhánh thứ hai của luật trên: bài riêng của một lộ trình học thử. `m` ở đây
 * là `guide_paths` để dùng lại được `DA_NOP_SQL`.
 *
 * Chặng đầu luôn mở; chặng sau mở khi em đã vào lớp. Bài ĐÃ NỘP thì còn mãi,
 * kể cả khi chặng khoá lại.
 */
const BAI_LO_TRINH_SQL = `
       FROM guide_paths m
       JOIN assignments a ON a.path_id = m.id
      WHERE (a.phase_id = m.phases->0->>'id' OR ${DANG_O_LOP_SQL} OR ${DA_NOP_SQL})`;

/**
 * Em này có được vào bài này không. Bài thường thì ai cũng qua — các luật về
 * khách, lớp đã kiểm ở chỗ khác. Bài lộ trình thì chỉ đúng một em.
 */
export async function duocVaoBaiRieng(
  bai: Pick<BaiGiao, "id" | "pathId">,
  studentId: string | null,
): Promise<boolean> {
  if (!bai.pathId) return true;
  if (!studentId) return false;
  const { rows } = await pool.query(
    `SELECT 1 ${BAI_LO_TRINH_SQL} AND a.id = $1 AND m.student_id = $2`,
    [bai.id, studentId],
  );
  return rows.length > 0;
}

/** Mọi bài cô giao cho em: của các lớp đang học, và của lộ trình riêng. */
export async function baiDuocGiaoCho(studentId: string): Promise<BaiCuaEm[]> {
  const { rows } = await pool.query(
    `SELECT a.id, a.share_token, a.skill, a.title, a.label, c.name AS class_name, a.phase_id,
            a.closes_at, a.created_at, ${CON_MO_SQL} AS con_mo, ${DA_NOP_SQL} AS da_nop
       ${BAI_CUA_LOP_SQL}
        AND m.student_id = $1 AND c.is_active
     UNION ALL
     SELECT a.id, a.share_token, a.skill, a.title, a.label, 'Lộ trình riêng', a.phase_id,
            a.closes_at, a.created_at, ${CON_MO_SQL}, ${DA_NOP_SQL}
       ${BAI_LO_TRINH_SQL}
        AND m.student_id = $1
      ORDER BY closes_at NULLS LAST, created_at DESC`,
    [studentId]
  );
  return rows.map((r) => ({
    id: r.id,
    shareToken: r.share_token,
    skill: r.skill,
    title: r.title,
    label: r.label ?? null,
    className: r.class_name,
    phaseId: r.phase_id ?? null,
    hanNop: r.closes_at ?? null,
    conMo: r.con_mo,
    daNop: r.da_nop,
  }));
}

/** Một bài giao của lớp, kèm từng em đã nộp hay chưa. */
export interface BaiCuaLop {
  id: string;
  skill: BaiGiao["skill"];
  ten: string;
  hanNop: string | null;
  conMo: boolean;
  hocVien: { studentId: string; ten: string; daNop: boolean }[];
  /**
   * Số bài nộp bằng cách gõ tên, không đăng nhập. Không gắn được với em nào
   * nên em ấy vẫn nằm ở "chưa nộp" — cô cần thấy con số này để khỏi nhắc oan.
   */
  soKhachNop: number;
}

/** Ai đã nộp, ai chưa, từng bài giao vào lớp. Lớp của cô khác thì trả về rỗng. */
export async function nopBaiCuaLop(teacherId: string, classId: string): Promise<BaiCuaLop[]> {
  const { rows } = await pool.query(
    `SELECT a.id, a.skill, COALESCE(a.label, a.title) AS ten, a.closes_at,
            ${CON_MO_SQL} AS con_mo,
            json_agg(json_build_object(
              'studentId', m.student_id,
              'ten', COALESCE((SELECT s.name FROM students s WHERE s.id = m.student_id), '(chưa có tên)'),
              'daNop', ${DA_NOP_SQL})) AS hoc_vien,
            ((SELECT count(*) FROM attempts t
               WHERE t.assignment_id = a.id AND t.student_id IS NULL AND t.status = 'submitted')
             + (SELECT count(*) FROM writing_submissions w
                 WHERE w.assignment_id = a.id AND w.student_id IS NULL))::int AS so_khach
       ${BAI_CUA_LOP_SQL}
        AND c.id = $2 AND c.teacher_id = $1
      GROUP BY a.id
      ORDER BY a.created_at DESC`,
    [teacherId, classId]
  );
  return rows.map((r) => ({
    id: r.id,
    skill: r.skill,
    ten: r.ten,
    hanNop: r.closes_at ? new Date(r.closes_at).toISOString() : null,
    conMo: r.con_mo,
    hocVien: (r.hoc_vien as BaiCuaLop["hocVien"]).sort((x, y) => x.ten.localeCompare(y.ten, "vi")),
    soKhachNop: r.so_khach,
  }));
}
