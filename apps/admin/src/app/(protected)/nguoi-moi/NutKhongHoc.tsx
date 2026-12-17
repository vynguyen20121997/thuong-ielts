"use client";

import { useGui } from "./useGui";

export default function NutKhongHoc({ studentId, dangDanhDau }: { studentId: string; dangDanhDau: boolean }) {
  const { gui, dangGui, loi } = useGui();
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <button
        type="button"
        disabled={dangGui}
        onClick={() => gui(`/api/nguoi-moi/${studentId}/khong-hoc`, dangDanhDau ? "DELETE" : "PUT")}
        className="min-h-11 cursor-pointer rounded-full border border-black/15 px-4 text-sm font-bold text-[#1A1A1A]/80 hover:border-black/40 disabled:cursor-wait disabled:opacity-50"
      >
        {dangGui ? "Đang lưu…" : dangDanhDau ? "Bỏ dấu không học" : "Đánh dấu không học"}
      </button>
      {loi && <span role="alert" className="text-sm text-[#C62828]">{loi}</span>}
    </span>
  );
}
