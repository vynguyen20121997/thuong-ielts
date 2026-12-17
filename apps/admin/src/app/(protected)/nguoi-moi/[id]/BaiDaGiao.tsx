"use client";

import Link from "next/link";
import { useState } from "react";

import { HAN_MAC_DINH_NGAY, type BaiLoTrinh, type Chang, type DanhMucDe } from "../../../../lib/nguoiMoiKieu";
import { choODatGio, docLuc, hanMacDinh } from "../hienThi";
import { useGui } from "../useGui";
import ChonBai, { deDau, guiBai, type BaiChon } from "./ChonBai";

const KY_NANG: Record<string, string> = { reading: "Reading", listening: "Listening", writing: "Writing" };
const NUT =
  "min-h-11 cursor-pointer rounded-full border border-black/15 px-4 text-sm font-bold text-[#1A1A1A]/80 hover:border-black/40 disabled:cursor-wait disabled:opacity-50";
const NUT_CHINH =
  "min-h-11 cursor-pointer rounded-full bg-[#14532D] px-5 text-sm font-bold text-white hover:bg-[#052E16] disabled:cursor-wait disabled:opacity-50";

/** Bài của lộ trình theo từng chặng: nộp chưa, được mấy điểm, dời hạn, thêm bài. */
export default function BaiDaGiao({
  studentId,
  chang,
  bai,
  de,
  dangOLop,
}: {
  studentId: string;
  chang: Chang[];
  bai: BaiLoTrinh[];
  de: DanhMucDe;
  dangOLop: boolean;
}) {
  return (
    <section className="mt-8">
      <h2 className="text-xl font-bold text-[#1A1A1A]">Bài tập</h2>
      <div className="mt-3 flex flex-col gap-4">
        {chang.map((c, i) => {
          const cua = bai.filter((b) => b.phaseId === c.id);
          const mo = i === 0 || dangOLop;
          // Chặng khoá mà chưa có bài thì không có gì để nói.
          if (!mo && cua.length === 0) return null;
          return (
            <div key={c.id} className="rounded-2xl border border-black/10 bg-white px-5 py-4">
              <h3 className="font-bold text-[#1A1A1A]">
                Chặng {i + 1}: {c.title}
              </h3>
              {!mo && <p className="mt-0.5 text-sm text-[#1A1A1A]/65">Đang khoá vì bạn ấy không ở lớp nào.</p>}
              {cua.length > 0 && (
                <ul className="mt-2 divide-y divide-black/5">
                  {cua.map((b) => (
                    <MotBai key={b.id} studentId={studentId} b={b} />
                  ))}
                </ul>
              )}
              {mo && <ThemBai studentId={studentId} phaseId={c.id} de={de} />}
            </div>
          );
        })}
      </div>
      {!dangOLop && chang.length > 1 && (
        <p className="mt-3 text-sm text-[#1A1A1A]/65">
          Các chặng sau mở khi bạn ấy vào lớp. Lúc đó cô giao bài cho từng chặng ở đây.
        </p>
      )}
    </section>
  );
}

function MotBai({ studentId, b }: { studentId: string; b: BaiLoTrinh }) {
  const { gui, dangGui, loi } = useGui();
  const [han, setHan] = useState<string | null>(null);
  const trangThai = b.nopLuc
    ? `Đã nộp ${docLuc(b.nopLuc)}`
    : b.conMo
      ? `Chưa nộp · hạn ${b.hanNop ? docLuc(b.hanNop) : "không có"}`
      : "Đã đóng, chưa nộp";

  return (
    <li className="py-3">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <div className="mr-auto min-w-0 text-sm">
          <b className="text-[#1A1A1A]">{b.title}</b>
          <span className={`block text-xs ${!b.nopLuc && !b.conMo ? "font-bold text-[#B45309]" : "text-[#1A1A1A]/70"}`}>
            {KY_NANG[b.skill] ?? b.skill} · {trangThai}
          </span>
        </div>
        {b.nopLuc && b.skill === "writing" && (
          <Link
            href={`/lop/giao/${b.id}`}
            className="inline-flex min-h-11 items-center text-sm font-bold text-[#14532D] underline"
          >
            Đọc bài viết
          </Link>
        )}
        {b.dung !== null && (
          <span className="font-mono text-sm font-bold text-[#14532D]">
            {b.dung}/{b.tong}
            {b.band !== null && ` · band ${b.band.toFixed(1)}`}
          </span>
        )}
        {!b.nopLuc && han === null && (
          <button
            type="button"
            className={NUT}
            onClick={() => setHan(b.hanNop && b.conMo ? choODatGio(new Date(b.hanNop)) : hanMacDinh(HAN_MAC_DINH_NGAY))}
          >
            {b.conMo ? "Dời hạn" : "Mở lại"}
          </button>
        )}
        {!b.nopLuc && b.conMo && han === null && (
          <button
            type="button"
            className={NUT}
            disabled={dangGui}
            onClick={() =>
              confirm(`Đóng bài “${b.title}”? Bạn ấy không làm được nữa cho tới khi cô mở lại.`) &&
              gui(`/api/bai-giao/${b.id}`, "DELETE")
            }
          >
            Đóng bài
          </button>
        )}
      </div>
      {han !== null && (
        <div className="mt-2 flex flex-wrap items-end gap-2">
          <label>
            <span className="mb-1 block text-xs font-bold text-[#1A1A1A]/65">Hạn mới</span>
            <input
              type="datetime-local"
              value={han}
              onChange={(e) => setHan(e.target.value)}
              className="min-h-11 rounded-xl border border-black/15 px-3 text-sm"
            />
          </label>
          <button
            type="button"
            className={NUT_CHINH}
            disabled={dangGui || !han}
            onClick={async () => {
              const ok = await gui(`/api/nguoi-moi/${studentId}/bai`, "PATCH", {
                assignmentId: b.id,
                hanNop: new Date(han).toISOString(),
              });
              if (ok) setHan(null);
            }}
          >
            {dangGui ? "Đang lưu…" : "Lưu hạn"}
          </button>
          <button type="button" className={NUT} onClick={() => setHan(null)}>
            Thôi
          </button>
        </div>
      )}
      {loi && (
        <p role="alert" className="mt-2 text-sm text-[#C62828]">
          {loi}
        </p>
      )}
    </li>
  );
}

function ThemBai({ studentId, phaseId, de }: { studentId: string; phaseId: string; de: DanhMucDe }) {
  const { gui, dangGui, loi } = useGui();
  const [bai, setBai] = useState<BaiChon | null>(null);
  if (!bai) {
    return (
      <button
        type="button"
        className={`${NUT} mt-3`}
        onClick={() => setBai({ skill: "reading", target: deDau(de, "reading"), han: hanMacDinh(HAN_MAC_DINH_NGAY) })}
      >
        Thêm bài
      </button>
    );
  }
  return (
    <div className="mt-3 rounded-xl bg-[#F7F8F6] p-4">
      <ChonBai de={de} bai={bai} doi={setBai} />
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          className={NUT_CHINH}
          disabled={dangGui || !bai.target || !bai.han}
          onClick={async () => {
            if (await gui(`/api/nguoi-moi/${studentId}/bai`, "POST", { phaseId, ...guiBai(bai) })) setBai(null);
          }}
        >
          {dangGui ? "Đang giao…" : "Giao bài này"}
        </button>
        <button type="button" className={NUT} onClick={() => setBai(null)}>
          Thôi
        </button>
      </div>
      {loi && (
        <p role="alert" className="mt-2 text-sm text-[#C62828]">
          {loi}
        </p>
      )}
    </div>
  );
}
