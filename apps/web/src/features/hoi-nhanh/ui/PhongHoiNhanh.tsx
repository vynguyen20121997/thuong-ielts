"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Check, Loader2, X } from "lucide-react";

interface Cau {
  id: string;
  seq: number;
  slots: number;
  locked: boolean;
}
interface TrangThai {
  ketThuc: boolean;
  cau: Cau | null;
  daNop?: string[] | null;
  ketQua?: (boolean | null)[] | null;
}

const HOI_LAI_MS = 2000;

/**
 * Phòng câu hỏi nhanh: cô hỏi miệng, em điền vào ô.
 *
 * Trang giữ nguyên suốt buổi và hỏi server mỗi 2 giây. Web chưa có kênh
 * realtime nào cho học sinh; chậm 2 giây không đáng kể khi cô đang nói, và
 * khỏi phải mở một cổng socket ra internet.
 *
 * TỰ NỘP: cô khoá câu, đẩy câu mới, hay kết thúc buổi mà em đang gõ dở thì
 * những gì đã gõ được nộp luôn — như lúc hết giờ ở bài thi. Bản nháp và cờ
 * "đang nộp" để trong REF chứ không trong state: lần hỏi server chạy trong
 * interval, đọc state ở đó là đọc bản cũ (xem bẫy "chốt chống bấm lặp" ở
 * CLAUDE.md).
 */
