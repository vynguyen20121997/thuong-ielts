import Link from "next/link";
import { notFound } from "next/navigation";

import { danhMucDe } from "../../../../lib/danhMucDe";
import { docNguoiMoi } from "../../../../lib/nguoiMoi";
import { teacherHienTai } from "../../../../lib/phien";
import { BaDiem } from "../DanhSachNguoiMoi";
import NutKhongHoc from "../NutKhongHoc";
import { docLuc, docZalo } from "../hienThi";
import BaiDaGiao from "./BaiDaGiao";
import SoanLoTrinh from "./SoanLoTrinh";
import TinNhan from "./TinNhan";

export const dynamic = "force-dynamic";

const GOC_HOC_VIEN = (process.env.NEXT_PUBLIC_STUDENT_URL ?? "http://localhost:2200").replace(/\/$/, "");
const NUT = "inline-flex min-h-11 items-center rounded-full border border-black/15 px-5 text-sm font-bold text-[#1A1A1A] hover:border-[#14532D]";

/** Một người mới: kết quả test, lộ trình cô soạn, và bài bạn ấy đã làm. */
export default async function TrangMotNguoiMoi({ params }: { params: Promise<{ id: string }> }) {
  const teacherId = await teacherHienTai();
  const { id } = await params;
  const [ct, de] = await Promise.all([docNguoiMoi(teacherId, id), danhMucDe(teacherId)]);
  if (!ct) notFound();
  const daGui = ct.sentAt !== null;

  return (
    <div className="max-w-3xl">
      <Link href="/nguoi-moi" className="text-sm font-bold text-[#14532D] hover:underline">
        ← Người mới
      </Link>
      <h1 className="mt-3 text-3xl font-bold text-[#1A1A1A]">{ct.ten}</h1>
      <p className="mt-1 break-words text-sm text-[#1A1A1A]/70">
        {[ct.zalo && `Zalo ${docZalo(ct.zalo)}`, ct.email].filter(Boolean).join(" · ")}
      </p>

      <section className="mt-5 rounded-2xl border border-black/10 bg-white px-5 py-4">
        <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
          <Muc ten="Mục tiêu">{ct.target || "Chưa chọn"}</Muc>
          <Muc ten="Kỳ thi">{ct.kyThi || "Chưa rõ"}</Muc>
          <Muc ten="Tự học mỗi ngày">{ct.phutMoiNgay ? `${ct.phutMoiNgay} phút` : "Chưa khai"}</Muc>
          <Muc ten="Làm test lúc">{docLuc(ct.submittedAt)}</Muc>
          <Muc ten="Điểm test">
            <BaDiem diem={ct.diem} />
          </Muc>
          <Muc ten="Writing 15 phút">
            {ct.writing === null ? "Chưa có band" : `Band tham khảo ${ct.writing.toFixed(1)}`}
          </Muc>
        </dl>
        {ct.yeu.length > 0 && (
          <div className="mt-4 border-t border-black/5 pt-3">
            <h2 className="text-sm font-bold text-[#1A1A1A]">Nội dung yếu nhất</h2>
            <ul className="mt-1.5 grid gap-x-6 gap-y-1 text-sm text-[#1A1A1A]/80 sm:grid-cols-2">
              {ct.yeu.map((y) => (
                <li key={y.ten} className="flex justify-between gap-3">
                  <span>{y.ten}</span>
                  <span className="font-mono">
                    {y.dung}/{y.tong}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        {ct.lop ? (
          <Link href={`/hoc-vien/${ct.lop.id}`} className={NUT}>
            Mở lớp {ct.lop.ten}
          </Link>
        ) : (
          daGui &&
          !ct.dangOLop && (
            <Link href="/hoc-vien" className={NUT}>
              Bạn ấy đăng ký? Thêm vào lớp
            </Link>
          )
        )}
        {ct.nhom !== "da-dang-ky" && <NutKhongHoc studentId={ct.studentId} dangDanhDau={ct.nhom === "khong-hoc"} />}
      </div>

      {ct.testLai && (
        <p className="mt-4 rounded-xl bg-[#FEF3C7] px-4 py-3 text-sm text-[#92400E]">
          Bạn ấy vừa làm lại bài test sau khi cô gửi lộ trình. Điểm ở trên là lượt mới nhất.
        </p>
      )}

      {daGui && (
        <>
          <TinNhan ten={ct.ten} zalo={ct.zalo} link={`${GOC_HOC_VIEN}/lo-trinh`} />
          <BaiDaGiao studentId={ct.studentId} chang={ct.chang} bai={ct.bai} de={de} dangOLop={ct.dangOLop} />
        </>
      )}

      {/* Gửi xong thì dựng lại form từ bản đã lưu, đừng giữ state của bản nháp. */}
      <SoanLoTrinh
        key={ct.sentAt ?? "moi"}
        studentId={ct.studentId}
        daGui={daGui}
        message={ct.message}
        chang={ct.chang}
        changCoBai={ct.bai.map((b) => b.phaseId)}
        de={de}
      />
    </div>
  );
}

function Muc({ ten, children }: { ten: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs font-bold text-[#1A1A1A]/60">{ten}</dt>
      <dd className="mt-0.5 text-[#1A1A1A]">{children}</dd>
    </div>
  );
}
