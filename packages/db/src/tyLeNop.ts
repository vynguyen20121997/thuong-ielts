/**
 * Tỷ lệ nộp: đếm trên những bài ĐÃ ĐẾN LÚC phải nộp (đã nộp, hoặc đã đóng).
 *
 * Bài còn mở chưa nộp không bị tính là thiếu: giao tối qua, hạn tuần sau, chưa
 * làm thì chưa phải nợ. Tính vào mẫu số thì tỷ lệ tụt mỗi lần cô giao bài mới.
 *
 * Một bản cho cả app học viên lẫn admin, để cô và em không đọc ra hai con số.
 * KHÔNG import gì: component client nạp thẳng bằng `@thuong-ielts/db/src/tyLeNop`.
 */
export function tyLeNop(ds: { daNop: boolean; conMo: boolean }[]): { daNop: number; tong: number } {
  const daNop = ds.filter((b) => b.daNop).length;
  return { daNop, tong: daNop + ds.filter((b) => !b.daNop && !b.conMo).length };
}
