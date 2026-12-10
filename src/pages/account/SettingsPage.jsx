import { useState } from "react";
import { Navigate } from "react-router-dom";
import {
  Eye,
  EyeOff,
  KeyRound,
  LoaderCircle,
  LockKeyhole,
  Settings,
  ShieldCheck,
} from "lucide-react";
import AccountPageLayout from "./AccountPageLayout";
import useAuth from "../../contexts/useAuth";
import { notifyError, notifySuccess } from "../../components/musicToastService";
import { handleApiError } from "../../utils/errorHandler";
import "./settings-page.css";

const PASSWORD_RULE =
  /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/;

const PasswordField = ({
  id,
  label,
  value,
  onChange,
  autoComplete,
  placeholder,
  minLength,
}) => {
  const [isVisible, setIsVisible] = useState(false);

  return (
    <div className="settings-password-field">
      <label className="settings-password-field__label" htmlFor={id}>
        {label}
      </label>
      <span className="settings-password-field__control">
        <LockKeyhole
          className="settings-password-field__icon"
          size={17}
          aria-hidden="true"
        />
        <input
          id={id}
          name={id}
          type={isVisible ? "text" : "password"}
          value={value}
          onChange={onChange}
          autoComplete={autoComplete}
          placeholder={placeholder}
          minLength={minLength}
          required
        />
        <button
          className="settings-password-field__toggle"
          type="button"
          aria-label={isVisible ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
          onClick={() => setIsVisible((visible) => !visible)}
        >
          {isVisible ? (
            <EyeOff size={17} aria-hidden="true" />
          ) : (
            <Eye size={17} aria-hidden="true" />
          )}
        </button>
      </span>
    </div>
  );
};

const SettingsPage = () => {
  const { currentUser, isLoading, changePassword } = useAuth();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (newPassword !== confirmPassword) {
      notifyError("Mật khẩu mới chưa trùng khớp. Hãy kiểm tra và thử lại.");
      return;
    }

    if (!PASSWORD_RULE.test(newPassword)) {
      notifyError(
        "Mật khẩu mới cần ít nhất 8 ký tự, gồm chữ hoa, chữ thường, số và ký tự đặc biệt (@$!%*?&).",
      );
      return;
    }

    if (currentPassword === newPassword) {
      notifyError("Mật khẩu mới phải khác mật khẩu hiện tại.");
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await changePassword({ currentPassword, newPassword });
      notifySuccess(
        "Đổi mật khẩu thành công",
        response?.message || "Mật khẩu tài khoản của bạn đã được cập nhật.",
      );
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (error) {
      handleApiError(error, "Không thể đổi mật khẩu. Vui lòng thử lại.");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return (
      <AccountPageLayout
        icon={Settings}
        eyebrow="CÁ NHÂN HÓA"
        title="Cài đặt"
        description="Quản lý bảo mật tài khoản của bạn."
      >
        <div className="settings-loading" role="status">
          <LoaderCircle size={20} aria-hidden="true" />
          Đang tải cài đặt...
        </div>
      </AccountPageLayout>
    );
  }

  if (!currentUser) {
    return <Navigate to="/login" replace state={{ from: "/settings" }} />;
  }

  return (
    <AccountPageLayout
      icon={Settings}
      eyebrow="CÁ NHÂN HÓA"
      title="Cài đặt"
      description="Quản lý bảo mật tài khoản của bạn."
    >
      <section className="settings-security-card">
        <header className="settings-security-card__heading">
          <span className="settings-security-card__icon">
            <KeyRound size={20} aria-hidden="true" />
          </span>
          <div>
            <span className="settings-security-card__eyebrow">
              BẢO MẬT TÀI KHOẢN
            </span>
            <h2>Đổi mật khẩu</h2>
            <p>
              Xác nhận mật khẩu hiện tại để thiết lập mật khẩu mới an toàn hơn.
            </p>
          </div>
        </header>

        <form className="settings-password-form" onSubmit={handleSubmit}>
          <div className="settings-password-form__fields">
            <PasswordField
              id="settings-current-password"
              label="Mật khẩu hiện tại"
              value={currentPassword}
              onChange={(event) => setCurrentPassword(event.target.value)}
              autoComplete="current-password"
              placeholder="Nhập mật khẩu hiện tại"
            />
            <PasswordField
              id="settings-new-password"
              label="Mật khẩu mới"
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
              autoComplete="new-password"
              placeholder="Tạo mật khẩu mới"
              minLength={8}
            />
            <PasswordField
              id="settings-confirm-password"
              label="Xác nhận mật khẩu mới"
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              autoComplete="new-password"
              placeholder="Nhập lại mật khẩu mới"
              minLength={8}
            />
          </div>

          <div className="settings-password-form__guidance">
            <ShieldCheck size={18} aria-hidden="true" />
            <p>
              Mật khẩu cần tối thiểu 8 ký tự, gồm chữ hoa, chữ thường, chữ số
              và một ký tự đặc biệt trong nhóm @$!%*?&.
            </p>
          </div>

          <div className="settings-password-form__footer">
            <span>
              Mật khẩu hiện tại sẽ được xác thực trước khi thay đổi.
            </span>
            <button
              className="settings-password-form__submit"
              type="submit"
              disabled={
                isSubmitting ||
                !currentPassword ||
                !newPassword ||
                !confirmPassword
              }
            >
              {isSubmitting ? (
                <>
                  <LoaderCircle
                    className="settings-password-form__spinner"
                    size={17}
                    aria-hidden="true"
                  />
                  Đang cập nhật...
                </>
              ) : (
                "Cập nhật mật khẩu"
              )}
            </button>
          </div>
        </form>
      </section>
    </AccountPageLayout>
  );
};

export default SettingsPage;
