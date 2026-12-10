import { useState } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { LockKeyhole } from "lucide-react";
import AuthLayout, { AuthField, AuthSubmit } from "./AuthLayout";
import useAuth from "../../contexts/useAuth";
import {
  notifyError,
  notifySuccess,
} from "../../components/musicToastService";
import { handleApiError } from "../../utils/errorHandler";

const ChangePassword = () => {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const location = useLocation();
  const { changePassword, resetPassword } = useAuth();
  const isChangePassword = location.pathname === "/change-password";
  const resetDetails = location.state;

  const handleSubmit = async (event) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const newPassword = formData.get("newPassword");
    const confirmPassword = formData.get("confirmPassword");

    if (newPassword !== confirmPassword) {
      notifyError("Mật khẩu chưa trùng khớp. Hãy kiểm tra và thử lại nhé.");
      return;
    }

    setIsSubmitting(true);
    try {
      if (isChangePassword) {
        await changePassword({
          currentPassword: formData.get("currentPassword"),
          newPassword,
        });
      } else {
        await resetPassword({
          email: resetDetails.email,
          resetToken: resetDetails.resetToken,
          newPassword,
        });
      }
      notifySuccess(
        isChangePassword ? "Mật khẩu đã được cập nhật" : "Đặt lại mật khẩu thành công",
        isChangePassword
          ? "Tài khoản của bạn đã được cập nhật bảo mật."
          : "Bạn có thể đăng nhập bằng mật khẩu mới.",
      );
    } catch (error) {
      handleApiError(error, "Không thể lưu mật khẩu mới.");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (
    !isChangePassword &&
    (!resetDetails?.email || !resetDetails?.resetToken)
  ) {
    return <Navigate to="/forgot-password" replace />;
  }

  return (
    <AuthLayout
      variant="password"
      panelTitle={isChangePassword ? "Đổi mật khẩu" : "Đặt lại mật khẩu"}
      panelDescription={isChangePassword
        ? "Nhập mật khẩu hiện tại và chọn mật khẩu mới an toàn."
        : "Hãy tạo mật khẩu mạnh mà bạn chưa từng sử dụng."}
    >
      <form className="auth-form" onSubmit={handleSubmit}>
        {isChangePassword && (
          <AuthField
            id="currentPassword"
            label="Mật khẩu hiện tại"
            type="password"
            placeholder="Nhập mật khẩu hiện tại"
            autoComplete="current-password"
            icon={LockKeyhole}
          />
        )}
        <AuthField id="newPassword" label="Mật khẩu mới" type="password" placeholder="Ít nhất 8 ký tự" autoComplete="new-password" icon={LockKeyhole} minLength={8} />
        <AuthField id="confirmPassword" label="Nhập lại mật khẩu mới" type="password" placeholder="Nhập lại mật khẩu một lần nữa" autoComplete="new-password" icon={LockKeyhole} minLength={8} />
        <AuthSubmit disabled={isSubmitting}>
          {isSubmitting ? "Đang lưu..." : "Lưu mật khẩu mới"}
        </AuthSubmit>
      </form>
    </AuthLayout>
  );
};

export default ChangePassword;
