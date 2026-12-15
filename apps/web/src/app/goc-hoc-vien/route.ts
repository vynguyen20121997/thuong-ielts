import { laState, taoVe } from "@thuong-ielts/db";
import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";

import { currentStudent } from "../../features/account/server/guard";

export const dynamic = "force-dynamic";

/**
 * Cửa sang app học viên (`apps/student`). Cách trao vé: `packages/db/veHocVien`.
 *
 * Không có `state` = em bấm từ menu trang chính: đẩy sang app kia để nó mở lượt
 * đăng nhập. Có `state` = app kia hỏi "em này là ai": ký vé rồi đẩy về.
 *
 * Đích luôn là STUDENT_URL của server, không nhận từ đường dẫn — nhận là mở cửa
 * cho người khác xin vé của học sinh về trang của họ.
 */
export async function GET(req: NextRequest) {
  const goc =
    process.env.STUDENT_URL ??
    (process.env.NODE_ENV === "production" ? null : "http://localhost:2200");
  if (!goc) return new Response("Góc học viên chưa được cấu hình (STUDENT_URL).", { status: 503 });

  const state = req.nextUrl.searchParams.get("state");
  if (!laState(state)) redirect(`${goc}/api/dang-nhap`);

  const student = await currentStudent();
  if (!student) {
    redirect(`/dang-nhap?next=${encodeURIComponent(`/goc-hoc-vien?state=${state}`)}`);
  }
  redirect(`${goc}/api/vao?ve=${encodeURIComponent(taoVe(student.id, state))}`);
}
