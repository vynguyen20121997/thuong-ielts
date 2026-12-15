/**
 * Xếp bài cô giao thành danh sách việc — hàm thuần, không DB, không React.
 *
 * Thứ tự: bài còn mở chưa nộp (hạn gần nhất lên đầu) → bài đã quá hạn mà
 * chưa nộp → bài đã nộp. Học sinh mở trang ra là để biết hôm nay làm gì, nên
 * thứ cần làm ngay đứng trên cùng; bài đã xong lùi xuống làm lịch sử.
 */

export interface BaiGiaoVao {
  id: string;
  shareToken: string;
  skill: "reading" | "listening" | "writing" | "hoi-nhanh";
  title: string;
  label: string | null;
  className: string;
  hanNop: Date | null;
  conMo: boolean;
  daNop: boolean;
}

export type TrangThai = "can-lam" | "qua-han" | "da-nop";

export interface Viec extends BaiGiaoVao {
  trangThai: TrangThai;
  /** Nhãn hạn ngắn: "Hết hạn hôm nay", "Còn 3 ngày", "Quá hạn"… */
  nhanHan: string;
  /** Còn dưới 24 giờ — tô màu cảnh báo. */
  gap: boolean;
}

const NGAY = 24 * 3600 * 1000;

function nhanHan(b: BaiGiaoVao, tt: TrangThai, bayGio: Date): { nhan: string; gap: boolean } {
  if (tt === "da-nop") return { nhan: "Đã nộp", gap: false };
  if (tt === "qua-han") return { nhan: "Quá hạn", gap: false };
  if (!b.hanNop) return { nhan: "Không hạn", gap: false };
  const conLai = b.hanNop.getTime() - bayGio.getTime();
  if (conLai < NGAY) {
    const gio = Math.max(1, Math.ceil(conLai / 3600_000));
    return { nhan: `Còn ${gio} giờ`, gap: true };
  }
  return { nhan: `Còn ${Math.ceil(conLai / NGAY)} ngày`, gap: false };
}

export function xepViec(ds: BaiGiaoVao[], bayGio = new Date()): Viec[] {
  const thu: Record<TrangThai, number> = { "can-lam": 0, "qua-han": 1, "da-nop": 2 };
  return ds
    .map((b) => {
      const trangThai: TrangThai = b.daNop ? "da-nop" : b.conMo ? "can-lam" : "qua-han";
      const { nhan, gap } = nhanHan(b, trangThai, bayGio);
      return { ...b, trangThai, nhanHan: nhan, gap };
    })
    .sort((a, b) => {
      if (thu[a.trangThai] !== thu[b.trangThai]) return thu[a.trangThai] - thu[b.trangThai];
      const ha = a.hanNop?.getTime() ?? Infinity;
      const hb = b.hanNop?.getTime() ?? Infinity;
      // Việc cần làm: hạn gần trước. Đã nộp / quá hạn: mới nhất trước.
      return a.trangThai === "can-lam" ? ha - hb : hb - ha;
    });
}

/**
 * Tỷ lệ nộp: đếm trên những bài ĐÃ ĐẾN LÚC phải nộp (đã nộp, hoặc đã đóng).
 *
 * Bài còn mở chưa nộp không bị tính là thiếu — em được giao tối qua, hạn tuần
 * sau, chưa làm thì chưa phải nợ. Tính vào mẫu số thì tỷ lệ tụt mỗi lần cô
 * giao bài mới, và học sinh đọc thành "mình lười".
 */
export function tyLeNop(viec: Viec[]): { daNop: number; tong: number } {
  const daNop = viec.filter((v) => v.trangThai === "da-nop").length;
  const quaHan = viec.filter((v) => v.trangThai === "qua-han").length;
  return { daNop, tong: daNop + quaHan };
}

/** Một dòng thống kê: kỹ năng × dạng câu. */
export interface ThongKeDang {
  skill: "reading" | "listening";
  type: string;
  tong: number;
  dung: number;
}

/**
 * Ít hơn ngần này câu thì tỷ lệ chỉ là nhiễu: sai 2/3 câu Matching Headings
 * không nói được em yếu dạng đó. Thà không hiện còn hơn chỉ nhầm chỗ cần ôn.
 */
export const SO_CAU_TOI_THIEU = 5;

/** Dạng câu đủ mẫu, tỷ lệ đúng thấp nhất lên đầu. */
export function dangHaySai(ds: ThongKeDang[], toiDa = 5): (ThongKeDang & { tyLe: number })[] {
  return ds
    .filter((d) => d.tong >= SO_CAU_TOI_THIEU)
    .map((d) => ({ ...d, tyLe: d.dung / d.tong }))
    .sort((a, b) => a.tyLe - b.tyLe || b.tong - a.tong)
    .slice(0, toiDa);
}
