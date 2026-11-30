import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { timBaiGiaoTheoToken } from "@thuong-ielts/db";

import { requireStudentOrGuest } from "../../../../../features/account/server/guard";
import PhongHoiNhanh from "../../../../../features/hoi-nhanh/ui/PhongHoiNhanh";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Câu hỏi nhanh", robots: { index: false } };

/**
 * Câu hỏi nhanh của cô. Chốt vào giống mọi bài giao: tài khoản, hoặc khách của
 * đúng link này; buổi đã kết thúc thì `requireStudentOrGuest` đưa về `/vao`
 * để đọc lời giải thích.
 */
export default async function TrangHoiNhanh({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const bai = await timBaiGiaoTheoToken(token);
  if (!bai || bai.skill !== "hoi-nhanh") notFound();
  await requireStudentOrGuest(`/phong-luyen-tap/hoi-nhanh/${token}`, token);

  return (
    <main className="relative z-10 min-h-screen bg-white px-4 pb-16 pt-28">
      <PhongHoiNhanh token={token} tieuDe={bai.label || bai.title} />
    </main>
  );
}
