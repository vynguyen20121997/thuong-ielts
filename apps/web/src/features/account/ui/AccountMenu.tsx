"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import {
  ChevronDown,
  History,
  LayoutDashboard,
  LogOut,
  Target,
  UserRound,
  Wallet,
} from "lucide-react";

/**
 * Chip tài khoản ở cuối header.
 *
 * Ba thứ hiện ra, theo đúng thứ tự học sinh cần:
 *
 * 1. **Tên riêng**, không phải họ tên đầy đủ — "Nguyễn Thị Thu Hà" chiếm hết
 *    thanh header, còn "Thu Hà" thì vừa đủ nhận ra mình đang đăng nhập.
 * 2. **Band mục tiêu**, con số các em quan tâm nhất và cũng là thứ vừa được
 *    hỏi lúc lập hồ sơ. Để nó ở đây thì mục tiêu luôn nằm trong tầm mắt.
 * 3. Ảnh đại diện, hoặc chữ cái đầu khi đăng nhập bằng cách không có ảnh.
 *
 * Chưa đăng nhập thì hiện nút "Đăng nhập" (trước đây cố ý không vẽ gì, nhưng
 * học sinh không tìm ra chỗ đăng nhập — cô yêu cầu thêm lại). Nút mang `next`
 * để đăng nhập xong quay về đúng trang đang xem.
 */

interface Account {
  name: string | null;
  avatarUrl: string | null;
  targetBand: number | null;
}

/** "Nguyễn Thị Thu Hà" -> "Thu Hà". Tên riêng của người Việt nằm ở cuối. */
function shortName(full: string): string {
  const parts = full.trim().split(/\s+/);
  return parts.length <= 2 ? full : parts.slice(-2).join(" ");
}

function initials(full: string): string {
  const parts = full.trim().split(/\s+/);
  return (parts[parts.length - 1]?.[0] ?? "?").toUpperCase();
}

