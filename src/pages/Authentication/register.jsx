import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowUpRight, LockKeyhole, Mail, UserRound } from "lucide-react";
import AuthLayout, { AuthField, AuthSubmit } from "./AuthLayout";
import useAuth from "../../contexts/useAuth";
import { notifySuccess } from "../../components/musicToastService";
import { handleApiError } from "../../utils/errorHandler";

const Register = () => {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { register } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (event) => {
    event.preventDefault();
    setIsSubmitting(true);

    const formData = new FormData(event.currentTarget);
    const email = formData.get("email").trim();
    try {
      const response = await register({
        username: formData.get("name").trim(),
        email,
        password: formData.get("password"),
      });
      notifySuccess(
        "Tài khoản đã được tạo",
        response.message ||
          "Vui lòng kiểm tra email để xác minh tài khoản.",
      );
      navigate("/verify-email", { state: { email } });
    } catch (error) {
      handleApiError(error, "Đăng ký thất bại. Vui lòng thử lại.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthLayout
      variant="register"
      panelTitle="Tạo tài khoản"
      panelDescription="Chọn tên người dùng và email để bắt đầu."
      showBack={false}
    >
      <form className="auth-form" onSubmit={handleSubmit}>
        <AuthField id="name" label="Tên người dùng" placeholder="Chọn tên người dùng" autoComplete="username" icon={UserRound} />
        <AuthField id="email" label="Địa chỉ email" type="email" placeholder="ban@example.com" autoComplete="email" icon={Mail} />
        <AuthField id="password" label="Tạo mật khẩu" type="password" placeholder="Ít nhất 8 ký tự" autoComplete="new-password" icon={LockKeyhole} minLength={8} />
        <label className="auth-check auth-check--terms">
          <input type="checkbox" name="terms" required />
          <span>Tôi đồng ý với Điều khoản sử dụng và Chính sách quyền riêng tư.</span>
        </label>
        <AuthSubmit disabled={isSubmitting}>
          {isSubmitting ? "Đang tạo tài khoản..." : "Tạo tài khoản"}
        </AuthSubmit>
      </form>
      <p className="auth-switch">
        Đã có tài khoản? <Link className="auth-link" to="/login">Đăng nhập <ArrowUpRight size={15} aria-hidden="true" /></Link>
      </p>
    </AuthLayout>
  );
};

export default Register;
