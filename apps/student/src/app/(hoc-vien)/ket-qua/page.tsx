import { listAttemptsByStudent } from "@thuong-ielts/db";
import { TEN_DANG_CAU } from "@thuong-ielts/db/src/dangCau";
import type { Metadata } from "next";

import { BandGanNhat, KY_NANG, TieuDe, Trong, ngayVN } from "../../../components/manh";
import { SO_CAU_TOI_THIEU, dangHaySai } from "../../../domain/viecCanLam";
import { batBuocHocVien } from "../../../lib/phien";
import { thongKeDangCau } from "../../../lib/thongKeDangCau";

export const metadata: Metadata = { title: "Kết quả" };

export default async function KetQua() {
  const hv = await batBuocHocVien("/ket-qua");
  const [luot, thongKe] = await Promise.all([
    listAttemptsByStudent(hv.id, 100),
    thongKeDangCau(hv.id),
  ]);
  const dangYeu = dangHaySai(thongKe);

  return (
    <>
      <h1 className="mb-6 text-2xl font-bold text-ink sm:text-3xl">Kết quả</h1>

      <section>
        <TieuDe>Band gần nhất</TieuDe>
        <BandGanNhat luot={luot} />
      </section>

      <section className="mt-9">
        <TieuDe>Dạng câu hay sai</TieuDe>
        {dangYeu.length === 0 ? (
          <Trong>
            Chưa đủ dữ liệu. Mỗi dạng câu cần ít nhất {SO_CAU_TOI_THIEU} câu đã làm thì tỷ lệ mới
            đáng tin.
          </Trong>
        ) : (
          <ul className="flex flex-col gap-4 rounded-2xl border border-black/5 bg-white px-5 py-5">
            {dangYeu.map((d) => {
              const pt = Math.round(d.tyLe * 100);
              return (
                <li key={`${d.skill}-${d.type}`}>
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3 text-sm">
                    <span className="font-bold text-ink">
                      {TEN_DANG_CAU[d.type as keyof typeof TEN_DANG_CAU] ?? d.type}{" "}
                      <span className="text-xs font-medium text-ink/65">· {KY_NANG[d.skill]}</span>
                    </span>
                    <span className="font-mono text-xs text-ink/75">
                      {`đúng ${d.dung}/${d.tong} câu · ${pt}%`}
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-mist" aria-hidden>
                    <div
                      className={`h-full rounded-full ${pt < 50 ? "bg-warn" : "bg-brand"}`}
                      style={{ width: `${pt}%` }}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        <p className="mt-3 text-xs leading-relaxed text-ink/65">
          Chỉ tính lần đầu bạn làm mỗi bài. Buổi cô chưa mở kết quả chưa được tính.
        </p>
      </section>

      <section className="mt-9">
        <TieuDe>Bài đã làm</TieuDe>
        {luot.length === 0 ? (
          <Trong>Chưa có bài Reading hay Listening nào.</Trong>
        ) : (
          <ul className="divide-y divide-black/5 rounded-2xl border border-black/5 bg-white">
            {luot.map((l) => (
              <li key={l.id} className="flex items-center gap-4 px-4 py-3.5">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-ink">{l.title}</p>
                  <p className="mt-0.5 text-xs text-ink/65">
                    {KY_NANG[l.skill]} · {ngayVN(l.submittedAt)} ·{" "}
                    {Math.max(1, Math.round(l.elapsedSeconds / 60))} phút
                  </p>
                </div>
                {l.correct === null ? (
                  <span className="text-xs font-semibold text-ink/65">Chờ cô mở điểm</span>
                ) : (
                  <span className="text-right">
                    <span className="block font-mono text-sm font-bold text-ink">
                      {l.correct}/{l.total}
                    </span>
                    {l.band !== null && (
                      <span className="text-xs text-ink/65">band {l.band.toFixed(1)}</span>
                    )}
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