export default function PhongHoiNhanh({ token, tieuDe }: { token: string; tieuDe: string }) {
  const [tt, setTt] = useState<TrangThai | null>(null);
  const [nhap, setNhap] = useState<string[]>([]);
  const [loi, setLoi] = useState<string | null>(null);
  const [dangNop, setDangNop] = useState(false);

  const nhapRef = useRef<string[]>([]);
  nhapRef.current = nhap;
  /** Câu mà bản nháp hiện tại thuộc về, và câu đó đã nộp chưa. */
  const cauNhapRef = useRef<string | null>(null);
  const daNopRef = useRef<Set<string>>(new Set());
  const dangNopRef = useRef(false);
  const oDauRef = useRef<HTMLInputElement | null>(null);
  const tieuDeGoc = useRef<string>("");

  const nop = useCallback(
    async (questionId: string, answers: string[], auto: boolean) => {
      if (dangNopRef.current || daNopRef.current.has(questionId)) return;
      dangNopRef.current = true;
      setDangNop(true);
      setLoi(null);
      try {
        const res = await fetch(`/api/hoi-nhanh/${token}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ questionId, answers, auto }),
        });
        if (res.ok || res.status === 409) {
          // 409 = cô khoá trước khi bài tới: coi như xong câu đó, đừng thử mãi.
          daNopRef.current.add(questionId);
          if (!res.ok && !auto) setLoi("Cô đã khoá câu này trước khi bài tới.");
        } else {
          setLoi("Chưa gửi được. Bấm Nộp lại nhé.");
        }
      } catch {
        setLoi("Mất kết nối. Bấm Nộp lại nhé.");
      } finally {
        dangNopRef.current = false;
        setDangNop(false);
      }
    },
    [token],
  );

  const hoi = useCallback(async () => {
    let moi: TrangThai;
    try {
      const res = await fetch(`/api/hoi-nhanh/${token}`, { cache: "no-store" });
      if (!res.ok) return;
      moi = (await res.json()) as TrangThai;
    } catch {
      return; // mạng chập chờn: lần hỏi sau lấy lại đủ
    }

    // Bản nháp của câu đang gõ: cô đã khoá câu, đẩy câu mới, hay kết thúc buổi
    // mà em chưa nộp và đã gõ gì đó -> tự nộp.
    const cauNhap = cauNhapRef.current;
    const coChu = nhapRef.current.some((v) => v.trim());
    const cauNhapHet =
      cauNhap !== null && (moi.cau?.id !== cauNhap || moi.cau.locked || moi.ketThuc);
    if (cauNhap && cauNhapHet && coChu && !daNopRef.current.has(cauNhap)) {
      await nop(cauNhap, nhapRef.current, true);
    }

    if (moi.cau && moi.cau.id !== cauNhap) {
      cauNhapRef.current = moi.cau.id;
      if (moi.daNop) daNopRef.current.add(moi.cau.id);
      setNhap(moi.daNop ?? Array.from({ length: moi.cau.slots }, () => ""));
      // Câu mới tới: rung nhẹ trên điện thoại, và báo trên tab nếu em đang ở tab khác.
      if (cauNhap !== null && !moi.cau.locked && !moi.daNop) {
        try {
          navigator.vibrate?.(120);
        } catch {
          /* không có rung thì thôi */
        }
        if (document.hidden) document.title = `(1) Câu ${moi.cau.seq} — ${tieuDeGoc.current}`;
        setTimeout(() => oDauRef.current?.focus(), 50);
      }
    }
    if (moi.cau && moi.daNop) daNopRef.current.add(moi.cau.id);
    setTt(moi);
  }, [token, nop]);

  useEffect(() => {
    tieuDeGoc.current = document.title;
    const veTab = () => {
      if (!document.hidden) document.title = tieuDeGoc.current;
    };
    document.addEventListener("visibilitychange", veTab);
    return () => document.removeEventListener("visibilitychange", veTab);
  }, []);

  useEffect(() => {
    void hoi();
    if (tt?.ketThuc) return;
    const t = setInterval(hoi, HOI_LAI_MS);
    return () => clearInterval(t);
  }, [hoi, tt?.ketThuc]);

  const cau = tt?.cau ?? null;
  const daNop = !!tt?.daNop;
  const moNhap = !!cau && !cau.locked && !daNop && !tt?.ketThuc;

  const bamNop = async () => {
    if (!cau) return;
    await nop(cau.id, nhapRef.current, false);
    await hoi();
  };

  return (
    <div className="mx-auto w-full max-w-md">
      <p className="text-2xs font-bold uppercase tracking-wider text-brand/70">Câu hỏi nhanh</p>
      <h1 className="mt-1 text-2xl font-bold text-ink">{tieuDe}</h1>

      <div className="mt-6 rounded-3xl border border-black/10 bg-white p-5 shadow-sm" aria-live="polite">
        {tt === null ? (
          <p className="flex items-center gap-2 text-sm text-ink/60">
            <Loader2 size={16} className="animate-spin" aria-hidden /> Đang vào phòng…
          </p>
        ) : tt.ketThuc && !cau?.id ? (
          <p className="text-base text-ink/70">Buổi hỏi đã kết thúc. Cảm ơn em!</p>
        ) : !cau ? (
          <ChoCau chu="Nghe cô hỏi nhé — ô điền sẽ hiện ra ở đây." />
        ) : (
          <>
            <div className="mb-4 flex items-center justify-between">
              <span className="text-lg font-bold text-ink">Câu {cau.seq}</span>
              <span className="text-2xs font-semibold text-ink/55">
                {cau.slots} ô{cau.locked && !tt.ketThuc ? " · cô đã khoá" : ""}
              </span>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (moNhap) void bamNop();
              }}
              className="flex flex-col gap-3"
            >
              {nhap.map((v, i) => {
                const kq = tt.ketQua?.[i];
                return (
                  <label key={`${cau.id}-${i}`} className="flex items-center gap-3">
                    <span className="w-5 text-right text-sm font-bold text-ink/45 tabular-nums">{i + 1}</span>
                    <span className="relative flex-1">
                      <input
                        ref={i === 0 ? oDauRef : undefined}
                        value={v}
                        disabled={!moNhap}
                        autoComplete="off"
                        autoCapitalize="none"
                        spellCheck={false}
                        aria-label={`Ô ${i + 1}`}
                        onChange={(e) => setNhap((d) => d.map((x, j) => (j === i ? e.target.value : x)))}
                        onKeyDown={(e) => {
                          // Enter ở ô giữa thì sang ô kế, ở ô cuối thì nộp.
                          if (e.key === "Enter" && i < nhap.length - 1) {
                            e.preventDefault();
                            (e.currentTarget.form?.elements[i + 1] as HTMLInputElement | undefined)?.focus();
                          }
                        }}
                        className={`h-12 w-full rounded-xl border bg-white px-4 pr-10 text-base text-ink transition-colors focus:outline-none focus:border-brand/60 disabled:bg-mist disabled:text-ink/70 ${
                          kq === true ? "border-leaf" : kq === false ? "border-red-300" : "border-black/15"
                        }`}
                      />
                      {kq === true && (
                        <Check size={18} className="absolute right-3 top-1/2 -translate-y-1/2 text-brand" aria-label="Đúng" />
                      )}
                      {kq === false && (
                        <X size={18} className="absolute right-3 top-1/2 -translate-y-1/2 text-red-600" aria-label="Sai" />
                      )}
                    </span>
                  </label>
                );
              })}

              {moNhap ? (
                <button
                  type="submit"
                  disabled={dangNop}
                  className="mt-2 h-12 rounded-full bg-brand text-base font-bold text-white transition-colors hover:bg-brand-deep disabled:cursor-wait disabled:opacity-60"
                >
                  {dangNop ? "Đang gửi…" : "Nộp"}
                </button>
              ) : daNop ? (
                <p className="mt-2 flex items-center gap-2 rounded-xl bg-sage px-4 py-3 text-sm font-semibold text-brand">
                  <Check size={16} aria-hidden /> Đã gửi cho cô
                  {!tt.ketThuc && <span className="font-normal text-ink/60">— chờ câu tiếp theo</span>}
                </p>
              ) : tt.ketThuc ? (
                <p className="mt-2 text-sm text-ink/60">Buổi hỏi đã kết thúc. Cảm ơn em!</p>
              ) : (
                <ChoCau chu="Cô đã khoá câu này — chờ câu tiếp theo nhé." />
              )}
              {loi && <p className="text-sm text-red-700">{loi}</p>}
            </form>
          </>
        )}
      </div>
    </div>
  );
}

function ChoCau({ chu }: { chu: string }) {
  return (
    <p className="flex items-center gap-3 py-2 text-sm text-ink/65">
      <span className="relative flex h-2.5 w-2.5" aria-hidden>
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-leaf opacity-75 motion-reduce:animate-none" />
        <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-brand" />
      </span>
      {chu}
    </p>
  );
}
