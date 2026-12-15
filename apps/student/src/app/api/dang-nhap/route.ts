import crypto from "crypto";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";

import { COOKIE_STATE, WEB_URL, cookieChung, duongDanAnToan } from "../../../lib/phien";

/** Mở lượt đăng nhập: giữ `state` trong cookie rồi sang web hỏi em là ai. */
export async function GET(req: NextRequest) {
  const state = crypto.randomBytes(24).toString("base64url");
  const next = duongDanAnToan(req.nextUrl.searchParams.get("next"));
  // 30 phút: đủ để em đăng nhập Google hay khai hồ sơ ở web rồi quay lại.
  (await cookies()).set(COOKIE_STATE, `${state}.${next}`, { ...cookieChung, maxAge: 30 * 60 });
  redirect(`${WEB_URL}/goc-hoc-vien?state=${state}`);
}
