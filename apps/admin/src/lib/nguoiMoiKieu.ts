/**
 * Kiểu của trang "Người mới". KHÔNG import `pool` ở đây: form soạn lộ trình là
 * component client (xem `hocVienKieu.ts` cho lần đã sập vì chuyện này).
 */
import type { Chang, NhomNguoiMoi } from "@thuong-ielts/db/src/loTrinhKieu";

export type { Chang, NhomNguoiMoi };

export const TOI_DA_LOI_NHAN = 1000;
export const TOI_DA_BAI_LUC_GUI = 10;
export const HAN_MAC_DINH_NGAY = 14;

export interface DeChon {
  target: string;
  title: string;
}
export interface DanhMucDe {
  noiBo: DeChon[];
  writing: DeChon[];
  reading: DeChon[];
  listening: DeChon[];
}

export interface Diem {
  Listening: number;
  Reading: number;
  Grammar: number;
}

export interface NguoiMoi {
  studentId: string;
  ten: string;
  nhom: NhomNguoiMoi;
  requestedAt: string;
  sentAt: string | null;
  /** Lộ trình của chính cô đang xem, hoặc chưa ai gửi. `false` thì các ô dưới đều rỗng. */
  cuaToi: boolean;
  /** Tên cô đã gửi, khi là người khác. */
  coGui: string | null;
  email: string | null;
  zalo: string | null;
  target: string | null;
  kyThi: string | null;
  diem: Diem | null;
  yeu: string[];
  daNop: number;
  tongBai: number;
  nopLanCuoi: string | null;
  /** Có lượt test mới sau khi đã gửi lộ trình. */
  testLai: boolean;
}

export interface LuotChuaYeuCau {
  id: string;
  ten: string;
  email: string;
  /** Chỉ có khi em đã khai VÀ đồng ý liên hệ. */
  phone: string | null;
  target: string;
  diem: Diem;
  submittedAt: string;
}

export interface BaiLoTrinh {
  id: string;
  phaseId: string;
  skill: string;
  title: string;
  hanNop: string | null;
  conMo: boolean;
  nopLuc: string | null;
  dung: number | null;
  tong: number | null;
  band: number | null;
}

export interface ChiTietNguoiMoi {
  studentId: string;
  ten: string;
  email: string | null;
  zalo: string | null;
  nhom: NhomNguoiMoi;
  dangOLop: boolean;
  /** Lớp của chính cô đang xem mà em đang học, để mở thẳng trang lớp. */
  lop: { id: string; ten: string } | null;
  requestedAt: string;
  submittedAt: string;
  target: string;
  kyThi: string;
  phutMoiNgay: number;
  diem: Diem;
  writing: number | null;
  yeu: { ten: string; dung: number; tong: number }[];
  testLai: boolean;
  sentAt: string | null;
  message: string;
  /** Bản máy soạn khi chưa gửi; bản cô đã gửi khi đã gửi. */
  chang: Chang[];
  bai: BaiLoTrinh[];
}

/** Vẽ gọn kỳ thi tự khai: "Trong 3–6 tháng" hoặc kèm tháng cụ thể. */
export function docKyThi(p: { examTiming?: string; examMonth?: string }): string {
  const [nam, thang] = (p.examMonth ?? "").split("-");
  return [p.examTiming, thang ? `thi ${Number(thang)}/${nam}` : ""].filter(Boolean).join(" · ");
}
