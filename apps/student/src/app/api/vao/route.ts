import { PHIEN_HOC_VIEN_GIAY, docVe, taoPhienHocVien } from "@thuong-ielts/db";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";

import { COOKIE_PHIEN, COOKIE_STATE, cookieChung, duongDanAnToan } from "../../../lib/phien";

/** Đổi vé lấy phiên. Vé hỏng thì dừng ở trang báo, không tự thử lại — tránh vòng lặp. */
export async function GET(req: NextRequest) {
  const kho = await cookies();
  const [state, next] = (kho.get(COOKIE_STATE)?.value ?? "").split(".");
  const id = docVe(req.nextUrl.searchParams.get("ve") ?? undefined, state);
  kho.delete(COOKIE_STATE);
  if (!id) redirect("/dang-nhap?loi=1");

  kho.set(COOKIE_PHIEN, taoPhienHocVien(id), { ...cookieChung, maxAge: PHIEN_HOC_VIEN_GIAY });
  redirect(duongDanAnToan(next));
}
