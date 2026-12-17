"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { getSession } from "next-auth/react";
import { ArrowRight, Check, Loader2 } from "lucide-react";

import { normalizePhone } from "../../account/domain/types";

const VE_LAI = "/kiem-tra-nen-tang-ielts?nhan=1";

/**
 * Khối cuối trang kết quả: gửi bài cho cô Thương để nhận lộ trình riêng.
 *
 * Chỉ hỏi đăng nhập SAU khi bấm — trước bài test và trước điểm số thì không
 * đòi gì thêm. Đăng nhập xong quay lại với `?nhan=1`, lúc đó mở sẵn ô Zalo.
 */
export default function NhanLoTrinh({
  token,
  phone,
  daGui,
  moSan,
  onDaGui,
}: {
  token: string;
  phone: string;
  daGui: boolean;
  moSan: boolean;
  onDaGui: () => void;
}) {
  const [mo, setMo] = useState(moSan);
  const [zalo, setZalo] = useState(phone);
  const [suaSo, setSuaSo] = useState(false);
  const [soDaGui, setSoDaGui] = useState("");
  const [loi, setLoi] = useState("");
  const [dangChay, setDangChay] = useState(false);
  // Ref chứ không phải state: hai cú bấm cùng nhịp đều đọc state cũ là false.
  const khoa = useRef(false);
  const o = useRef<HTMLInputElement>(null);
  const khung = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!moSan) return;
    // Trang kéo về đầu mỗi khi đổi màn; đợi qua nhịp đó rồi mới kéo xuống đây.
    const id = setTimeout(() => khung.current?.scrollIntoView({ block: "center" }), 120);
    return () => clearTimeout(id);
  }, [moSan]);

  const chay = async (viec: () => Promise<void>) => {
    if (khoa.current) return;
    khoa.current = true;
    setDangChay(true);
    setLoi("");
    try {
      await viec();
    } catch {
      setLoi("Chưa gửi được. Kiểm tra kết nối rồi thử lại.");
    } finally {
      khoa.current = false;
      setDangChay(false);
    }
  };
  const dangNhap = () => window.location.assign(`/dang-nhap?next=${encodeURIComponent(VE_LAI)}`);

  const batDau = () =>
    chay(async () => {
      if (!(await getSession())?.user) return dangNhap();
      setMo(true);
      setTimeout(() => o.current?.focus(), 0);
    });

  const gui = (e: React.FormEvent) => {
    e.preventDefault();
    if (!normalizePhone(zalo)) {
      setLoi("Số Zalo không hợp lệ. Nhập số di động, ví dụ 0912 345 678.");
      o.current?.focus();
      return;
    }
    void chay(async () => {
      const res = await fetch("/api/diagnostic/nhan-lo-trinh", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ zalo }),
      });
      if (res.ok) {
        setSoDaGui(zalo.trim());
        setSuaSo(false);
        return onDaGui();
      }
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      // Phiên hết hạn giữa chừng: đăng nhập lại rồi về đúng chỗ này.
      if (res.status === 401 && !(await getSession())?.user) return dangNhap();
      setLoi(body.error ?? "Chưa gửi được. Thử lại sau ít phút.");
    });
  };

  return (
    <div ref={khung} className="print:hidden mt-10 border-t border-brand/15 pt-8">
      {daGui && !suaSo ? (
        <div role="status">
          <h2 className="flex items-center gap-2 text-xl font-bold text-brand">
            <Check size={20} aria-hidden="true" /> Cô Thương đã nhận được bài của bạn
          </h2>
          <p className="mt-3 max-w-2xl text-ink/70">
            Cô sẽ xem kết quả, soạn lộ trình riêng rồi nhắn bạn qua Zalo. Lộ trình và bài tập hiện
            ở Góc học viên khi cô gửi.
          </p>
          {soDaGui && (
            <p className="mt-3 text-ink/70">
              Số Zalo đã gửi: <b className="text-ink">{soDaGui}</b>
            </p>
          )}
          <div className="mt-5 flex flex-wrap gap-3">
            <Link href="/goc-hoc-vien" prefetch={false} className="diag-primary">
              Mở Góc học viên
            </Link>
            <button
              type="button"
              className="diag-secondary"
              onClick={() => {
                setMo(true);
                setSuaSo(true);
                setTimeout(() => o.current?.focus(), 0);
              }}
            >
              Sửa số Zalo
            </button>
          </div>
        </div>
      ) : (
        <>
          <h2 className="text-xl font-bold text-brand">
            {suaSo ? "Sửa số Zalo" : "Nhận lộ trình riêng từ cô Thương"}
          </h2>
          <p className="mt-3 max-w-2xl text-ink/70">
            {suaSo
              ? "Cô Thương sẽ nhắn vào số mới. Yêu cầu của bạn vẫn giữ nguyên."
              : "Cô xem bài bạn vừa làm, soạn lộ trình chi tiết cho riêng bạn kèm bài tập học thử chặng đầu, rồi nhắn bạn qua Zalo."}
          </p>
          {mo ? (
            <form onSubmit={gui} className="mt-5 max-w-md" noValidate>
              <label htmlFor="so-zalo" className="block text-sm font-semibold">
                Số Zalo của bạn
              </label>
              <input
                ref={o}
                id="so-zalo"
                className="diag-input mt-2"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                placeholder="0912 345 678"
                value={zalo}
                onChange={(e) => setZalo(e.target.value)}
                aria-invalid={!!loi}
                aria-describedby={loi ? "loi-zalo" : undefined}
              />
              <button className="diag-primary mt-4" disabled={dangChay}>
                {dangChay && <Loader2 size={16} className="animate-spin" aria-hidden="true" />}
                {dangChay ? "Đang gửi…" : suaSo ? "Lưu số mới" : "Gửi cho cô Thương"}
              </button>
            </form>
          ) : (
            <div className="mt-5 flex flex-wrap gap-3">
              <button type="button" className="diag-primary" onClick={batDau} disabled={dangChay}>
                Nhận lộ trình từ cô Thương <ArrowRight size={16} aria-hidden="true" />
              </button>
              <Link href="/tu-van" className="diag-secondary">
                Đăng ký tư vấn
              </Link>
            </div>
          )}
          {loi && (
            <p id="loi-zalo" role="alert" className="mt-3 text-sm font-semibold text-red-700">
              {loi}
            </p>
          )}
        </>
      )}
    </div>
  );
}
