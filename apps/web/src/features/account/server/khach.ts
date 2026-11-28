import crypto from "crypto";
import { cookies } from "next/headers";
import { conMo, timBaiGiaoTheoToken } from "@thuong-ielts/db";

/**
 * Khách vãng lai — học sinh vào bằng link cô gửi, chỉ gõ tên.
 *
 * CỐ Ý KHÔNG tạo tài khoản. Tên chỉ nằm trong lượt làm bài; bảng `students`
 * vẫn chỉ chứa người đã đăng nhập thật. Cô gửi link giữa buổi dạy mà bắt cả
 * lớp lập tài khoản rồi khai tuổi/nghề/target là chặn đứng buổi học.
 *
 * `guestKey` trong cookie để em ấy tải lại trang vẫn là chính mình, chứ không
 * thành người thứ hai trên bảng lớp — và để luật "một link làm một lần" có gì
 * mà đối chiếu, vì khách không có tài khoản.
 */

const COOKIE_KHACH = "khach";
const SONG_NGAY = 60 * 60 * 24; // 1 ngày — đúng bằng lúc cron dọn khách

export interface Khach {
  key: string;
  ten: string;
  /** Link cô gửi đã cho em ấy vào. Tư cách khách sống ĐÚNG bằng bài giao này. */
  token: string;
}

/**
 * Khách chỉ còn là khách khi bài giao đã cho em ấy vào VẪN mở và vẫn cho khách.
 * Cô đóng bài hay bài hết hạn là cái tên thôi có hiệu lực ở mọi nơi — header
 * về lại nút "Đăng nhập", và muốn làm bài khác thì phải đăng nhập.
 * Cookie cũ không mang token thì coi như hết hạn.
 */
export async function khachHienTai(
  { choNopBaiDangDo = false }: { choNopBaiDangDo?: boolean } = {},
): Promise<Khach | null> {
  const store = await cookies();
  const raw = store.get(COOKIE_KHACH)?.value;
  if (!raw) return null;
  let d: { key?: string; ten?: string; token?: string };
  try {
    d = JSON.parse(raw) as typeof d;
  } catch {
    return null;
  }
  if (!d.key || !d.ten || !d.token) return null;
  // Nộp bài: em ấy đang làm dở lúc cô đóng bài thì vẫn phải chốt được lượt đã
  // mở — giờ làm bài có chốt riêng (`expires_at`), không cần chốt thêm ở đây.
  if (choNopBaiDangDo) return { key: d.key, ten: d.ten, token: d.token };
  const bai = await timBaiGiaoTheoToken(d.token);
  if (!bai || !conMo(bai) || !bai.allowGuest) return null;
  return { key: d.key, ten: d.ten, token: d.token };
}

/** Chỉ gọi được trong route handler / server action (Next cấm ghi cookie lúc vẽ trang). */
export async function xoaKhach(): Promise<void> {
  const store = await cookies();
  if (store.get(COOKIE_KHACH)) store.delete(COOKIE_KHACH);
}

export async function datKhach(ten: string, token: string): Promise<Khach> {
  const khach: Khach = { key: crypto.randomUUID(), ten: ten.slice(0, 60), token };
  const store = await cookies();
  store.set(COOKIE_KHACH, JSON.stringify(khach), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SONG_NGAY,
  });
  return khach;
}