export default function AccountMenu({
  compact = false,
  loginOnly = false,
}: {
  compact?: boolean;
  /** Chỉ vẽ nút "Đăng nhập"; đã đăng nhập thì không vẽ gì (dùng cạnh nút menu mobile). */
  loginOnly?: boolean;
}) {
  // undefined = đang hỏi server, null = chưa đăng nhập. Tách hai nghĩa để
  // không nháy nút "Đăng nhập" trong lúc chờ với người đã đăng nhập rồi.
  const [account, setAccount] = useState<Account | null | undefined>(undefined);
  const [guestName, setGuestName] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  const pathname = usePathname();

  useEffect(() => {
    let alive = true;
    // `no-store` ở cả hai đầu. Server đã gửi `Cache-Control: no-store`, nhưng
    // chip này là thứ nói "bạn đang đăng nhập" — một câu trả lời cũ ở đây là
    // học sinh tưởng mình bị đăng xuất, nên thà xin lại mỗi lần mở trang.
    fetch("/api/account/me", { cache: "no-store" })
      .then((res) => res.json())
      .then((data: { student: Account | null; guest?: { name: string } | null }) => {
        if (!alive) return;
        setAccount(data.student);
        setGuestName(data.guest?.name ?? null);
      })
      .catch(() => {
        if (alive) setAccount(null);
        /* không biết ai đang đăng nhập thì thôi không vẽ chip, không báo lỗi */
      });
    return () => {
      alive = false;
    };
  }, []);

  // Bấm ra ngoài thì đóng menu.
  useEffect(() => {
    if (!open) return;
    const onDown = (event: MouseEvent) => {
      if (!boxRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) =>
      event.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (account === undefined) return null;
  if (account === null) {
    const next = pathname && pathname !== "/dang-nhap" ? `?next=${encodeURIComponent(pathname)}` : "";
    const login = (
      <Link
        href={`/dang-nhap${next}`}
        className={`inline-flex items-center justify-center gap-2 rounded-full border border-brand/20 bg-white px-4 py-2.5 text-sm font-bold text-brand transition-colors hover:bg-sage focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand ${compact ? "w-full py-3 text-base" : ""} ${loginOnly ? "max-sm:px-2.5" : ""}`}
      >
        <UserRound size={16} aria-hidden />
        {/* Cạnh nút menu ở màn điện thoại không đủ chỗ cho chữ: chỉ còn icon. */}
        <span className={loginOnly ? "max-sm:sr-only" : undefined}>Đăng nhập</span>
      </Link>
    );
    if (!guestName || loginOnly) return login;
    return <GuestChip name={guestName} compact={compact} login={login} href={`/dang-nhap${next}`} />;
  }
  if (loginOnly) return null;

  const ten = account.name ? shortName(account.name) : "Học viên";
  const chuCaiDau = account.name ? initials(account.name) : "?";

  const avatar = account.avatarUrl ? (
    // Ảnh từ Google/Facebook nằm ngoài miền; `next/image` sẽ đòi khai domain
    // trong config, mà một ảnh 28px thì không đáng để thêm cấu hình.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={account.avatarUrl}
      alt=""
      className="h-7 w-7 rounded-full object-cover"
      referrerPolicy="no-referrer"
    />
  ) : (
    <span className="h-7 w-7 rounded-full bg-brand text-leaf flex items-center justify-center text-2xs font-bold">
      {chuCaiDau}
    </span>
  );

  // Trong menu điện thoại: bày phẳng ra, không giấu sau nút bấm.
  if (compact) {
    return (
      <div className="flex flex-col gap-1 border-t border-black/5 pt-3 mt-1">
        <div className="flex items-center gap-2.5 px-4 py-2">
          {avatar}
          <span className="min-w-0">
            <span className="block text-sm font-semibold text-ink truncate">
              {ten}
            </span>
            {account.targetBand && (
              <span className="block text-2xs text-ink/65">
                Mục tiêu {account.targetBand.toFixed(1)}
              </span>
            )}
          </span>
        </div>
        {/* <a>: đường này đẩy sang app khác tên miền, Link tải trước sẽ hỏng. */}
        <a
          href="/goc-hoc-vien"
          className="flex items-center gap-2 px-4 py-3 rounded-xl text-sm font-semibold text-ink/80 hover:text-brand hover:bg-leaf/15 transition-colors"
        >
          <LayoutDashboard size={15} />
          Góc học viên
        </a>
        <Link
          href="/lich-su"
          className="flex items-center gap-2 px-4 py-3 rounded-xl text-sm font-semibold text-ink/80 hover:text-brand hover:bg-leaf/15 transition-colors"
        >
          <History size={15} />
          Bài đã làm
        </Link>
        <Link
          href="/hoc-phi"
          className="flex items-center gap-2 px-4 py-3 rounded-xl text-sm font-semibold text-ink/80 hover:text-brand hover:bg-leaf/15 transition-colors"
        >
          <Wallet size={15} />
          Học phí
        </Link>
        <Link
          href="/ho-so"
          className="flex items-center gap-2 px-4 py-3 rounded-xl text-sm font-semibold text-ink/80 hover:text-brand hover:bg-leaf/15 transition-colors"
        >
          <UserRound size={15} />
          Hồ sơ của tôi
        </Link>
        <button
          type="button"
          onClick={() => signOut({ redirectTo: "/" })}
          className="flex items-center gap-2 px-4 py-3 rounded-xl text-left text-sm font-semibold text-ink/60 hover:text-red-600 hover:bg-red-50 cursor-pointer transition-colors"
        >
          <LogOut size={15} />
          Đăng xuất
        </button>
      </div>
    );
  }

  return (
    <div ref={boxRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-haspopup="menu"
        className="flex items-center gap-2 rounded-full border border-black/10 bg-white pl-1.5 pr-3 py-1.5 hover:border-brand/40 cursor-pointer transition-colors"
      >
        {avatar}
        <span className="hidden xl:block text-xs font-semibold text-ink max-w-24 truncate">
          {ten}
        </span>
        {account.targetBand && (
          <span className="hidden xl:flex items-center gap-1 rounded-full bg-leaf/25 px-2 py-0.5 text-2xs font-bold text-brand tabular-nums">
            <Target size={10} />
            {account.targetBand.toFixed(1)}
          </span>
        )}
        <ChevronDown
          size={13}
          className={`text-ink/65 transition-transform duration-200 ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 top-full mt-2 w-56 rounded-2xl border border-black/5 bg-white p-1.5 shadow-xl"
        >
          <div className="px-3 py-2.5 border-b border-black/5 mb-1">
            <p className="text-sm font-semibold text-ink truncate">
              {account.name ?? ten}
            </p>
            {account.targetBand && (
              <p className="text-2xs text-ink/65 mt-0.5">
                Mục tiêu Overall {account.targetBand.toFixed(1)}
              </p>
            )}
          </div>

          {/* <a>: đường này đẩy sang app khác tên miền, Link tải trước sẽ hỏng. */}
        <a
            href="/goc-hoc-vien"
            role="menuitem"
            onClick={() => setOpen(false)}
            className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-xs font-semibold text-ink/80 hover:bg-leaf/15 hover:text-brand transition-colors"
          >
            <LayoutDashboard size={15} />
            Góc học viên
          </a>
          <Link
            href="/lich-su"
            role="menuitem"
            onClick={() => setOpen(false)}
            className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-xs font-semibold text-ink/80 hover:bg-leaf/15 hover:text-brand transition-colors"
          >
            <History size={15} />
            Bài đã làm
          </Link>
          <Link
            href="/hoc-phi"
            role="menuitem"
            onClick={() => setOpen(false)}
            className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-xs font-semibold text-ink/80 hover:bg-leaf/15 hover:text-brand transition-colors"
          >
            <Wallet size={15} />
            Học phí
          </Link>
          <Link
            href="/ho-so"
            role="menuitem"
            onClick={() => setOpen(false)}
            className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-xs font-semibold text-ink/80 hover:bg-leaf/15 hover:text-brand transition-colors"
          >
            <UserRound size={15} />
            Hồ sơ của tôi
          </Link>
          <button
            type="button"
            role="menuitem"
            onClick={() => signOut({ redirectTo: "/" })}
            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs font-semibold text-ink/60 hover:bg-red-50 hover:text-red-600 cursor-pointer transition-colors"
          >
            <LogOut size={15} />
            Đăng xuất
          </button>
        </div>
      )}
    </div>
  );
}

/**
 * Khách đã gõ tên ở link cô gửi nhưng CHƯA đăng nhập.
 *
 * Gọi đúng tên để em ấy biết bài đang nộp dưới tên mình, nhưng nhìn phải khác
 * hẳn chip tài khoản thật: viền đứt, chữ cái đầu trên nền nhạt chứ không phải
 * nền brand, và nhãn "Khách" bằng CHỮ (không chỉ dựa vào màu). Nút "Đăng nhập"
 * vẫn đứng ngay cạnh — kết quả của khách chỉ giữ 1 ngày.
 */
function GuestChip({
  name,
  compact,
  login,
  href,
}: {
  name: string;
  compact: boolean;
  login: ReactNode;
  href: string;
}) {
  const ten = shortName(name);
  const badge = (
    <span className="h-7 w-7 shrink-0 rounded-full border border-dashed border-ink/30 bg-mist text-ink/70 flex items-center justify-center text-2xs font-bold">
      {initials(name)}
    </span>
  );

  if (compact) {
    return (
      <div className="flex flex-col gap-2 border-t border-black/5 pt-3 mt-1">
        <div className="flex items-center gap-2.5 px-4 py-2">
          {badge}
          <span className="min-w-0">
            <span className="block text-sm font-semibold text-ink truncate">{ten}</span>
            <span className="block text-2xs text-ink/65">
              Khách · chưa đăng nhập, kết quả chỉ giữ 1 ngày
            </span>
          </span>
        </div>
        {login}
      </div>
    );
  }

  // Một nút duy nhất: tên để em ấy biết mình là ai, dòng phụ nói rõ "khách"
  // và cũng chính là lời mời đăng nhập — không cần thêm nút thứ ba trên header.
  return (
    <Link
      href={href}
      title="Bạn đang làm bài dưới tên khách. Đăng nhập để lưu kết quả lâu dài."
      className="group flex items-center gap-2 shrink-0 rounded-full border border-dashed border-ink/25 bg-white pl-1.5 pr-4 py-1.5 hover:border-brand/50 hover:bg-sage transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand"
    >
      {badge}
      <span className="flex flex-col leading-tight text-left">
        <span className="text-xs font-semibold text-ink max-w-28 truncate">{ten}</span>
        <span className="text-2xs text-ink/65">
          Khách · <span className="font-bold text-brand group-hover:underline">Đăng nhập</span>
        </span>
      </span>
    </Link>
  );
}
