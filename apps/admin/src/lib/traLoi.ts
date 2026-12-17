import { NextResponse } from "next/server";

import { LoiGiao } from "./giaoBai";

/** Chạy một việc ghi rồi trả `{ ok: true }`, hoặc đúng mã lỗi cho người dùng đọc. */
export async function traLoi(viec: () => Promise<void>) {
  try {
    await viec();
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof LoiGiao) return NextResponse.json({ error: err.message }, { status: err.status });
    throw err;
  }
}

export async function docBody(request: Request): Promise<Record<string, unknown>> {
  try {
    const b = await request.json();
    if (b && typeof b === "object") return b as Record<string, unknown>;
  } catch {
    /* rơi xuống dưới */
  }
  throw new LoiGiao(400, "Dữ liệu gửi lên không hợp lệ.");
}
