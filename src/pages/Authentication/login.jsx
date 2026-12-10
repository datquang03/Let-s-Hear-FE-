import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowUpRight, LockKeyhole, UserRound } from "lucide-react";
import AuthLayout, { AuthField, AuthSubmit } from "./AuthLayout";
import useAuth from "../../contexts/useAuth";
import { notifySuccess } from "../../components/musicToastService";
import { handleApiError } from "../../utils/errorHandler";

const Login = () => {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const navigate = useNavigate();
  const { login } = useAuth();

  const handleSubmit = async (event) => {
    event.preventDefault();
    setIsSubmitting(true);

    const formData = new FormData(event.currentTarget);
    try {
      const user = await login({
        username: formData.get("username").trim(),
        password: formData.get("password"),
        remember: formData.has("remember"),
      });
      notifySuccess(
        "Đăng nhập thành công",
        `Chào mừng ${user.username} trở lại với Let's Hear.`,
      );
      navigate("/", { replace: true });
    } catch (error) {
      handleApiError(error, "Đăng nhập thất bại. Vui lòng thử lại.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthLayout
      variant="login"
      panelTitle="Đăng nhập"
      panelDescription="Đăng nhập để nghe nhạc trên Let’s Hear."
      showBack={false}
    >
      <form className="auth-form" onSubmit={handleSubmit}>
        <AuthField
          id="username"
          label="Tên người dùng"
          type="text"
          placeholder="Tên người dùng"
          autoComplete="username"
          icon={UserRound}
        />
        <AuthField
          id="password"
          label="Mật khẩu"
          type="password"
          placeholder="Nhập mật khẩu"
          autoComplete="current-password"
          icon={LockKeyhole}
        />
        <div className="auth-form__meta">
          <label className="auth-check">
            <input type="checkbox" name="remember" />
            <span>Ghi nhớ đăng nhập</span>
          </label>
          <Link className="auth-link" to="/forgot-password">
            Quên mật khẩu?
          </Link>
        </div>
        <AuthSubmit disabled={isSubmitting}>
          {isSubmitting ? "Đang đăng nhập..." : "Đăng nhập"}
        </AuthSubmit>
      </form>
      <p className="auth-switch">
        Chưa có tài khoản?{" "}
        <Link className="auth-link" to="/register">
          Tạo tài khoản <ArrowUpRight size={15} aria-hidden="true" />
        </Link>
      </p>
    </AuthLayout>
  );
};

export default Login;
