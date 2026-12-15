import KhungHocVien from "../../components/KhungHocVien";
import { WEB_URL, hocVienHienTai } from "../../lib/phien";

export const dynamic = "force-dynamic";

export default async function Layout({ children }: { children: React.ReactNode }) {
  // Từng trang tự chốt bằng `batBuocHocVien` với đường dẫn của nó. Ở đây không
  // biết em đang mở trang nào nên chỉ vẽ khung; layout của Next cũng không chạy
  // lại khi chuyển trang, nên không được coi là chốt chặn.
  const hv = await hocVienHienTai();
  if (!hv) return children;
  return (
    <KhungHocVien ten={hv.ten} webUrl={WEB_URL}>
      {children}
    </KhungHocVien>
  );
}
