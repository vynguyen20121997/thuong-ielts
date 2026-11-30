import type { NextResponse } from "next/server";

import { SESSION_COOKIE, createSessionToken } from "./auth";

/** Gắn vé đăng nhập admin vào phản hồi — một bản cho cả mật khẩu lẫn Google. */
export function datPhien(res: NextResponse, teacherId: string): NextResponse {
  res.cookies.set(SESSION_COOKIE, createSessionToken(teacherId), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 12,
  });
  return res;
}
