import { baiDuocGiaoCho, loTrinhCuaEm, yeuCauCuaEm } from "@thuong-ielts/db";
import { ZALO_CO_THUONG } from "@thuong-ielts/db/src/lienHe";
import type { ChangChoEm } from "@thuong-ielts/db/src/loTrinhKieu";
import { Lock } from "lucide-react";
import type { Metadata } from "next";

import { DanhSachViec, Trong, ngayVN } from "../../../components/manh";
import { xepViec, type Viec } from "../../../domain/viecCanLam";
import { WEB_URL, batBuocHocVien } from "../../../lib/phien";

export const metadata: Metadata = { title: "Lộ trình" };

const NUT = "inline-flex min-h-12 items-center rounded-full px-6 text-sm font-bold transition-colors";

/*
  Lộ trình cô gửi riêng cho em, kèm bài của từng chặng.

  `loTrinhCuaEm` đã cắt nội dung chặng khoá từ trong DB ra; trang này không
  được tự đi đọc `guide_paths`, kẻo nội dung ấy lọt xuống trong dữ liệu RSC.
*/
export default async function LoTrinh() {
  const hv = await batBuocHocVien("/lo-trinh");
  const lt = await loTrinhCuaEm(hv.id);

  if (!lt) {
    const daXin = await yeuCauCuaEm(hv.id);
    return (
      <>
        <h1 className="mb-6 text-2xl font-bold text-ink sm:text-3xl">Lộ trình</h1>
        {daXin ? (
          <Trong>
            <b className="block text-base text-ink">Cô đang xem kết quả của bạn</b>
            Bạn gửi yêu cầu ngày {ngayVN(new Date(daXin.requestedAt))}. Khi cô gửi lộ trình, nó sẽ hiện ở đây và cô
            nhắn bạn qua Zalo.
          </Trong>
        ) : (
          <Trong>
            <b className="block text-base text-ink">Bạn chưa có lộ trình riêng</b>
            Làm bài kiểm tra nền, rồi bấm nhận lộ trình ở trang kết quả. Cô Thương sẽ xem bài và soạn cho riêng bạn.
            <span className="mt-4 block">
              <a href={`${WEB_URL}/kiem-tra-nen-tang-ielts`} className={`${NUT} bg-brand text-white hover:bg-brand-deep`}>
                Làm bài kiểm tra nền
              </a>
            </span>
          </Trong>
        )}
      </>
    );
  }

  const viec = xepViec(await baiDuocGiaoCho(hv.id));
  const conKhoa = lt.chang.some((c) => !c.mo);

  return (
    <>
      <h1 className="text-2xl font-bold text-ink sm:text-3xl">
        {/^\d/.test(lt.target) ? `Lộ trình tới IELTS ${lt.target}` : "Lộ trình của bạn"}
      </h1>
      <p className="mt-1.5 text-sm text-ink/70">Cô Thương gửi ngày {ngayVN(new Date(lt.sentAt))}</p>
      {lt.message && (
        <p className="mt-5 whitespace-pre-line break-words rounded-2xl bg-sage-2 px-5 py-4 text-sm leading-relaxed text-ink">
          {lt.message}
        </p>
      )}

      <ol className="mt-6 flex flex-col gap-4">
        {lt.chang.map((c, i) => (
          <Chang key={c.id} so={i + 1} c={c} viec={viec.filter((v) => v.phaseId === c.id)} />
        ))}
      </ol>

      <div className="mt-8 rounded-2xl bg-white px-5 py-5 sm:flex sm:items-center sm:gap-6">
        <p className="text-sm leading-relaxed text-ink/80 sm:mr-auto">
          {conKhoa
            ? "Muốn học tiếp các chặng sau, hay có chỗ nào chưa rõ, bạn nhắn cô Thương nhé."
            : "Có chỗ nào chưa rõ, bạn nhắn cô Thương nhé."}
        </p>
        <a
          href={`https://zalo.me/${ZALO_CO_THUONG}`}
          target="_blank"
          rel="noreferrer"
          className={`${NUT} mt-4 shrink-0 bg-brand text-white hover:bg-brand-deep sm:mt-0`}
        >
          Nhắn cô Thương qua Zalo
        </a>
      </div>
    </>
  );
}

function Chang({ so, c, viec }: { so: number; c: ChangChoEm; viec: Viec[] }) {
  const daNop = viec.filter((v) => v.trangThai === "da-nop").length;
  return (
    <li className={`rounded-2xl border px-5 py-5 ${c.mo ? "border-black/5 bg-white" : "border-dashed border-sage-3"}`}>
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <h2 className="mr-auto text-lg font-bold text-ink">
          <span className="font-mono text-brand">{so}.</span> {c.title}
        </h2>
        {c.mo ? (
          viec.length > 0 && (
            <span className="text-sm text-ink/70">
              Đã nộp{" "}
              <b className="font-mono text-brand">
                {daNop}/{viec.length}
              </b>{" "}
              bài
            </span>
          )
        ) : (
          <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink/70">
            <Lock size={15} aria-hidden />
            Mở khi đăng ký học
          </span>
        )}
      </div>
      <p className="mt-1 text-sm text-ink/70">
        {c.months} tháng · {c.skills.join(", ")}
      </p>

      {c.mo && (
        <div className="mt-4 flex flex-col gap-4 text-sm leading-relaxed text-ink/85">
          {c.aim && <p className="whitespace-pre-line break-words">{c.aim}</p>}
          {c.steps.length > 0 && (
            <ul className="flex list-disc flex-col gap-1.5 pl-5 marker:text-brand">
              {c.steps.map((s, i) => (
                <li key={i} className="break-words">
                  {s}
                </li>
              ))}
            </ul>
          )}
          {c.checkpoint && (
            <p className="whitespace-pre-line break-words">
              <b className="text-ink">Qua chặng khi:</b> {c.checkpoint}
            </p>
          )}
        </div>
      )}

      {/* Chặng đã khoá lại vẫn có thể còn bài em từng nộp: giữ làm lịch sử. */}
      {viec.length > 0 && (
        <div className="mt-4">
          <DanhSachViec viec={viec} webUrl={WEB_URL} />
        </div>
      )}
    </li>
  );
}
