"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";

interface TraLoi {
  name: string;
  answers: string[];
  dung: (boolean | null)[];
  auto: boolean;
}
interface Cau {
  id: string;
  seq: number;
  slots: number;
  locked: boolean;
  dapAn: (string | null)[] | null;
  traLoi: TraLoi[];
}

const HOI_LAI_MS = 2000;

/**
 * Bảng điều khiển câu hỏi nhanh — cô đứng lớp dùng, nên mọi thứ quanh MỘT nút:
 * "Câu tiếp". Số ô và đáp án của câu sắp đẩy nằm ngay trên nút đó; đáp án để
 * trống là chỉ gom câu trả lời, không chấm.
 *
 * Câu đang mở hiện trên cùng với từng bài nộp và phần GỘP THEO ĐÁP ÁN — chỗ cô
 * nhìn một phát là thấy cả lớp sai chung ở đâu. Câu cũ thu gọn bên dưới.
 */
export default function BangHoiNhanh({ id, link, moCua }: { id: string; link: string; moCua: boolean }) {
  const router = useRouter();
  const [cau, setCau] = useState<Cau[] | null>(null);
  const [soO, setSoO] = useState(1);
  const [dapAn, setDapAn] = useState<string[]>([""]);
  const [dangGui, setDangGui] = useState(false);
  const [loi, setLoi] = useState<string | null>(null);
  const [anTen, setAnTen] = useState(false);
  const [daChep, setDaChep] = useState(false);
  const [mo, setMo] = useState<string | null>(null);

  const tai = useCallback(async () => {
    try {
      const res = await fetch(`/api/hoi-nhanh/${id}`, { cache: "no-store" });
      if (res.ok) setCau(((await res.json()) as { cau: Cau[] }).cau);
    } catch {
      /* mạng chập chờn: lần hỏi sau sẽ lấy lại đủ */
    }
  }, [id]);

  useEffect(() => {
    void tai();
    if (!moCua) return;
    const t = setInterval(tai, HOI_LAI_MS);
    return () => clearInterval(t);
  }, [tai, moCua]);

  const doiSoO = (n: number) => {
    const k = Math.max(1, Math.min(10, n));
    setSoO(k);
    setDapAn((d) => Array.from({ length: k }, (_, i) => d[i] ?? ""));
  };

  const gui = async (body: object) => {
    setDangGui(true);
    setLoi(null);
    try {
      const res = await fetch(`/api/hoi-nhanh/${id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const p = (await res.json().catch(() => null)) as { error?: string } | null;
        setLoi(p?.error ?? "Không gửi được. Thử lại.");
        return false;
      }
      await tai();
      return true;
    } catch {
      setLoi("Không kết nối được máy chủ.");
      return false;
    } finally {
      setDangGui(false);
    }
  };

  const cauTiep = async () => {
    if (await gui({ action: "tiep", slots: soO, dapAn })) setDapAn(Array.from({ length: soO }, () => ""));
  };

  const ketThuc = async () => {
    if (!window.confirm("Kết thúc buổi hỏi? Học sinh sẽ không vào được link này nữa.")) return;
    // Khoá câu trước rồi mới đóng link: bài tự nộp của các em vẫn rơi vào ân
    // hạn của câu vừa khoá.
    await gui({ action: "khoa" });
    await fetch(`/api/bai-giao/${id}`, { method: "DELETE" });
    router.refresh();
  };

  const chep = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setDaChep(true);
      setTimeout(() => setDaChep(false), 1500);
    } catch {
      (document.getElementById("link-hoi-nhanh") as HTMLInputElement | null)?.select();
    }
  };

  const hienTai = cau?.[0] ?? null;
  const cauCu = cau?.slice(1) ?? [];

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center gap-2">
        <span
          className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${
            moCua ? "bg-[#E3F4E8] text-[#157F3D]" : "bg-black/[0.05] text-[#1A1A1A]/45"
          }`}
        >
          {moCua ? "Đang mở" : "Đã kết thúc"}
        </span>
        <input
          id="link-hoi-nhanh"
          readOnly
          value={link}
          onFocus={(e) => e.currentTarget.select()}
          className="flex-1 min-w-0 rounded-lg border border-black/10 bg-[#FBFBF9] px-3 py-2 font-mono text-xs"
        />
        <button
          type="button"
          onClick={chep}
          className="rounded-lg bg-[#14532D] hover:bg-[#052E16] px-4 py-2 text-xs font-bold text-white cursor-pointer"
        >
          {daChep ? "Đã chép ✓" : "Chép link"}
        </button>
        {moCua && (
          <button
            type="button"
            onClick={ketThuc}
            className="rounded-lg border border-black/10 px-4 py-2 text-xs font-bold text-[#1A1A1A]/60 hover:text-[#C62828] hover:border-[#C62828]/40 cursor-pointer"
          >
            Kết thúc buổi
          </button>
        )}
      </div>

      {moCua && (
        <section className="rounded-2xl border border-black/10 bg-white p-5">
          <h2 className="text-sm font-bold text-[#1A1A1A] mb-3">
            Câu {(hienTai?.seq ?? 0) + 1} — chuẩn bị rồi bấm Câu tiếp
          </h2>
          <div className="flex flex-wrap items-center gap-3 mb-3">
            <span className="text-xs font-bold text-[#1A1A1A]/50">Số ô</span>
            <div className="flex items-center rounded-full border border-black/10">
              <button
                type="button"
                aria-label="Bớt một ô"
                onClick={() => doiSoO(soO - 1)}
                className="h-9 w-9 rounded-full text-lg font-bold text-[#1A1A1A]/60 hover:bg-black/5 cursor-pointer"
              >
                −
              </button>
              <span className="w-6 text-center text-sm font-bold tabular-nums">{soO}</span>
              <button
                type="button"
                aria-label="Thêm một ô"
                onClick={() => doiSoO(soO + 1)}
                className="h-9 w-9 rounded-full text-lg font-bold text-[#1A1A1A]/60 hover:bg-black/5 cursor-pointer"
              >
                +
              </button>
            </div>
          </div>
          <p className="text-xs text-[#1A1A1A]/50 mb-2">
            Đáp án đúng <span className="text-[#1A1A1A]/35">— để trống thì chỉ gom câu trả lời. Nhiều đáp án
            ngăn bằng “/”.</span>
          </p>
          <div className="grid gap-2 sm:grid-cols-2 mb-4">
            {dapAn.map((v, i) => (
              <label key={i} className="flex items-center gap-2">
                <span className="w-6 text-xs font-bold text-[#1A1A1A]/40 tabular-nums">Ô{i + 1}</span>
                <input
                  value={v}
                  onChange={(e) => setDapAn((d) => d.map((x, j) => (j === i ? e.target.value : x)))}
                  onKeyDown={(e) => e.key === "Enter" && !dangGui && void cauTiep()}
                  placeholder="(không chấm)"
                  className="flex-1 min-w-0 rounded-lg border border-black/10 px-3 py-2 text-sm"
                />
              </label>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={cauTiep}
              disabled={dangGui}
              className="rounded-full bg-[#14532D] hover:bg-[#052E16] disabled:opacity-50 px-6 py-2.5 text-sm font-bold text-white cursor-pointer"
            >
              ＋ Câu tiếp
            </button>
            {hienTai && !hienTai.locked && (
              <button
                type="button"
                onClick={() => gui({ action: "khoa" })}
                disabled={dangGui}
                className="rounded-full border border-black/10 px-5 py-2.5 text-sm font-bold text-[#1A1A1A]/70 hover:border-[#14532D]/40 cursor-pointer"
              >
                Khoá câu {hienTai.seq}
              </button>
            )}
          </div>
          {hienTai && !hienTai.locked && (
            <p className="mt-2 text-[11px] text-[#1A1A1A]/45">
              Đẩy câu mới hay khoá câu này thì bài của các em đang gõ dở tự nộp.
            </p>
          )}
          {loi && <p className="mt-3 text-sm text-[#C62828]">{loi}</p>}
        </section>
      )}

      {cau === null ? (
        <p className="text-sm text-[#1A1A1A]/45">Đang tải…</p>
      ) : !hienTai ? (
        <p className="text-sm text-[#1A1A1A]/50">
          Chưa có câu nào. Gửi link cho lớp, hỏi miệng, rồi bấm <b>Câu tiếp</b> — các em đang mở link thấy ô điền ngay.
        </p>
      ) : (
        <>
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-[#1A1A1A]">Câu đang xem</h2>
            <label className="flex items-center gap-2 text-xs text-[#1A1A1A]/60 cursor-pointer">
              <input
                type="checkbox"
                checked={anTen}
                onChange={(e) => setAnTen(e.target.checked)}
                className="accent-[#14532D] cursor-pointer"
              />
              Ẩn tên (khi chiếu lên màn hình)
            </label>
          </div>
          <KhungCau cau={hienTai} anTen={anTen} />
        </>
      )}

      {cauCu.length > 0 && (
        <section className="flex flex-col gap-2">
          <h2 className="text-sm font-bold text-[#1A1A1A]/60">Câu trước</h2>
          {cauCu.map((c) => (
            <div key={c.id} className="rounded-xl border border-black/10 bg-white">
              <button
                type="button"
                onClick={() => setMo((m) => (m === c.id ? null : c.id))}
                aria-expanded={mo === c.id}
                className="flex w-full items-center gap-3 px-4 py-3 text-left text-sm cursor-pointer"
              >
                <b>Câu {c.seq}</b>
                <span className="text-[#1A1A1A]/50">
                  {c.traLoi.length} bài nộp · {c.slots} ô{tiLeDung(c)}
                </span>
                <span className="ml-auto text-[#1A1A1A]/40">{mo === c.id ? "▴" : "▾"}</span>
              </button>
              {mo === c.id && (
                <div className="border-t border-black/5 p-4">
                  <KhungCau cau={c} anTen={anTen} />
                </div>
              )}
            </div>
          ))}
        </section>
      )}
    </div>
  );
}

function tiLeDung(c: Cau): string {
  const cham = c.traLoi.flatMap((t) => t.dung).filter((d) => d !== null);
  if (cham.length === 0) return "";
  return ` · ${Math.round((cham.filter(Boolean).length / cham.length) * 100)}% ô đúng`;
}

/** Bài nộp của một câu + gộp theo đáp án từng ô. */
function KhungCau({ cau, anTen }: { cau: Cau; anTen: boolean }) {
  const o = Array.from({ length: cau.slots }, (_, i) => i);
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <b>Câu {cau.seq}</b>
        <span
          className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
            cau.locked ? "bg-black/[0.05] text-[#1A1A1A]/50" : "bg-[#E3F4E8] text-[#157F3D]"
          }`}
        >
          {cau.locked ? "Đã khoá" : "Đang mở"}
        </span>
        <span className="text-[#1A1A1A]/50">{cau.traLoi.length} bài nộp</span>
        {cau.dapAn && (
          <span className="text-xs text-[#1A1A1A]/50">
            · Đáp án: {cau.dapAn.map((d, i) => `Ô${i + 1} ${d ?? "—"}`).join(" · ")}
          </span>
        )}
      </div>

      {o.map((i) => {
        const dem = new Map<string, { n: number; dung: boolean | null }>();
        for (const t of cau.traLoi) {
          const v = (t.answers[i] ?? "").trim();
          if (!v) continue;
          const k = v.toLowerCase();
          const cu = dem.get(k);
          dem.set(k, { n: (cu?.n ?? 0) + 1, dung: t.dung[i] });
        }
        const ds = [...dem.entries()].sort((a, b) => b[1].n - a[1].n);
        if (ds.length === 0) return null;
        return (
          <div key={i} className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="font-bold text-[#1A1A1A]/50 mr-1">Gộp Ô{i + 1}:</span>
            {ds.map(([k, { n, dung }]) => (
              <span
                key={k}
                className={`rounded-full px-2.5 py-1 font-semibold ${
                  dung === true
                    ? "bg-[#E3F4E8] text-[#157F3D]"
                    : dung === false
                      ? "bg-[#FDECEC] text-[#C62828]"
                      : "bg-black/[0.05] text-[#1A1A1A]/70"
                }`}
              >
                {k} ×{n}
              </span>
            ))}
          </div>
        );
      })}

      {cau.traLoi.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-[#1A1A1A]/45">
                <th className="py-1.5 pr-3 font-semibold">Học sinh</th>
                {o.map((i) => (
                  <th key={i} className="py-1.5 pr-3 font-semibold">
                    Ô{i + 1}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {cau.traLoi.map((t, n) => (
                <tr key={n} className="border-t border-black/5">
                  <td className="py-2 pr-3 font-semibold">
                    {anTen ? `Học sinh ${n + 1}` : t.name}
                    {t.auto && <span className="ml-1.5 text-[10px] font-normal text-[#1A1A1A]/40">tự nộp</span>}
                  </td>
                  {o.map((i) => (
                    <td key={i} className="py-2 pr-3">
                      {t.answers[i]?.trim() ? (
                        <span
                          className={
                            t.dung[i] === true ? "text-[#157F3D]" : t.dung[i] === false ? "text-[#C62828]" : ""
                          }
                        >
                          {t.answers[i]} {t.dung[i] === true ? "✓" : t.dung[i] === false ? "✗" : ""}
                        </span>
                      ) : (
                        <span className="text-[#1A1A1A]/30">—</span>
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
