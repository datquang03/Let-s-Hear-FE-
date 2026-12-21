import { useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowUpRight, LockKeyhole, UserRound } from "lucide-react";
import AuthLayout, { AuthField, AuthSubmit } from "./AuthLayout";
import useAuth from "../../contexts/useAuth";
import { apiBaseUrl } from "../../config/apiBaseUrl";
import { notifySuccess } from "../../components/musicToastService";
import { handleApiError } from "../../utils/errorHandler";

const googleErrors = new Map([
  ["unavailable", "Đăng nhập Google chưa được cấu hình."],
  ["expired", "Phiên đăng nhập Google đã hết hạn. Hãy thử lại."],
  ["cancelled", "Bạn đã hủy đăng nhập Google."],
  ["email_in_use", "Email này đã được đăng ký bằng mật khẩu. Hãy đăng nhập bằng mật khẩu hoặc chọn tài khoản Google khác."],
  ["google_account_mismatch", "Email này đã liên kết với một tài khoản Google khác. Hãy chọn tài khoản Google đã dùng lần đầu."],
  ["blocked", "Tài khoản này hiện không thể đăng nhập."],
  ["failed", "Đăng nhập Google thất bại. Hãy thử lại."],
]);

const Login = () => {
  const [params] = useSearchParams();
  const googleError = googleErrors.get(params.get("google"));
  const [isSubmitting, setIsSubmitting] = useState(false);
  const navigate = useNavigate();
  const { state } = useLocation();
  const from = state?.from;
  const musicPage = state?.musicPage;
  const returnToMusic = typeof musicPage === "string" &&
    /^\/(?:(?:songs|albums|artists|profile|playlists|library|search)(?:\/[a-zA-Z0-9_-]+)?)?(?:[?#].*)?$/.test(musicPage);
  const { login } = useAuth();

  const handleSubmit = async (event) => {
    event.preventDefault();
    setIsSubmitting(true);

    const formData = new FormData(event.currentTarget);
    try {
      const user = await login({
        username: formData.get("username").trim(),
        password: formData.get("password"),
        ...(formData.has("remember") ? { remember: true } : {}),
      });
      notifySuccess(
        "Đăng nhập thành công",
        `Chào mừng ${user.username} trở lại với Let's Hear.`,
      );
      const validFrom = /^\/profile\/[a-f\d]{24}(?:\?tab=favorites)?$/i.test(from) || /^\/library\?tab=(picks|mine|saved|inbox)$/.test(from);
      navigate(returnToMusic ? musicPage : validFrom ? from : "/", { replace: true });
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
      <a className="auth-google" href={`${apiBaseUrl.replace(/\/$/, "")}/auth/google`}>
        Đăng nhập với Google
      </a>
      {googleError && <p className="auth-google-error" role="alert">{googleError}</p>}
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
