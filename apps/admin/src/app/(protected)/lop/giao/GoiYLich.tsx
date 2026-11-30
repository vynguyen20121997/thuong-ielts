"use client";

import { useCallback, useEffect, useState } from "react";

interface Buoi {
  ten: string;
  batDau: string;
}
type Lich =
  | { trangThai: "ok"; email: string | null; buoi: Buoi[] }
  | { trangThai: "chua-noi" | "het-han" | "chua-cau-hinh" | "loi" };

const KHOA = "goi-y-lich-v1";
const SONG_MS = 30 * 60_000;

/**
 * Gợi ý tên buổi học từ Google Calendar của cô.
 *
 * Lịch được giữ ở localStorage 30 phút: mở trang Giao bài vài lần trong một
 * buổi dạy không phải chờ Google mỗi lần. Chỉ là tên + giờ sự kiện, và chỉ
 * nằm trên máy cô. Bấm "Làm mới" là bỏ bản giữ.
 *
 * Thứ tự: buổi HÔM NAY gần giờ hiện tại nhất đứng đầu — cô thường giao bài
 * ngay trong buổi đang dạy — rồi tới các buổi sắp tới.
 */
export default function GoiYLich({ chon }: { chon: (ten: string) => void }) {
  const [lich, setLich] = useState<Lich | null>(null);

  const tai = useCallback(async (boQuaBanGiu: boolean) => {
    if (!boQuaBanGiu) {
      try {
        const giu = JSON.parse(localStorage.getItem(KHOA) ?? "null") as { luc: number; lich: Lich } | null;
        if (giu && Date.now() - giu.luc < SONG_MS) {
          setLich(giu.lich);
          return;
        }
      } catch {
        /* localStorage bị chặn hoặc hỏng: hỏi server */
      }
    }
    try {
      const res = await fetch("/api/google/lich", { cache: "no-store" });
      const moi = (await res.json()) as Lich;
      setLich(moi);
      try {
        if (moi.trangThai === "ok") localStorage.setItem(KHOA, JSON.stringify({ luc: Date.now(), lich: moi }));
        else localStorage.removeItem(KHOA);
      } catch {
        /* không giữ được thì thôi */
      }
    } catch {
      setLich({ trangThai: "loi" });
    }
  }, []);

  useEffect(() => {
    // Vừa kết nối xong (Google trả về `?google=ok`) thì bỏ bản giữ cũ.
    const vuaNoi = new URLSearchParams(location.search).get("google") === "ok";
    void tai(vuaNoi);
  }, [tai]);

  const ngat = async () => {
    if (!window.confirm("Ngắt kết nối Google Calendar? Trang này sẽ thôi gợi ý tên lớp từ lịch.")) return;
    await fetch("/api/google/lich", { method: "DELETE" });
    try {
      localStorage.removeItem(KHOA);
    } catch {
      /* bỏ qua */
    }
    setLich({ trangThai: "chua-noi" });
  };

  if (!lich || lich.trangThai === "chua-cau-hinh") return null;

  if (lich.trangThai !== "ok") {
    return (
      <p className="-mt-2 mb-4 text-xs text-[#1A1A1A]/55">
        {lich.trangThai === "het-han"
          ? "Kết nối Google Calendar đã hết hạn. "
          : lich.trangThai === "loi"
            ? "Chưa đọc được lịch lúc này. "
            : "Gợi ý tên lớp từ lịch dạy? "}
        <a href="/api/google/ket-noi" className="font-bold text-[#14532D] underline">
          {lich.trangThai === "loi" ? "Kết nối lại" : "Kết nối Google Calendar"}
        </a>
      </p>
    );
  }

  const bayGio = Date.now();
  const homNay = new Date().toDateString();
  const daThay = new Set<string>();
  const ds = [...lich.buoi]
    .map((b) => ({ ...b, t: new Date(b.batDau).getTime() }))
    .filter((b) => !Number.isNaN(b.t))
    .sort((a, b) => {
      const aNay = new Date(a.t).toDateString() === homNay;
      const bNay = new Date(b.t).toDateString() === homNay;
      if (aNay !== bNay) return aNay ? -1 : 1;
      return aNay ? Math.abs(a.t - bayGio) - Math.abs(b.t - bayGio) : a.t - b.t;
    })
    .filter((b) => b.t > bayGio - 24 * 3600_000 || new Date(b.t).toDateString() === homNay)
    .filter((b) => (daThay.has(b.ten.toLowerCase()) ? false : (daThay.add(b.ten.toLowerCase()), true)))
    .slice(0, 8);

  const nhanGio = (t: number) => {
    const d = new Date(t);
    const gio = d.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" });
    return d.toDateString() === homNay ? `hôm nay ${gio}` : `${d.toLocaleDateString("vi-VN", { weekday: "short", day: "numeric", month: "numeric" })} ${gio}`;
  };

  return (
    <div className="-mt-2 mb-4">
      {ds.length === 0 ? (
        <p className="text-xs text-[#1A1A1A]/50">Lịch tuần này không có buổi nào để gợi ý.</p>
      ) : (
        <div className="flex flex-wrap gap-1.5">
          {ds.map((b) => (
            <button
              key={`${b.ten}-${b.t}`}
              type="button"
              onClick={() => chon(b.ten)}
              className="rounded-full border border-black/10 bg-white px-3 py-1.5 text-xs text-[#1A1A1A]/80 hover:border-[#14532D]/50 hover:bg-[#E3F4E8] cursor-pointer transition-colors"
            >
              <span className="font-semibold">{b.ten}</span>
              <span className="ml-1.5 text-[#1A1A1A]/45">{nhanGio(b.t)}</span>
            </button>
          ))}
        </div>
      )}
      <p className="mt-1.5 text-[11px] text-[#1A1A1A]/40">
        Từ Google Calendar{lich.email ? ` (${lich.email})` : ""} ·{" "}
        <button type="button" onClick={() => tai(true)} className="underline cursor-pointer hover:text-[#14532D]">
          Làm mới
        </button>{" "}
        ·{" "}
        <button type="button" onClick={ngat} className="underline cursor-pointer hover:text-[#C62828]">
          Ngắt kết nối
        </button>
      </p>
    </div>
  );
}
