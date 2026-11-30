import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";

import { daCauHinh, urlXinQuyen } from "../../../../lib/googleLich";

/**
 * Cô bấm "Kết nối Google Calendar" → sang màn đồng ý của Google.
 *
 * `state` ngẫu nhiên nằm trong cookie httpOnly và được so lại ở callback: không
 * có nó thì ai cũng gửi được cho cô một link callback mang `code` của TÀI KHOẢN
 * GOOGLE KHÁC, và trang Giao bài của cô sẽ đọc lịch người đó.
 */
export async function GET(req: NextRequest) {
  const goc = process.env.ADMIN_URL ?? `http://${req.headers.get("host") ?? "localhost:2100"}`;
  if (!daCauHinh()) return NextResponse.redirect(new URL("/?google=chua-cau-hinh", goc));

  const state = crypto.randomBytes(16).toString("base64url");
  const res = NextResponse.redirect(urlXinQuyen(state));
  res.cookies.set("g_state", state, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/api/google",
    maxAge: 600,
  });
  return res;
}
