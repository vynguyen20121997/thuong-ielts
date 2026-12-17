import { MA_DE_SQL, pool } from "@thuong-ielts/db";

import type { DanhMucDe } from "./nguoiMoiKieu";

/**
 * Đề cô giao được — MỘT danh sách cho trang Giao bài lẫn trang soạn lộ trình.
 */
export async function danhMucDe(teacherId: string): Promise<DanhMucDe> {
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

  const de = (r: { target: string; title: string }) => ({ target: r.target, title: r.title });
  return {
    noiBo: deNoiBo.map(de),
    writing: writingNoiBo.map(de),
    reading: readingTests.map((r) => ({ target: r.target, title: r.title.replace(/ · Passage \d+.*$/, "") })),
    listening: listeningTests.map(de),
  };
}
