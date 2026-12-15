import crypto from "crypto";

/**
 * Đăng nhập từ trang chính (`apps/web`) sang app học viên (`apps/student`).
 *
 * KHÔNG dùng chung cookie: web chạy ở `*.onrender.com`, tên miền nằm trong
 * Public Suffix List nên trình duyệt cấm chia cookie giữa các tên miền con. Ở
 * localhost thì lại chạy được (cookie không phân biệt cổng), tức là lỗi chỉ lộ
 * ra khi đã lên thật.
 *
 * Cách làm:
 *   1. app học viên sinh `state` ngẫu nhiên, giữ trong cookie, đẩy sang web;
 *   2. web biết em là ai, ký VÉ 60 giây mang đúng `state` ấy, đẩy về;
 *   3. app học viên đối chiếu `state` với cookie rồi phát PHIÊN của riêng nó.
 *
 * `state` chặn hai thứ: vé bị lộ (log, lịch sử duyệt) không dùng được ở trình
 * duyệt khác, và không ai gửi link để em khác vào nhầm tài khoản của họ.
 *
 * Loại token nằm trong phần được ký, nên vé không bao giờ đóng vai phiên được.
 */

const VE_GIAY = 60;

/**
 * Phiên ngắn có chủ đích: hết hạn thì em được đẩy qua web và vào lại ngay, không
 * phải gõ gì. Để dài thì đăng xuất ở web rồi mà app này vẫn mở cả tháng.
 */
export const PHIEN_HOC_VIEN_GIAY = 12 * 60 * 60;

type Loai = "ve" | "phien";

function khoa(): string {
  const k = process.env.STUDENT_APP_SECRET;
  if (!k) throw new Error("Thiếu STUDENT_APP_SECRET.");
  return k;
}

function chuKy(than: string): Buffer {
  return crypto.createHmac("sha256", khoa()).update(than).digest();
}

function ky(loai: Loai, studentId: string, giay: number, state = ""): string {
  const het = Math.floor(Date.now() / 1000) + giay;
  const than = Buffer.from(JSON.stringify({ loai, studentId, het, state })).toString("base64url");
  return `${than}.${chuKy(than).toString("base64url")}`;
}

function doc(loai: Loai, token: string | undefined): { studentId: string; state: string } | null {
  if (!token || token.length > 2048) return null;
  const [than, mac, thua] = token.split(".");
  if (!than || !mac || thua !== undefined) return null;
  const dung = chuKy(than);
  const nhan = Buffer.from(mac, "base64url");
  if (nhan.length !== dung.length || !crypto.timingSafeEqual(nhan, dung)) return null;
  // Chữ ký đúng thì nội dung do chính mình viết ra, không cần dè chừng JSON lạ.
  const p = JSON.parse(Buffer.from(than, "base64url").toString("utf8"));
  if (p.loai !== loai || p.het <= Date.now() / 1000) return null;
  return { studentId: p.studentId, state: p.state };
}

export const laState = (s: string | null | undefined): s is string =>
  !!s && /^[A-Za-z0-9_-]{32,64}$/.test(s);

export const taoVe = (studentId: string, state: string) => ky("ve", studentId, VE_GIAY, state);

/** Trả về id học viên khi vé còn hạn VÀ đúng trình duyệt đã xin nó. */
export function docVe(ve: string | undefined, state: string | undefined): string | null {
  if (!laState(state)) return null;
  const p = doc("ve", ve);
  return p && p.state === state ? p.studentId : null;
}

export const taoPhienHocVien = (studentId: string) => ky("phien", studentId, PHIEN_HOC_VIEN_GIAY);
export const docPhienHocVien = (phien: string | undefined) => doc("phien", phien)?.studentId ?? null;
