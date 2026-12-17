import { docPhienHocVien, pool } from "@thuong-ielts/db";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";

export const COOKIE_PHIEN = "hoc_vien_session";
/** `<state>.<đường dẫn muốn vào>` — sống tới khi web đẩy em về. */
export const COOKIE_STATE = "hoc_vien_state";

export const WEB_URL = process.env.WEB_URL ?? "http://localhost:2000";

export const cookieChung = {
  httpOnly: true,
  // `lax`, không `strict`: em quay về từ web là một cú điều hướng khác trang,
  // `strict` thì cookie state không được gửi và đăng nhập luôn hỏng.
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
};

/** Chỉ nhận đường dẫn nội bộ; `//evil.com` và `/\evil.com` đều ra ngoài được. */
export function duongDanAnToan(raw: string | null | undefined): string {
  return raw && /^\/(?![/\\])[\w\-/]*$/.test(raw) ? raw : "/";
}

export interface HocVien {
  id: string;
  ten: string;
  /** Band em tự khai; chưa khai thì mượn mục tiêu của lộ trình, nguyên văn ("8.5+"). */
  mucTieu: string | null;
}

/** `cache`: khung trang và trang con cùng hỏi, chỉ tốn một lần đọc DB. */
export const hocVienHienTai = cache(async (): Promise<HocVien | null> => {
  const id = docPhienHocVien((await cookies()).get(COOKIE_PHIEN)?.value);
  if (!id) return null;
  const { rows } = await pool.query(
    `SELECT s.id, s.name, p.target_band, g.target AS muc_tieu_lo_trinh
       FROM students s
       LEFT JOIN student_profiles p ON p.student_id = s.id
       LEFT JOIN guide_paths g ON g.student_id = s.id AND g.target ~ '^[0-9]'
      WHERE s.id = $1`,
    [id]
  );
  if (!rows[0]) return null;
  return {
    id: rows[0].id,
    ten: rows[0].name ?? "Học viên",
    mucTieu: rows[0].target_band === null ? rows[0].muc_tieu_lo_trinh || null : Number(rows[0].target_band).toFixed(1),
  };
});

/** Mọi trang gọi hàm này; chưa có phiên thì đi lấy ở web rồi quay lại đúng chỗ. */
export async function batBuocHocVien(duongDan: string): Promise<HocVien> {
  const hv = await hocVienHienTai();
  if (!hv) redirect(`/api/dang-nhap?next=${encodeURIComponent(duongDan)}`);
  return hv;
}
