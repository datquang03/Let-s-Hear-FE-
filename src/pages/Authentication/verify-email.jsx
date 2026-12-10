import { Link, useLocation } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
import AuthLayout from "./AuthLayout";

function VerifyEmail() {
  const email = useLocation().state?.email;
  return (
    <AuthLayout
      variant="email"
      panelTitle="Xác minh email"
      panelDescription={email ? `Mở liên kết xác minh đã gửi đến ${email}.` : "Mở liên kết xác minh trong email đăng ký của bạn."}
      showBack={false}
    >
      <p className="auth-field__hint">Nếu chưa thấy email, hãy kiểm tra thư mục thư rác.</p>
      <p className="auth-switch">
        <Link className="auth-submit" to="/login">Đến trang đăng nhập <ArrowUpRight size={19} aria-hidden="true" /></Link>
      </p>
    </AuthLayout>
  );
}

export default VerifyEmail;
