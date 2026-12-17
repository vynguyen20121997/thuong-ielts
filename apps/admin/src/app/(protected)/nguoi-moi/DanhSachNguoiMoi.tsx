import Link from "next/link";

import type { Diem, LuotChuaYeuCau, NguoiMoi, NhomNguoiMoi } from "../../../lib/nguoiMoiKieu";
import NutKhongHoc from "./NutKhongHoc";
import { docLuc, docZalo } from "./hienThi";

const NHOM: { id: NhomNguoiMoi; ten: string; moTa: string }[] = [
  { id: "cho-gui", ten: "Chờ gửi lộ trình", moTa: "Xin trước đứng trước." },
  { id: "hoc-thu", ten: "Đang học thử", moTa: "Bạn vừa nộp bài gần đây nhất đứng đầu: đó là người đáng nhắn trước." },
  { id: "da-dang-ky", ten: "Đã đăng ký", moTa: "Đã ở một lớp, mọi chặng đều mở." },
  { id: "khong-hoc", ten: "Không học", moTa: "Tự quay lại nhóm chờ nếu bạn ấy xin lộ trình lần nữa." },
];

/** Nhóm nào rỗng thì ẩn, trừ nhóm chờ: "không ai đang chờ" là điều cô cần đọc được. */
export default function DanhSachNguoiMoi({
  nguoi,
  chuaYeuCau,
}: {
  nguoi: NguoiMoi[];
  chuaYeuCau: LuotChuaYeuCau[];
}) {
  return (
    <div className="flex flex-col gap-10">
      {NHOM.map((n) => {
        const ds = nguoi.filter((x) => x.nhom === n.id);
        if (n.id === "hoc-thu") ds.sort((a, b) => (b.nopLanCuoi ?? "").localeCompare(a.nopLanCuoi ?? ""));
        if (ds.length === 0 && n.id !== "cho-gui") return null;
        return (
          <Nhom key={n.id} ten={n.ten} so={ds.length} moTa={ds.length ? n.moTa : undefined}>
            {ds.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-black/15 px-5 py-8 text-center text-sm text-[#1A1A1A]/70">
                Không có ai đang chờ. Bạn nào làm xong bài kiểm tra nền và xin lộ trình sẽ hiện ở đây.
              </p>
            ) : (
              <ul className="flex flex-col gap-2.5">
                {ds.map((x) => (
                  <Dong key={x.studentId} x={x} />
                ))}
              </ul>
            )}
          </Nhom>
        );
      })}

      {chuaYeuCau.length > 0 && (
        <Nhom
          ten="Làm test nhưng chưa yêu cầu"
          so={chuaYeuCau.length}
          moTa="Trong 90 ngày qua. Số điện thoại chỉ hiện khi bạn ấy đồng ý để cô liên hệ."
        >
          <ul className="divide-y divide-black/5 rounded-2xl border border-black/10 bg-white px-5">
            {chuaYeuCau.map((x) => (
              <li key={x.id} className="flex flex-wrap items-baseline gap-x-5 gap-y-1 py-3.5 text-sm">
                <span className="mr-auto min-w-0">
                  <b className="text-[#1A1A1A]">{x.ten}</b>
                  <span className="block break-words text-xs text-[#1A1A1A]/65">
                    {x.phone ?? "Chưa có số liên hệ"} · làm lúc {docLuc(x.submittedAt)}
                  </span>
                </span>
                <BaDiem diem={x.diem} />
              </li>
            ))}
          </ul>
        </Nhom>
      )}
    </div>
  );
}

function Nhom({ ten, so, moTa, children }: { ten: string; so: number; moTa?: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="text-lg font-bold text-[#1A1A1A]">
        {ten} <span className="font-mono text-sm text-[#1A1A1A]/60">{so}</span>
      </h2>
      {moTa && <p className="mt-0.5 text-sm text-[#1A1A1A]/65">{moTa}</p>}
      <div className="mt-3">{children}</div>
    </section>
  );
}

export function BaDiem({ diem }: { diem: Diem }) {
  return (
    <span className="text-xs text-[#1A1A1A]/65">
      Nghe <b className="font-mono text-[#1A1A1A]">{diem.Listening}/20</b> · Đọc{" "}
      <b className="font-mono text-[#1A1A1A]">{diem.Reading}/13</b> · Ngữ pháp{" "}
      <b className="font-mono text-[#1A1A1A]">{diem.Grammar}/20</b>
    </span>
  );
}

const O = "flex flex-wrap items-center gap-x-5 gap-y-3 rounded-2xl border border-black/10 bg-white px-5 py-4";

function Dong({ x }: { x: NguoiMoi }) {
  if (!x.cuaToi) {
    return (
      <li className={O}>
        <span className="mr-auto text-sm">
          <b className="text-[#1A1A1A]">{x.ten}</b>
          <span className="block text-xs text-[#1A1A1A]/65">{x.coGui} đã gửi lộ trình</span>
        </span>
        {x.nhom === "khong-hoc" && <NutKhongHoc studentId={x.studentId} dangDanhDau />}
      </li>
    );
  }
  return (
    <li className={O}>
      <div className="mr-auto min-w-0">
        <b className="text-[#1A1A1A]">{x.ten}</b>
        {x.testLai && (
          <span className="ml-2 whitespace-nowrap rounded-full bg-[#FEF3C7] px-2 py-0.5 text-xs font-bold text-[#92400E]">
            Vừa làm lại bài test
          </span>
        )}
        <p className="mt-0.5 text-xs leading-relaxed text-[#1A1A1A]/70">
          {[x.target && `Mục tiêu ${x.target}`, x.kyThi, x.zalo && `Zalo ${docZalo(x.zalo)}`].filter(Boolean).join(" · ")}
        </p>
        {x.sentAt ? (
          <p className="mt-0.5 text-xs text-[#1A1A1A]/70">
            Đã nộp{" "}
            <b className="font-mono text-[#1A1A1A]">
              {x.daNop}/{x.tongBai}
            </b>{" "}
            bài{x.nopLanCuoi ? ` · lần cuối ${docLuc(x.nopLanCuoi)}` : " · chưa nộp bài nào"}
          </p>
        ) : (
          <>
            {x.diem && <BaDiem diem={x.diem} />}
            {x.yeu.length > 0 && <p className="text-xs text-[#1A1A1A]/65">Yếu nhất: {x.yeu.join("; ")}</p>}
          </>
        )}
      </div>
      {x.nhom === "khong-hoc" && <NutKhongHoc studentId={x.studentId} dangDanhDau />}
      <Link
        href={`/nguoi-moi/${x.studentId}`}
        className={`inline-flex min-h-11 items-center rounded-full px-5 text-sm font-bold ${
          x.nhom === "cho-gui"
            ? "bg-[#14532D] text-white hover:bg-[#052E16]"
            : "border border-black/15 text-[#1A1A1A] hover:border-[#14532D]"
        }`}
      >
        {x.nhom === "cho-gui" ? "Xem & gửi" : x.sentAt ? "Xem bài đã làm" : "Xem"}
      </Link>
    </li>
  );
}
