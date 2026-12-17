"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";

/**
 * Gọi một route ghi rồi nạp lại trang. Trả `true` khi xong.
 *
 * Chốt chống bấm hai lần là REF: hai cú bấm trong cùng một nhịp đều đọc state
 * cũ trước khi React kịp vẽ lại nút.
 */
export function useGui() {
  const router = useRouter();
  const khoa = useRef(false);
  const [dangGui, setDangGui] = useState(false);
  const [loi, setLoi] = useState<string | null>(null);

  const gui = async (url: string, method: string, body?: unknown): Promise<boolean> => {
    if (khoa.current) return false;
    khoa.current = true;
    setDangGui(true);
    setLoi(null);
    try {
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      if (!res.ok) {
        const p = (await res.json().catch(() => null)) as { error?: string } | null;
        setLoi(p?.error ?? "Chưa lưu được. Cô thử lại nhé.");
        return false;
      }
      router.refresh();
      return true;
    } catch {
      setLoi("Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại.");
      return false;
    } finally {
      khoa.current = false;
      setDangGui(false);
    }
  };

  return { gui, dangGui, loi, setLoi };
}
