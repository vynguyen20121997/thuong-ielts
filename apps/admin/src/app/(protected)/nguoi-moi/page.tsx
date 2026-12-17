import { danhSachNguoiMoi } from "../../../lib/nguoiMoi";
import { teacherHienTai } from "../../../lib/phien";
import DanhSachNguoiMoi from "./DanhSachNguoiMoi";

export const dynamic = "force-dynamic";

/**
 * Người vừa làm bài kiểm tra nền và muốn học thử — nơi cô bắt đầu một học viên mới.
 */
export default async function TrangNguoiMoi() {
  const { nguoi, chuaYeuCau } = await danhSachNguoiMoi(await teacherHienTai());
  return (
    <div>
      <h1 className="mb-2 text-3xl font-bold text-[#1A1A1A]">Người mới</h1>
      <p className="mb-8 max-w-2xl text-sm leading-relaxed text-[#1A1A1A]/70">
        Các bạn làm bài kiểm tra nền rồi xin lộ trình. Cô xem kết quả, sửa lộ trình máy soạn sẵn,
        chọn bài cho chặng đầu rồi gửi.
      </p>
      <DanhSachNguoiMoi nguoi={nguoi} chuaYeuCau={chuaYeuCau} />
    </div>
  );
}
