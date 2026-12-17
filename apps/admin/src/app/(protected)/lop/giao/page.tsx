import { pool, danhSachBaiGiao } from "@thuong-ielts/db";

import { danhMucDe } from "../../../../lib/danhMucDe";
import { teacherHienTai } from "../../../../lib/phien";
import FormGiaoBai from "./FormGiaoBai";
import DanhSach from "./DanhSach";

export const dynamic = "force-dynamic";

/**
 * Giao bài cho lớp bằng một đường link.
 *
 * Cô chọn đề, bấm tạo, chép link gửi vào nhóm lớp. Học sinh bấm là vào thẳng
 * đúng đề — không phải dò trong danh mục, không phải nghe cô đọc tên đề.
 */
export default async function TrangGiaoBai() {
  const teacherId = await teacherHienTai();

  const de = await danhMucDe(teacherId);

  // Lớp học thật của cô (`/hoc-vien`) — chọn lớp thì bài hiện trong Góc học
  // viên của mọi em trong lớp, kèm hạn nộp.
  const { rows: lopHoc } = await pool.query(
    `SELECT id, name FROM classes WHERE teacher_id = $1 AND is_active ORDER BY created_at DESC`,
    [teacherId]
  );

  const daGiao = await danhSachBaiGiao(teacherId);

  return (
    <div>
      <h1 className="text-3xl font-bold text-[#1A1A1A] mb-2">Giao bài cho lớp</h1>
      <p className="text-sm text-[#1A1A1A]/55 mb-8 max-w-2xl">
        Chọn đề rồi bấm tạo link. Gửi link vào nhóm lớp — học sinh bấm là vào thẳng đúng đề, và
        hiện ngay trên bảng lớp của cô.
      </p>

      <FormGiaoBai
        lopHoc={lopHoc.map((r) => ({ id: r.id as string, ten: r.name as string }))}
        {...de}
      />

      <h2 className="text-xl font-bold text-[#1A1A1A] mt-12 mb-4">Đã giao</h2>
      <DanhSach
        items={daGiao.map((b) => ({
          id: b.id,
          nhan: b.label || b.title,
          token: b.shareToken,
          moCua: b.isOpen && (!b.closesAt || b.closesAt.getTime() > Date.now()),
          dongLuc: b.closesAt ? b.closesAt.toISOString() : null,
          choKhach: b.allowGuest,
          motLan: b.oneAttempt,
          daVao: b.daVao,
          daNop: b.daNop,
          khoaLop: `bg-${b.id}`,
          skill: b.skill,
        }))}
      />
    </div>
  );
}
