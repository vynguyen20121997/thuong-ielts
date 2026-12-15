import type { TomTatLuot } from "@thuong-ielts/db";

import type { Viec } from "../domain/viecCanLam";

/* Component server thuần hiển thị. Import kiểu thì không kéo `pg` theo. */

export const KY_NANG: Record<string, string> = {
  reading: "Reading",
  listening: "Listening",
  writing: "Writing",
};

const gioVN = (d: Date, coGio: boolean) =>
  new Intl.DateTimeFormat("vi-VN", {
    dateStyle: "short",
    ...(coGio ? { timeStyle: "short" as const } : {}),
    timeZone: "Asia/Ho_Chi_Minh",
  }).format(d);

export const ngayVN = (d: Date) => gioVN(d, false);

export function TieuDe({ children }: { children: React.ReactNode }) {
  return <h2 className="mb-3 text-lg font-bold text-ink">{children}</h2>;
}

export function Trong({ children }: { children: React.ReactNode }) {
  return (
    <p className="rounded-2xl border border-dashed border-sage-3 bg-white px-6 py-10 text-center text-sm leading-relaxed text-ink/70">
      {children}
    </p>
  );
}

export function DanhSachViec({ viec, webUrl }: { viec: Viec[]; webUrl: string }) {
  return (
    <ul className="flex flex-col gap-2">
      {viec.map((v) => (
        <li
          key={v.id}
          className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-2xl border border-black/5 bg-white px-4 py-3.5"
        >
          <div className="min-w-0 basis-full sm:flex-1 sm:basis-0">
            <p className="text-sm font-bold text-ink">{v.label ?? v.title}</p>
            <p className="mt-0.5 text-xs text-ink/65">
              {KY_NANG[v.skill] ?? v.skill} · {v.label ? `${v.title} · ` : ""}
              {v.className}
              {v.hanNop ? ` · hạn ${gioVN(v.hanNop, true)}` : ""}
            </p>
          </div>
          <span
            className={`mr-auto rounded-full px-2.5 py-1 text-xs font-bold sm:mr-0 ${
              v.trangThai === "da-nop"
                ? "bg-sage-2 text-brand"
                : v.trangThai === "qua-han" || v.gap
                  ? "bg-warn-soft text-warn"
                  : "bg-mist text-ink/75"
            }`}
          >
            {v.nhanHan}
          </span>
          {v.trangThai === "can-lam" && (
            <a
              href={`${webUrl}/vao/${v.shareToken}`}
              className="inline-flex min-h-11 items-center rounded-full bg-brand px-5 text-sm font-bold text-white transition-colors hover:bg-brand-deep"
            >
              Làm bài
            </a>
          )}
        </li>
      ))}
    </ul>
  );
}

/**
 * Band gần nhất mỗi kỹ năng: ưu tiên lượt làm CẢ BÀI (40 câu); lượt lẻ một
 * passage chỉ dùng khi chưa có lượt cả bài nào.
 */
export function BandGanNhat({ luot }: { luot: TomTatLuot[] }) {
  return (
    <>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {(["reading", "listening"] as const).map((k) => {
          const coBand = luot.filter((l) => l.skill === k && l.band !== null);
          const l = coBand.find((x) => x.scope === "test") ?? coBand[0];
          return (
            <div key={k} className="rounded-2xl border border-black/5 bg-white px-5 py-4">
              <p className="text-sm font-bold text-ink/70">{KY_NANG[k]}</p>
              <p className="mt-1 font-mono text-3xl font-bold text-brand">
                {l?.band != null ? l.band.toFixed(1) : "—"}
              </p>
              <p className="mt-1 text-xs text-ink/65">
                {l
                  ? `${l.title}${l.scope === "paper" ? " · chỉ một passage nên band chưa chắc" : ""}`
                  : "Chưa có bài nào có điểm."}
              </p>
            </div>
          );
        })}
      </div>
      {/* Không có Overall: chưa đo đủ bốn kỹ năng thì không có cơ sở quy đổi. */}
      <p className="mt-3 text-xs leading-relaxed text-ink/65">
        Band ước lượng từ số câu đúng, không phải band thi.
      </p>
    </>
  );
}
