import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Mail } from "lucide-react";
import AuthLayout, { AuthField, AuthSubmit } from "./AuthLayout";
import useAuth from "../../contexts/useAuth";
import { notifySuccess } from "../../components/musicToastService";
import { handleApiError } from "../../utils/errorHandler";

const ForgotPassword = () => {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const navigate = useNavigate();
  const { forgotPassword } = useAuth();

  const handleSubmit = async (event) => {
    event.preventDefault();
    setIsSubmitting(true);

    const email = new FormData(event.currentTarget).get("email").trim();
    try {
      const response = await forgotPassword({ email });
      notifySuccess(
        "Mã khôi phục đã được gửi",
        response.message || "Kiểm tra hộp thư để tiếp tục.",
      );
      navigate("/verify-otp", { state: { email } });
    } catch (error) {
      handleApiError(error, "Không thể gửi mã khôi phục.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthLayout
      variant="recovery"
      panelTitle="Quên mật khẩu?"
      panelDescription="Nhập email đã đăng ký để nhận mã khôi phục gồm 6 chữ số."
    >
      <form className="auth-form" onSubmit={handleSubmit}>
        <AuthField id="email" label="Địa chỉ email" type="email" placeholder="ban@example.com" autoComplete="email" icon={Mail} />
        <AuthSubmit disabled={isSubmitting}>
          {isSubmitting ? "Đang gửi mã..." : "Gửi mã khôi phục"}
        </AuthSubmit>
      </form>
    </AuthLayout>
  );
};

export default ForgotPassword;
