"use client";

import { useEffect, useState } from "react";

import {
  HAN_MAC_DINH_NGAY,
  TOI_DA_BAI_LUC_GUI,
  TOI_DA_LOI_NHAN,
  type Chang,
  type DanhMucDe,
} from "../../../../lib/nguoiMoiKieu";
import { hanMacDinh } from "../hienThi";
import { useGui } from "../useGui";
import ChonBai, { deDau, guiBai, type BaiChon } from "./ChonBai";

type ChangSoan = Omit<Chang, "steps"> & { buoc: string; bo: boolean };
type BaiSoan = BaiChon & { ma: number };

const O = "w-full rounded-xl border border-black/15 bg-white px-3 py-2.5 text-sm leading-relaxed text-[#1A1A1A]";
const NHAN = "mb-1 block text-xs font-bold text-[#1A1A1A]/65";
const NUT_PHU =
  "min-h-11 cursor-pointer rounded-full border border-black/15 px-4 text-sm font-bold text-[#1A1A1A]/80 hover:border-black/40";

/**
 * Soạn rồi gửi lộ trình; gửi rồi thì sửa chữ.
 *
 * Không lưu nháp ở server, nên rời trang khi còn chữ chưa lưu thì hỏi lại.
 */
export default function SoanLoTrinh({
  studentId,
  daGui,
  message,
  chang,
  changCoBai,
  de,
}: {
  studentId: string;
  daGui: boolean;
  message: string;
  chang: Chang[];
  /** Chặng đã có bài giao thì không bỏ được nữa. */
  changCoBai: string[];
  de: DanhMucDe;
}) {
  const { gui, dangGui, loi, setLoi } = useGui();
  const [loiNhan, setLoiNhan] = useState(message);
  const [ds, setDs] = useState<ChangSoan[]>(() =>
    chang.map(({ steps, ...c }) => ({ ...c, buoc: steps.join("\n"), bo: false })),
  );
  const [bai, setBai] = useState<BaiSoan[]>([]);
  const [chuaLuu, setChuaLuu] = useState(false);
  const [daLuu, setDaLuu] = useState(false);

  useHoiTruocKhiRoi(chuaLuu);

  const doi = (viec: () => void) => {
    viec();
    setChuaLuu(true);
    setDaLuu(false);
    setLoi(null);
  };
  const suaChang = (id: string, moi: Partial<ChangSoan>) =>
    doi(() => setDs((x) => x.map((c) => (c.id === id ? { ...c, ...moi } : c))));
  const themBai = () =>
    doi(() =>
      setBai((x) => [
        ...x,
        {
          ma: Math.max(0, ...x.map((y) => y.ma)) + 1,
          skill: "reading",
          target: deDau(de, "reading"),
          han: hanMacDinh(HAN_MAC_DINH_NGAY),
        },
      ]),
    );

  const giu = ds.filter((c) => !c.bo);

  const luu = async () => {
    const phases = giu.map(({ id, title, skills, months, aim, buoc, checkpoint }) => ({
      id, title, skills, months, aim, checkpoint, steps: buoc.split("\n"),
    }));
    const url = `/api/nguoi-moi/${studentId}`;
    const ok = daGui
      ? await gui(url, "PATCH", { message: loiNhan, phases })
      : await gui(url, "POST", { message: loiNhan, phases, bai: bai.map(guiBai) });
    if (!ok) return;
    setDs(giu);
    setChuaLuu(false);
    setDaLuu(true);
    if (!daGui) window.scrollTo({ top: 0 });
  };

  const thieu =
    !daGui && bai.length === 0
      ? "Chọn ít nhất một bài tập cho chặng đầu thì mới gửi được."
      : bai.some((b) => !b.target || !b.han)
        ? "Có bài chưa chọn đề hoặc chưa có hạn nộp."
        : null;

  return (
    <section className="mt-8">
      <h2 className="text-xl font-bold text-[#1A1A1A]">{daGui ? "Sửa lộ trình" : "Lộ trình"}</h2>
      <p className="mt-1 text-sm leading-relaxed text-[#1A1A1A]/70">
        {daGui
          ? "Lưu xong là bạn ấy thấy bản mới."
          : "Máy soạn sẵn từ bài test và mục tiêu, cô sửa chỗ nào cần sửa. Người học thử chỉ đọc được chặng đầu; các chặng sau chỉ hiện tên, số tháng và kỹ năng."}
      </p>

      <label className="mt-4 block">
        <span className={NHAN}>Lời nhắn của cô (không bắt buộc)</span>
        <textarea
          value={loiNhan}
          maxLength={TOI_DA_LOI_NHAN}
          rows={3}
          onChange={(e) => doi(() => setLoiNhan(e.target.value))}
          className={O}
        />
        <span className="mt-1 block text-right font-mono text-xs text-[#1A1A1A]/60">
          {loiNhan.length}/{TOI_DA_LOI_NHAN}
        </span>
      </label>

      <ol className="mt-2 flex flex-col gap-4">
        {ds.map((c) => {
          if (c.bo) {
            return (
              <li
                key={c.id}
                className="flex flex-wrap items-center gap-3 rounded-2xl border border-dashed border-black/15 px-5 py-3 text-sm text-[#1A1A1A]/70"
              >
                <span className="mr-auto">Đã bỏ chặng “{c.title}”</span>
                <button type="button" className={NUT_PHU} onClick={() => suaChang(c.id, { bo: false })}>
                  Lấy lại
                </button>
              </li>
            );
          }
          const so = giu.indexOf(c) + 1;
          const boDuoc = giu.length > 1 && !(daGui && (so === 1 || changCoBai.includes(c.id)));
          return (
            <li key={c.id} className="rounded-2xl border border-black/10 bg-white px-5 py-4">
              <div className="flex flex-wrap items-center gap-3">
                <h3 className="mr-auto font-bold text-[#14532D]">
                  Chặng {so}
                  {so === 1 && <span className="font-medium text-[#1A1A1A]/65"> · học thử</span>}
                </h3>
                {boDuoc && (
                  <button type="button" className={NUT_PHU} onClick={() => suaChang(c.id, { bo: true })}>
                    Bỏ chặng này
                  </button>
                )}
              </div>
              <div className="mt-2 grid gap-3 sm:grid-cols-[minmax(0,1fr)_7rem]">
                <label>
                  <span className={NHAN}>Tên chặng</span>
                  <input className={O} maxLength={120} value={c.title} onChange={(e) => suaChang(c.id, { title: e.target.value })} />
                </label>
                <label>
                  <span className={NHAN}>Số tháng</span>
                  <input
                    className={O}
                    type="number"
                    min={1}
                    max={24}
                    value={c.months || ""}
                    onChange={(e) => suaChang(c.id, { months: Number(e.target.value) })}
                  />
                </label>
              </div>
              <label className="mt-3 block">
                <span className={NHAN}>Mục tiêu</span>
                <textarea className={O} rows={3} maxLength={1000} value={c.aim} onChange={(e) => suaChang(c.id, { aim: e.target.value })} />
              </label>
              <label className="mt-3 block">
                <span className={NHAN}>Các bước, mỗi dòng một bước</span>
                <textarea className={O} rows={7} value={c.buoc} onChange={(e) => suaChang(c.id, { buoc: e.target.value })} />
              </label>
              <label className="mt-3 block">
                <span className={NHAN}>Qua chặng khi</span>
                <textarea className={O} rows={3} maxLength={1000} value={c.checkpoint} onChange={(e) => suaChang(c.id, { checkpoint: e.target.value })} />
              </label>

              {!daGui && so === 1 && (
                <div className="mt-5 border-t border-black/5 pt-4">
                  <h4 className="font-bold text-[#1A1A1A]">Bài tập học thử</h4>
                  <p className="mt-0.5 text-sm text-[#1A1A1A]/70">Chỉ bạn ấy mở được. Quá hạn thì bài tự đóng.</p>
                  <ul className="mt-3 flex flex-col gap-4">
                    {bai.map((b, i) => (
                      <li key={b.ma} className="rounded-xl bg-[#F7F8F6] p-4">
                        <ChonBai
                          de={de}
                          bai={b}
                          doi={(moi) => doi(() => setBai((x) => x.map((y) => (y.ma === b.ma ? { ...moi, ma: b.ma } : y))))}
                        />
                        <button
                          type="button"
                          aria-label={`Bỏ bài ${i + 1}`}
                          className="mt-2 min-h-11 cursor-pointer text-sm font-bold text-[#1A1A1A]/70 underline"
                          onClick={() => doi(() => setBai((x) => x.filter((y) => y.ma !== b.ma)))}
                        >
                          Bỏ bài này
                        </button>
                      </li>
                    ))}
                  </ul>
                  {bai.length < TOI_DA_BAI_LUC_GUI && (
                    <button type="button" className={`${NUT_PHU} mt-3`} onClick={themBai}>
                      Thêm bài
                    </button>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ol>

      <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2">
        <button
          type="button"
          onClick={luu}
          // Gửi lần đầu xong thì khoá luôn tới khi trang nạp lại bản đã lưu.
          disabled={dangGui || thieu !== null || daLuu || (daGui && !chuaLuu)}
          className="min-h-12 cursor-pointer rounded-full bg-[#14532D] px-6 text-sm font-bold text-white hover:bg-[#052E16] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {dangGui ? (daGui ? "Đang lưu…" : "Đang gửi…") : daGui ? "Lưu thay đổi" : "Gửi lộ trình"}
        </button>
        {thieu && <p className="text-sm text-[#1A1A1A]/70">{thieu}</p>}
        {daLuu && (
          <p role="status" className="text-sm font-bold text-[#14532D]">
            {daGui ? "Đã lưu." : "Đã gửi."}
          </p>
        )}
      </div>
      {loi && (
        <p role="alert" className="mt-3 text-sm text-[#C62828]">
          {loi}
        </p>
      )}
    </section>
  );
}

/**
 * Đóng tab thì có `beforeunload`; còn bấm mục khác trên thanh bên là điều hướng
 * trong trang, `beforeunload` không chạy — phải tự chặn cú bấm vào liên kết.
 */
function useHoiTruocKhiRoi(bat: boolean) {
  useEffect(() => {
    if (!bat) return;
    const roi = (e: BeforeUnloadEvent) => e.preventDefault();
    const bam = (e: MouseEvent) => {
      const a = (e.target as Element).closest("a[href]");
      if (!a || a.getAttribute("target") === "_blank" || e.ctrlKey || e.metaKey || e.shiftKey) return;
      if (!confirm("Lộ trình đang sửa chưa được lưu. Rời trang là mất phần vừa sửa.")) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    window.addEventListener("beforeunload", roi);
    document.addEventListener("click", bam, true);
    return () => {
      window.removeEventListener("beforeunload", roi);
      document.removeEventListener("click", bam, true);
    };
  }, [bat]);
}
