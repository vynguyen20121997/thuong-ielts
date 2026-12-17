"use client";

import { useRef, useState } from "react";

/** Tin để cô tự gửi qua Zalo. Trang này không tự nhắn cho ai. */
export default function TinNhan({ ten, zalo, link }: { ten: string; zalo: string | null; link: string | null }) {
  const o = useRef<HTMLTextAreaElement>(null);
  const [daChep, setDaChep] = useState(false);
  if (!link) {
    return (
      <p role="alert" className="mt-6 rounded-2xl border border-[#B45309]/30 bg-white px-5 py-4 text-sm text-[#1A1A1A]">
        Lộ trình đã gửi và bạn ấy xem được trong Góc học viên. Chưa soạn được tin nhắn kèm link vì trang này thiếu địa
        chỉ Góc học viên (<code>NEXT_PUBLIC_STUDENT_URL</code>). Nhờ người quản trị thêm rồi cập nhật lại trang.
      </p>
    );
  }
  const tin = `Chào ${ten}, cô đã xem bài test và soạn lộ trình riêng cho em. Em vào đây xem và làm thử chặng đầu nhé: ${link}`;

  const chep = async () => {
    try {
      await navigator.clipboard.writeText(tin);
      setDaChep(true);
      setTimeout(() => setDaChep(false), 2500);
    } catch {
      // Trình duyệt chặn clipboard: chọn sẵn chữ để cô bấm Ctrl+C.
      o.current?.select();
    }
  };

  return (
    <section className="mt-6 rounded-2xl bg-[#E3F4E8] px-5 py-4">
      <h2 className="font-bold text-[#14532D]">Nhắn cho bạn ấy qua Zalo</h2>
      <textarea
        ref={o}
        readOnly
        aria-label="Tin nhắn soạn sẵn"
        value={tin}
        rows={4}
        className="mt-2 w-full resize-none rounded-xl border border-[#14532D]/15 bg-white px-3 py-2.5 text-sm leading-relaxed text-[#1A1A1A]"
      />
      <div className="mt-2 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={chep}
          className="min-h-11 cursor-pointer rounded-full bg-[#14532D] px-5 text-sm font-bold text-white hover:bg-[#052E16]"
        >
          <span aria-live="polite">{daChep ? "Đã chép" : "Chép tin"}</span>
        </button>
        {zalo && (
          <a
            href={`https://zalo.me/${zalo.replace(/\D/g, "")}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-11 items-center rounded-full border border-[#14532D]/30 bg-white px-5 text-sm font-bold text-[#14532D] hover:border-[#14532D]"
          >
            Mở Zalo
          </a>
        )}
      </div>
    </section>
  );
}
