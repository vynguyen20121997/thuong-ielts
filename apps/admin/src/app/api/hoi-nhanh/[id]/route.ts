import { NextResponse } from "next/server";
import { bangHoiNhanh, dayCauMoi, khoaCauDangMo } from "@thuong-ielts/db";

import { teacherHienTai } from "../../../../lib/phien";

/**
 * Bảng điều khiển câu hỏi nhanh của cô.
 *
 * GET  — mọi câu của buổi, kèm đáp án và bài nộp đã chấm. Trang hỏi lại mỗi
 *        2 giây: một cô, một tab, nên hỏi dồn không đáng kể và khỏi phải mở
 *        thêm phòng Socket cùng luật cách ly của nó.
 * POST — { action: "tiep", slots, dapAn } đẩy câu mới (khoá câu cũ);
 *        { action: "khoa" } khoá câu đang mở.
 *
 * Mọi hàm ở `packages/db` đều lọc theo `teacher_id`: cầm id bài của cô khác
 * thì GET ra 404, POST không làm gì.
 */
export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const bang = await bangHoiNhanh(id, await teacherHienTai());
  if (!bang) return NextResponse.json({ error: "Không tìm thấy buổi hỏi này." }, { status: 404 });
  return NextResponse.json({ cau: bang }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const teacherId = await teacherHienTai();
  let body: { action?: unknown; slots?: unknown; dapAn?: unknown };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Dữ liệu gửi lên không hợp lệ." }, { status: 400 });
  }

  if (body.action === "khoa") {
    await khoaCauDangMo(id, teacherId);
    return NextResponse.json({ ok: true });
  }
  if (body.action === "tiep") {
    const cau = await dayCauMoi(id, teacherId, Number(body.slots) || 1, body.dapAn);
    if (!cau) {
      return NextResponse.json({ error: "Buổi hỏi đã đóng hoặc không phải của cô." }, { status: 409 });
    }
    return NextResponse.json({ cau });
  }
  return NextResponse.json({ error: "Thao tác không hợp lệ." }, { status: 400 });
}
