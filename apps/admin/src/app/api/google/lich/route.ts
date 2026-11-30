import { NextResponse } from "next/server";

import { HetHan, buoiSapToi, daCauHinh, ketNoiCua, ngatKetNoi } from "../../../../lib/googleLich";
import { teacherHienTai } from "../../../../lib/phien";

/**
 * GET    — các buổi trong lịch của cô (hôm qua → 7 ngày tới), chỉ tên + giờ.
 * DELETE — ngắt kết nối Google.
 *
 * Trình duyệt cô giữ bản sao một lúc (localStorage) để mở trang Giao bài không
 * phải chờ Google mỗi lần; server không cache gì.
 */
export const dynamic = "force-dynamic";
const RIENG = { "Cache-Control": "private, no-store" };

export async function GET() {
  if (!daCauHinh()) return NextResponse.json({ trangThai: "chua-cau-hinh" }, { headers: RIENG });
  const teacherId = await teacherHienTai();
  try {
    const buoi = await buoiSapToi(teacherId);
    if (buoi === null) return NextResponse.json({ trangThai: "chua-noi" }, { headers: RIENG });
    const email = (await ketNoiCua(teacherId))?.email ?? null;
    return NextResponse.json({ trangThai: "ok", email, buoi }, { headers: RIENG });
  } catch (err) {
    if (err instanceof HetHan) return NextResponse.json({ trangThai: "het-han" }, { headers: RIENG });
    return NextResponse.json({ trangThai: "loi" }, { status: 502, headers: RIENG });
  }
}

export async function DELETE() {
  await ngatKetNoi(await teacherHienTai());
  return NextResponse.json({ ok: true });
}
