import { baiDuocGiaoCho } from "@thuong-ielts/db";
import type { Metadata } from "next";

import { DanhSachViec, TieuDe, Trong } from "../../../components/manh";
import { xepViec, type TrangThai } from "../../../domain/viecCanLam";
import { WEB_URL, batBuocHocVien } from "../../../lib/phien";

export const metadata: Metadata = { title: "Bài cô giao" };

const NHOM: { trangThai: TrangThai; ten: string }[] = [
  { trangThai: "can-lam", ten: "Cần làm" },
  { trangThai: "qua-han", ten: "Quá hạn, chưa nộp" },
  { trangThai: "da-nop", ten: "Đã nộp" },
];

export default async function BaiTap() {
  const hv = await batBuocHocVien("/bai-tap");
  const viec = xepViec(await baiDuocGiaoCho(hv.id));

  return (
    <>
      <h1 className="mb-6 text-2xl font-bold text-ink sm:text-3xl">Bài cô giao</h1>
      {viec.length === 0 && (
        <Trong>Chưa có bài nào giao cho lớp của bạn. Bài cô giao sẽ hiện ở đây kèm hạn nộp.</Trong>
      )}
      {NHOM.map((n) => {
        const ds = viec.filter((v) => v.trangThai === n.trangThai);
        return (
          ds.length > 0 && (
            <section key={n.trangThai} className="mb-9">
              <TieuDe>
                {n.ten} ({ds.length})
              </TieuDe>
              <DanhSachViec viec={ds} webUrl={WEB_URL} />
            </section>
          )
        );
      })}
    </>
  );
}
