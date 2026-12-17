/** Luôn giờ Việt Nam, để server (UTC) và trình duyệt vẽ ra cùng một chữ. */
export const docLuc = (iso: string) =>
  new Intl.DateTimeFormat("vi-VN", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "Asia/Ho_Chi_Minh",
  }).format(new Date(iso));

/** "+84912345678" → "0912 345 678", kiểu cô đọc và tìm trên Zalo. */
export const docZalo = (so: string) =>
  so.replace(/^\+84/, "0").replace(/^(\d{4})(\d{3})(\d+)$/, "$1 $2 $3");

/** Giá trị cho `<input type="datetime-local">`, theo giờ máy của cô. */
export const choODatGio = (d: Date) =>
  new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);

/** Hạn mặc định: cuối ngày, sau `ngay` ngày. Chỉ gọi trong thao tác bấm, đừng gọi lúc vẽ. */
export function hanMacDinh(ngay: number): string {
  const d = new Date();
  d.setDate(d.getDate() + ngay);
  d.setHours(23, 59, 0, 0);
  return choODatGio(d);
}

/** Link trong tin Zalo. Bản thật mà thiếu cấu hình thì trả null: thà báo cô còn hơn gửi link chết. */
export function linkGocHocVien(goc: string | undefined, banThat: boolean): string | null {
  if (!goc && banThat) return null;
  return `${(goc || "http://localhost:2200").replace(/\/$/, "")}/lo-trinh`;
}
