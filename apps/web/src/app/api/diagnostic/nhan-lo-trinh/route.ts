import { createHash } from "node:crypto";
import { pool } from "@thuong-ielts/db";
import { NextResponse } from "next/server";

import { normalizePhone } from "../../../../features/account/domain/types";
import { currentStudent } from "../../../../features/account/server/guard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const loi = (error: string, status: number) => NextResponse.json({ error }, { status });

/**
 * "Nhận lộ trình từ cô Thương": gắn lượt test với tài khoản, kèm số Zalo.
 *
 * Cần CẢ HAI: mã lượt (ai cầm đường dẫn kết quả cũng có) và phiên đăng nhập.
 * Một lượt thuộc về một tài khoản — điều kiện nằm ngay trong câu UPDATE nên hai
 * người bấm cùng lúc thì chỉ người đầu nhận được.
 */
export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (origin) {
    let host = "";
    try {
      host = new URL(origin).host;
    } catch {
      /* origin hỏng thì host rỗng, rơi vào nhánh từ chối */
    }
    if (host !== (request.headers.get("host") ?? new URL(request.url).host)) {
      return loi("Yêu cầu không hợp lệ.", 403);
    }
  }

  const token = request.headers.get("authorization")?.replace(/^Bearer /, "") ?? "";
  if (!/^[a-f0-9]{64}$/.test(token)) return loi("Không tìm thấy lượt làm bài.", 401);
  const student = await currentStudent();
  if (!student) return loi("Bạn cần đăng nhập để nhận lộ trình.", 401);

  let raw: unknown;
  try {
    raw = ((await request.json()) as { zalo?: unknown }).zalo;
  } catch {
    return loi("Dữ liệu không hợp lệ.", 400);
  }
  const zalo = typeof raw === "string" ? normalizePhone(raw) : null;

  const hash = createHash("sha256").update(token).digest("hex");
  const { rows } = await pool.query(
    "SELECT submitted_at, student_id FROM diagnostic_attempts WHERE token_hash = $1",
    [hash],
  );
  if (!rows[0]) return loi("Không tìm thấy lượt làm bài.", 404);
  if (!rows[0].submitted_at) return loi("Bạn cần nộp bài trước.", 400);
  if (!zalo) return loi("Số Zalo không hợp lệ. Nhập số di động, ví dụ 0912 345 678.", 400);

  // Gửi lại chỉ đổi số Zalo, giữ giờ gửi đầu: bấm lại không được nhảy hàng.
  const { rowCount } = await pool.query(
    `UPDATE diagnostic_attempts
        SET student_id = $2, zalo = $3, requested_at = COALESCE(requested_at, now())
      WHERE token_hash = $1 AND submitted_at IS NOT NULL
        AND (student_id IS NULL OR student_id = $2)`,
    [hash, student.id, zalo],
  );
  if (!rowCount) return loi("Bài này đã gắn với một tài khoản khác.", 409);
  return NextResponse.json({ ok: true });
}
