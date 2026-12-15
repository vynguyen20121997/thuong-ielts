import { baiDuocGiaoCho, listAttemptsByStudent } from "@thuong-ielts/db";
import { tyLeNop } from "@thuong-ielts/db/src/tyLeNop";
import Link from "next/link";

import { BandGanNhat, DanhSachViec, TieuDe, Trong } from "../../components/manh";
import { xepViec } from "../../domain/viecCanLam";
import { WEB_URL, batBuocHocVien } from "../../lib/phien";

/*
  Trang mở ra để biết HÔM NAY làm gì: việc đang chờ đứng trước, kết quả sau.
  Band đi qua `listAttemptsByStudent` để tôn trọng buổi cô đang che điểm.
*/
export default async function TongQuan() {
  const hv = await batBuocHocVien("/");
  const [bai, luot] = await Promise.all([
    baiDuocGiaoCho(hv.id),
    listAttemptsByStudent(hv.id, 100),
  ]);
  const viec = xepViec(bai);
  const canLam = viec.filter((v) => v.trangThai === "can-lam");
  const quaHan = viec.filter((v) => v.trangThai === "qua-han").length;
  const nop = tyLeNop(viec);

  return (
    <>
      <h1 className="text-2xl font-bold text-ink sm:text-3xl">Chào {hv.ten}</h1>
      <p className="mt-1.5 text-sm text-ink/70">
        {canLam.length
          ? `Bạn có ${canLam.length} bài cô giao đang chờ làm.`
          : "Không còn bài nào cô giao đang chờ."}
      </p>

      <dl className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        <So nhan="Cần làm" so={String(canLam.length)} phu="bài đang mở" />
        <So nhan="Quá hạn" so={String(quaHan)} phu="bài chưa nộp" />
        <So
          nhan="Đã nộp"
          so={nop.tong ? `${nop.daNop}/${nop.tong}` : "—"}
          phu={nop.tong ? "bài đã nộp hoặc tới hạn" : "chưa có bài tới hạn"}
        />
        <So
          nhan="Mục tiêu"
          so={hv.mucTieu?.toFixed(1) ?? "—"}
          phu={hv.mucTieu ? "band Overall" : "chưa đặt, vào Hồ sơ để đặt"}
        />
      </dl>

      <section className="mt-9">
        <div className="flex items-baseline justify-between gap-3">
          <TieuDe>Việc cần làm</TieuDe>
          {viec.length > 0 && (
            <Link href="/bai-tap" className="py-2 text-sm font-semibold text-brand hover:underline">
              Xem tất cả bài
            </Link>
          )}
        </div>
        {canLam.length ? (
          <DanhSachViec viec={canLam.slice(0, 5)} webUrl={WEB_URL} />
        ) : (
          <Trong>
            {viec.length
              ? "Bạn đã làm hết bài đang mở. "
              : "Chưa có bài nào giao cho lớp của bạn. Bài cô giao sẽ hiện ở đây kèm hạn nộp. "}
            <a href={`${WEB_URL}/phong-luyen-tap`} className="font-bold text-brand underline">
              Tự luyện một đề
            </a>
          </Trong>
        )}
      </section>

      <section className="mt-9">
        <TieuDe>Band gần nhất</TieuDe>
        <BandGanNhat luot={luot} />
      </section>
    </>
  );
}

function So({ nhan, so, phu }: { nhan: string; so: string; phu: string }) {
  return (
    <div className="rounded-2xl border border-black/5 bg-white px-4 py-3.5">
      <dt className="text-sm font-semibold text-ink/70">{nhan}</dt>
      <dd>
        <span className="mt-1 block font-mono text-2xl font-bold text-brand">{so}</span>
        <span className="text-xs text-ink/65">{phu}</span>
      </dd>
    </div>
  );
}
