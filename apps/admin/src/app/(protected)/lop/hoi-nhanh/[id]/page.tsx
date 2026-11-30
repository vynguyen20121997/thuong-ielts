import Link from "next/link";
import { notFound } from "next/navigation";
import { conMo, pool, timBaiGiaoTheoToken } from "@thuong-ielts/db";

import { teacherHienTai } from "../../../../../lib/phien";
import BangHoiNhanh from "./BangHoiNhanh";

export const dynamic = "force-dynamic";

const GOC_WEB = process.env.NEXT_PUBLIC_WEB_URL ?? "http://localhost:2000";

/** Bảng điều khiển một buổi câu hỏi nhanh. Chỉ chủ bài mở được. */
export default async function TrangHoiNhanh({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const teacherId = await teacherHienTai();

  const { rows } = await pool.query(
    `SELECT share_token FROM assignments WHERE id = $1 AND teacher_id = $2 AND skill = 'hoi-nhanh'`,
    [id, teacherId],
  );
  if (!rows[0]) notFound();
  const bai = await timBaiGiaoTheoToken(rows[0].share_token);
  if (!bai) notFound();

  return (
    <div className="max-w-5xl">
      <Link href="/lop/giao" className="text-xs font-bold text-[#1A1A1A]/50 hover:text-[#14532D]">
        ← Giao bài
      </Link>
      <h1 className="mt-2 mb-1 text-2xl font-bold text-[#1A1A1A]">{bai.label || bai.title}</h1>
      <BangHoiNhanh
        id={bai.id}
        link={`${GOC_WEB}/vao/${bai.shareToken}`}
        moCua={conMo(bai)}
      />
    </div>
  );
}
