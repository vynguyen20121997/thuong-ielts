"use client";

import {
  BookA,
  BookOpen,
  ChartNoAxesColumn,
  ExternalLink,
  GraduationCap,
  LayoutDashboard,
  ListTodo,
  LogOut,
  Menu,
  Route,
  Target,
  Wallet,
  X,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

type Muc = { nhan: string; href: string; icon: LucideIcon };

const TRONG_APP: Muc[] = [
  { nhan: "Tổng quan", href: "/", icon: LayoutDashboard },
  { nhan: "Lộ trình", href: "/lo-trinh", icon: Route },
  { nhan: "Bài cô giao", href: "/bai-tap", icon: ListTodo },
  { nhan: "Kết quả", href: "/ket-qua", icon: ChartNoAxesColumn },
];

/* Những thứ vẫn sống ở trang chính — nối sang, không dựng lại bản thứ hai. */
const TRANG_CHINH: Muc[] = [
  { nhan: "Luyện đề", href: "/phong-luyen-tap", icon: BookOpen },
  { nhan: "Từ vựng", href: "/hoc-tu-vung", icon: BookA },
  { nhan: "Học phí", href: "/hoc-phi", icon: Wallet },
  { nhan: "Hồ sơ & mục tiêu", href: "/ho-so?next=/goc-hoc-vien", icon: Target },
];

const LOP_MUC = "flex h-11 items-center gap-3 rounded-xl px-3 text-sm font-semibold transition-colors";

export default function KhungHocVien({
  ten,
  webUrl,
  children,
}: {
  ten: string;
  webUrl: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [mo, setMo] = useState(false);
  const [manNho, setManNho] = useState(false);

  // Ngăn kéo đóng trên màn nhỏ vẫn bắt được Tab nếu không `inert`.
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 1023px)");
    const dong = () => setManNho(mq.matches);
    dong();
    mq.addEventListener("change", dong);
    return () => mq.removeEventListener("change", dong);
  }, []);

  useEffect(() => setMo(false), [pathname]);

  useEffect(() => {
    if (!mo) return;
    const phim = (e: KeyboardEvent) => e.key === "Escape" && setMo(false);
    window.addEventListener("keydown", phim);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", phim);
      document.body.style.overflow = "";
    };
  }, [mo]);

  return (
    <div className="min-h-screen">
      <div
        className={`fixed inset-0 z-40 bg-black/30 transition-opacity lg:hidden ${mo ? "opacity-100" : "pointer-events-none opacity-0"}`}
        onClick={() => setMo(false)}
        aria-hidden
      />

      <aside
        id="thanh-ben"
        inert={manNho && !mo}
        aria-label="Điều hướng"
        className={`fixed inset-y-0 left-0 z-50 flex w-72 flex-col border-r border-black/5 bg-white transition-transform duration-200 ease-out lg:w-64 lg:translate-x-0 ${mo ? "translate-x-0" : "-translate-x-full"}`}
      >
        <div className="flex h-16 shrink-0 items-center gap-2.5 border-b border-black/5 px-4">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand">
            <GraduationCap size={20} className="text-leaf" aria-hidden />
          </span>
          <span className="truncate text-base font-bold text-ink">Góc học viên</span>
          <button
            type="button"
            onClick={() => setMo(false)}
            className="ml-auto flex h-11 w-11 cursor-pointer items-center justify-center rounded-lg text-ink/65 hover:bg-mist lg:hidden"
            aria-label="Đóng menu"
          >
            <X size={20} />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto overscroll-contain px-3 py-4">
          <ul className="flex flex-col gap-0.5">
            {TRONG_APP.map(({ nhan, href, icon: Icon }) => {
              const dang = pathname === href;
              return (
                <li key={href}>
                  <Link
                    href={href}
                    aria-current={dang ? "page" : undefined}
                    className={`${LOP_MUC} ${dang ? "bg-leaf/30 text-brand" : "text-ink/75 hover:bg-mist hover:text-brand"}`}
                  >
                    <Icon size={19} aria-hidden className="text-brand" />
                    {nhan}
                  </Link>
                </li>
              );
            })}
          </ul>

          <p className="mb-1.5 mt-6 px-3 text-xs font-medium text-ink/65">Trên trang luyện thi</p>
          <ul className="flex flex-col gap-0.5">
            {TRANG_CHINH.map(({ nhan, href, icon: Icon }) => (
              <li key={href}>
                <a href={webUrl + href} className={`${LOP_MUC} text-ink/75 hover:bg-mist hover:text-brand`}>
                  <Icon size={19} aria-hidden className="text-brand" />
                  {nhan}
                  <ExternalLink size={14} aria-hidden className="ml-auto text-ink/40" />
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <form action="/api/dang-xuat" method="post" className="shrink-0 border-t border-black/5 p-3">
          <button
            type="submit"
            className={`${LOP_MUC} w-full cursor-pointer text-ink/65 hover:bg-warn-soft hover:text-warn`}
          >
            <LogOut size={19} aria-hidden />
            Đăng xuất
          </button>
        </form>
      </aside>

      <div className="lg:pl-64">
        <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-black/5 bg-white px-4 sm:px-6">
          <button
            type="button"
            onClick={() => setMo(true)}
            className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-lg text-brand hover:bg-mist lg:hidden"
            aria-label="Mở menu"
            aria-expanded={mo}
            aria-controls="thanh-ben"
          >
            <Menu size={22} />
          </button>
          <span className="ml-auto min-w-0 truncate text-sm font-bold text-ink">{ten}</span>
          <span
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand text-sm font-bold text-leaf"
            aria-hidden
          >
            {(ten.trim().split(/\s+/).pop()?.[0] ?? "?").toUpperCase()}
          </span>
        </header>
        <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:py-10">{children}</main>
      </div>
    </div>
  );
}
