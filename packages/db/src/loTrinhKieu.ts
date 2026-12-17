/**
 * Kiểu và hàm thuần của lộ trình học thử. KHÔNG import gì ở đây: component
 * client bên admin dùng thẳng file này, kéo theo `pool` là đổ build.
 */

/** Một chặng, đúng bản cô đã gửi (chụp vào `guide_paths.phases`). */
export interface Chang {
  id: string;
  title: string;
  skills: string[];
  months: number;
  aim: string;
  steps: string[];
  checkpoint: string;
}

/** Chặng khoá chỉ có tên, kỹ năng, số tháng — phần còn lại không rời server. */
export type ChangChoEm =
  | (Chang & { mo: true })
  | { mo: false; id: string; title: string; skills: string[]; months: number };

export interface LoTrinhCuaEm {
  id: string;
  target: string;
  message: string;
  sentAt: string;
  chang: ChangChoEm[];
}

export type NhomNguoiMoi = "cho-gui" | "hoc-thu" | "da-dang-ky" | "khong-hoc";

/**
 * Nhóm được suy ra mỗi lần đọc, không lưu: lưu thì có ngày nó nói khác danh
 * sách lớp. Em đang ở một lớp mà chưa được gửi lộ trình vẫn là "chờ gửi".
 */
export function nhomCua(x: { daGui: boolean; dangOLop: boolean; khongHoc: boolean }): NhomNguoiMoi {
  if (x.daGui && x.dangOLop) return "da-dang-ky";
  if (x.khongHoc) return "khong-hoc";
  return x.daGui ? "hoc-thu" : "cho-gui";
}
