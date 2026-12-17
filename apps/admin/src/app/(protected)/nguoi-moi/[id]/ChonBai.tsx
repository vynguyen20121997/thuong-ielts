"use client";

import type { DanhMucDe, DeChon } from "../../../../lib/nguoiMoiKieu";

export interface BaiChon {
  skill: "reading" | "listening" | "writing";
  target: string;
  /** Giá trị của ô datetime-local, giờ máy của cô. */
  han: string;
}

const KY_NANG = [
  ["reading", "Reading"],
  ["listening", "Listening"],
  ["writing", "Writing"],
] as const;

export const deDau = (de: DanhMucDe, skill: BaiChon["skill"]) =>
  (skill === "reading" ? (de.noiBo[0] ?? de.reading[0]) : de[skill][0])?.target ?? "";

export const guiBai = (b: BaiChon) => ({
  skill: b.skill,
  target: b.target,
  // datetime-local không mang múi giờ; đổi sang ISO ngay tại máy cô.
  hanNop: b.han ? new Date(b.han).toISOString() : "",
});

const O = "w-full min-h-11 rounded-xl border border-black/15 bg-white px-3 text-sm";
const NHAN = "mb-1 block text-xs font-bold text-[#1A1A1A]/65";

/** Một bài tập: kỹ năng, đề, hạn nộp. */
export default function ChonBai({ de, bai, doi }: { de: DanhMucDe; bai: BaiChon; doi: (b: BaiChon) => void }) {
  const chon = (ds: DeChon[]) =>
    ds.map((d) => (
      <option key={d.target} value={d.target}>
        {d.title}
      </option>
    ));
  return (
    <div className="grid gap-3 sm:grid-cols-[8rem_minmax(0,1fr)_13rem]">
      <label>
        <span className={NHAN}>Kỹ năng</span>
        <select
          className={O}
          value={bai.skill}
          onChange={(e) => {
            const skill = e.target.value as BaiChon["skill"];
            doi({ ...bai, skill, target: deDau(de, skill) });
          }}
        >
          {KY_NANG.map(([v, chu]) => (
            <option key={v} value={v}>
              {chu}
            </option>
          ))}
        </select>
      </label>
      <label className="min-w-0">
        <span className={NHAN}>Đề</span>
        <select className={O} value={bai.target} onChange={(e) => doi({ ...bai, target: e.target.value })}>
          {bai.skill === "reading" ? (
            <>
              {de.noiBo.length > 0 && <optgroup label="Đề nội bộ của cô">{chon(de.noiBo)}</optgroup>}
              <optgroup label="Kho đề Reading">{chon(de.reading)}</optgroup>
            </>
          ) : de[bai.skill].length === 0 ? (
            <option value="">{bai.skill === "writing" ? "Chưa có đề Writing nội bộ" : "Chưa có đề"}</option>
          ) : (
            chon(de[bai.skill])
          )}
        </select>
      </label>
      <label className="min-w-0">
        <span className={NHAN}>Hạn nộp</span>
        <input type="datetime-local" className={O} value={bai.han} onChange={(e) => doi({ ...bai, han: e.target.value })} />
      </label>
    </div>
  );
}
