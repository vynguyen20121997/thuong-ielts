import { GraduationCap } from "lucide-react";
import type { Metadata } from "next";

import { WEB_URL } from "../../lib/phien";

export const metadata: Metadata = { title: "Đăng nhập" };
export const dynamic = "force-dynamic";

/** Trang dừng sau khi đăng xuất hoặc khi vé hỏng. Bình thường không ai thấy nó. */
export default async function TrangDangNhap({
  searchParams,
}: {
  searchParams: Promise<{ loi?: string }>;
}) {
  const { loi } = await searchParams;
  return (
    <main className="flex min-h-screen items-center justify-center bg-mist px-4">
      <div className="w-full max-w-sm rounded-2xl border border-black/5 bg-white p-8 text-center">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-brand">
          <GraduationCap size={24} className="text-leaf" aria-hidden />
        </span>
        <h1 className="mt-4 text-2xl font-bold text-ink">Góc học viên</h1>
        <p className="mt-2 text-sm leading-relaxed text-ink/70" role={loi ? "alert" : undefined}>
          {loi
            ? "Lượt đăng nhập vừa rồi đã hết hạn. Bấm nút dưới để vào lại."
            : "Dùng chung tài khoản với trang luyện thi. Bạn không cần tạo tài khoản mới."}
        </p>
        {/* <a>, không <Link>: Link tải trước là mở sẵn một lượt đăng nhập. */}
        <a
          href="/api/dang-nhap"
          className="mt-6 flex min-h-11 items-center justify-center rounded-full bg-brand px-5 text-sm font-bold text-white transition-colors hover:bg-brand-deep"
        >
          Vào Góc học viên
        </a>
        <a href={WEB_URL} className="mt-4 inline-block py-2 text-sm font-semibold text-brand hover:underline">
          Về trang luyện thi
        </a>
      </div>
    </main>
  );
}
