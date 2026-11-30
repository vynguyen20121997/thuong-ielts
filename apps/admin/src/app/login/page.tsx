"use client";

import { useState, FormEvent } from "react";
import { useRouter } from "next/navigation";

export default function AdminLoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  // Đăng nhập xong mà chưa nối Google Calendar: HỎI cô, không tự đẩy sang Google.
  const [hoiGoogle, setHoiGoogle] = useState(false);

  const vaoTrang = () => {
    router.push("/");
    router.refresh();
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);
    try {
      const res = await fetch("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error ?? "Đăng nhập thất bại");
        return;
      }
      const data = (await res.json().catch(() => ({}))) as { noiGoogle?: boolean };
      if (data.noiGoogle) {
        setHoiGoogle(true);
        return;
      }
      vaoTrang();
    } catch {
      setError("Không thể kết nối tới server");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (hoiGoogle) {
    return (
      <main className="min-h-screen flex items-center justify-center px-6">
        <section
          aria-labelledby="hoi-google"
          className="w-full max-w-sm bg-white border border-black/10 rounded-2xl shadow-sm p-8"
        >
          <h1 id="hoi-google" className="text-xl font-bold text-[#1A1A1A] mb-2">
            Kết nối Google Calendar?
          </h1>
          <p className="text-sm leading-relaxed text-[#1A1A1A]/65 mb-2">
            Khi giao bài, trang sẽ gợi ý tên buổi học lấy từ lịch dạy của cô — bấm một cái là điền xong.
          </p>
          <p className="text-xs leading-relaxed text-[#1A1A1A]/50 mb-6">
            Chỉ <b>xem</b> lịch, không bao giờ sửa. Chỉ đọc tên và giờ của buổi, không đọc mô tả hay khách mời.
            Ngắt kết nối lúc nào cũng được ở trang Giao bài.
          </p>
          <a
            href="/api/google/ket-noi"
            className="flex w-full items-center justify-center gap-2.5 rounded-xl bg-[#14532D] hover:bg-[#052E16] py-3 text-sm font-bold text-white transition-colors"
          >
            <svg width="16" height="16" viewBox="0 0 48 48" aria-hidden className="rounded-sm bg-white p-px">
              <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.7 13.3l7.9 6.1C12.5 13.6 17.8 9.5 24 9.5z" />
              <path fill="#4285F4" d="M46.1 24.6c0-1.6-.1-3.1-.4-4.6H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.4 5.7c4.3-4 6.9-9.9 6.9-17z" />
              <path fill="#FBBC05" d="M10.6 28.6c-.5-1.4-.8-3-.8-4.6s.3-3.2.8-4.6l-7.9-6.1C1 16.6 0 20.2 0 24s1 7.4 2.7 10.7l7.9-6.1z" />
              <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.4-5.7c-2.1 1.4-4.8 2.2-8.5 2.2-6.2 0-11.5-4.1-13.4-9.9l-7.9 6.1C6.6 42.6 14.6 48 24 48z" />
            </svg>
            Kết nối với Google
          </a>
          <button
            type="button"
            onClick={vaoTrang}
            className="mt-2 w-full rounded-xl py-3 text-sm font-bold text-[#1A1A1A]/60 hover:bg-black/[0.04] cursor-pointer transition-colors"
          >
            Để sau
          </button>
        </section>
      </main>
    );
  }

  return (
    <main className="min-h-screen flex items-center justify-center px-6">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-sm bg-white border border-black/10 rounded-2xl shadow-sm p-8"
      >
        <h1 className="text-2xl font-bold text-[#1A1A1A] mb-1">Admin</h1>
        <p className="text-sm text-[#1A1A1A]/60 mb-6">Thương Hồ's Class</p>

        <div className="mb-4">
          <label className="block text-xs font-bold uppercase tracking-wider text-[#1A1A1A]/60 mb-2">
            Tài khoản
          </label>
          <input
            type="text"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            autoComplete="username"
            required
            className="w-full px-4 py-2.5 rounded-xl border border-black/10 focus:border-[#14532D] focus:outline-none text-sm"
          />
        </div>

        <div className="mb-6">
          <label className="block text-xs font-bold uppercase tracking-wider text-[#1A1A1A]/60 mb-2">
            Mật khẩu
          </label>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
            required
            className="w-full px-4 py-2.5 rounded-xl border border-black/10 focus:border-[#14532D] focus:outline-none text-sm"
          />
        </div>

        {error && (
          <p className="text-xs text-red-600 mb-4" role="alert">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full py-3 bg-[#14532D] hover:bg-[#052E16] text-white font-bold text-sm rounded-xl transition-colors disabled:opacity-50 cursor-pointer"
        >
          {isSubmitting ? "Đang đăng nhập..." : "Đăng nhập"}
        </button>
      </form>
    </main>
  );
}
