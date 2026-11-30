import { NextRequest, NextResponse } from "next/server";

import { doiMa, luuKetNoi } from "../../../../lib/googleLich";
import { teacherHienTai } from "../../../../lib/phien";

/** Google gửi cô về đây sau màn đồng ý. Xong thì vào trang chính admin. */
export async function GET(req: NextRequest) {
  // Không dựng từ `req.url`: server.js nghe ở 0.0.0.0 nên `req.url` mang host
  // ấy, và trình duyệt bị đưa về http://0.0.0.0:2100. Lấy host trình duyệt gửi.
  const goc = process.env.ADMIN_URL ?? `http://${req.headers.get("host") ?? "localhost:2100"}`;
  const ve = (ketQua: string) => {
    const res = NextResponse.redirect(new URL(`/?google=${ketQua}`, goc));
    res.cookies.delete({ name: "g_state", path: "/api/google" });
    return res;
  };

  const { searchParams } = req.nextUrl;
  const state = searchParams.get("state");
  const code = searchParams.get("code");
  if (searchParams.get("error")) return ve("huy");
  if (!state || !code || state !== req.cookies.get("g_state")?.value) return ve("loi");

  try {
    await luuKetNoi(await teacherHienTai(), await doiMa(code));
    return ve("ok");
  } catch (err) {
    console.info("[google] kết nối lịch thất bại:", err instanceof Error ? err.message : err);
    return ve("loi");
  }
}
