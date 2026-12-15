import { pool } from "@thuong-ielts/db";

import type { ThongKeDang } from "../domain/viecCanLam";

/**
 * Đúng/sai theo dạng câu, tính trên LƯỢT ĐẦU của mỗi bài.
 *
 * "Mỗi bài" = mỗi bài giao, hoặc mỗi đề khi em tự luyện. Làm lại một đề lần
 * hai là đã nhớ đáp án — cộng cả lượt đó vào thì dạng câu nào cũng đẹp dần lên
 * mà em chẳng giỏi lên chút nào.
 *
 * Lượt của buổi cô đang che điểm hoặc che đáp án bị loại SAU khi đã chọn lượt
 * đầu (không phải trước): loại trước thì lượt làm lại thứ hai được đôn lên
 * thành "lượt đầu". Và biết đúng/sai theo dạng là suy ngược ra kết quả đang
 * bị che, nên lượt ấy không được góp số liệu nào tới khi cô mở.
 *
 * Dạng câu đọc từ chính đề (`questions[].type`), nối qua mã câu trong
 * `results` — mã câu là duy nhất toàn cục.
 */
export async function thongKeDangCau(studentId: string): Promise<ThongKeDang[]> {
  const { rows } = await pool.query(
    `WITH dau AS (
       SELECT DISTINCT ON (COALESCE(a.assignment_id, a.skill || ':' || a.target))
              a.skill, a.target, a.results, a.assignment_id
         FROM attempts a
        WHERE a.student_id = $1 AND a.status = 'submitted'
        ORDER BY COALESCE(a.assignment_id, a.skill || ':' || a.target), a.submitted_at
     ), mo AS (
       SELECT d.* FROM dau d
         LEFT JOIN assignments g ON g.id = d.assignment_id
        WHERE g.id IS NULL
           OR NOT (   (g.show_score   <> 'ngay' AND (g.show_score   = 'khong' OR g.results_opened_at IS NULL))
                   OR (g.show_answers <> 'ngay' AND (g.show_answers = 'khong' OR g.results_opened_at IS NULL)))
     ), kq AS (
       SELECT m.skill, r->>'q' AS q, (r->>'ok')::boolean AS ok
         FROM mo m, jsonb_array_elements(m.results) r
     ), loai AS (
       SELECT x->>'id' AS id, x->>'type' AS type
         FROM reading_tests t, jsonb_array_elements(t.questions) x
        WHERE EXISTS (SELECT 1 FROM mo WHERE mo.skill = 'reading'
                       AND (t.slug = mo.target OR t.slug LIKE mo.target || '-%'))
       UNION ALL
       SELECT x->>'id', x->>'type'
         FROM listening_tests t, jsonb_array_elements(t.questions) x
        WHERE EXISTS (SELECT 1 FROM mo WHERE mo.skill = 'listening' AND t.slug = mo.target)
     )
     SELECT kq.skill, loai.type, count(*)::int AS tong, count(*) FILTER (WHERE kq.ok)::int AS dung
       FROM kq JOIN loai ON loai.id = kq.q
      GROUP BY 1, 2`,
    [studentId]
  );
  return rows.map((r) => ({ skill: r.skill, type: r.type, tong: r.tong, dung: r.dung }));
}
