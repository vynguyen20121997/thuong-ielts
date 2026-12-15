import { MA_DE_SQL, pool, danhSachBaiGiao } from "@thuong-ielts/db";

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

  // Danh sách đề để cô chọn. Chỉ lấy cột tóm tắt — trang này không đụng tới
  // nội dung đề, và tuyệt đối không đụng tới `answer_key`.
  const { rows: readingTests } = await pool.query(
    /*
      Mẫu lấy từ `MA_DE_SQL` — đúng luật mà phía học sinh dùng để mở đề.

      Viết tay ở đây từng làm mọi slug rơi về nhánh COALESCE, nên cô giao được
      468 mục mà học sinh bấm vào mục nào cũng nhận "Không tìm thấy đề này".
      Không bên nào báo lỗi: cô thấy link tạo xong, học sinh thấy trang trắng.
    */
    `SELECT DISTINCT COALESCE(substring(slug from '${MA_DE_SQL}'), slug) AS target,
            min(title) AS title
       FROM reading_tests
      WHERE status = 'published' AND owner_id IS NULL
      GROUP BY 1
      ORDER BY 1`
  );
  const { rows: listeningTests } = await pool.query(
    `SELECT slug AS target, title
       FROM listening_tests
      WHERE status = 'published' AND owner_id IS NULL
      ORDER BY slug`
  );

  // Đề nội bộ của chính cô — đứng đầu danh sách. Đề chưa có câu nào
  // (`draft`) không hiện: giao đi là giao một trang trống.
  const { rows: deNoiBo } = await pool.query(
    `SELECT slug AS target, title FROM reading_tests
      WHERE owner_id = $1 AND status = 'published' AND question_count > 0
      ORDER BY updated_at DESC`,
    [teacherId]
  );

  const { rows: writingNoiBo } = await pool.query(
    `SELECT id AS target, title FROM writing_prompts
      WHERE owner_id = $1 AND published ORDER BY updated_at DESC`,
    [teacherId]
  );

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
        writing={writingNoiBo.map((r) => ({ target: r.target as string, title: r.title as string }))}
        noiBo={deNoiBo.map((r) => ({ target: r.target as string, title: r.title as string }))}
        reading={readingTests.map((r) => ({
          target: r.target as string,
          title: (r.title as string).replace(/ · Passage \d+.*$/, ""),
        }))}
        listening={listeningTests.map((r) => ({
          target: r.target as string,
          title: r.title as string,
        }))}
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
