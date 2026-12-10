import { useRef, useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
import AuthLayout, { AuthSubmit } from "./AuthLayout";
import useAuth from "../../contexts/useAuth";
import { notifySuccess } from "../../components/musicToastService";
import { handleApiError } from "../../utils/errorHandler";

const VerifyOtp = () => {
  const [otp, setOtp] = useState(Array(6).fill(""));
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const otpInputRefs = useRef([]);
  const location = useLocation();
  const navigate = useNavigate();
  const { forgotPassword, verifyPasswordResetOtp } = useAuth();
  const email = location.state?.email;

  const updateOtp = (startIndex, value) => {
    const digits = value.replace(/\D/g, "").slice(0, 6 - startIndex);

    setOtp((currentOtp) => {
      const nextOtp = [...currentOtp];
      nextOtp.splice(startIndex, digits.length, ...digits);
      if (!digits.length) nextOtp[startIndex] = "";
      return nextOtp;
    });

    if (digits.length) {
      const nextIndex = Math.min(startIndex + digits.length, 5);
      otpInputRefs.current[nextIndex]?.focus();
    }
  };

  const handlePaste = (event, startIndex) => {
    const pastedDigits = event.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6 - startIndex);
    if (!pastedDigits) return;

    event.preventDefault();
    updateOtp(startIndex, pastedDigits);
  };

  const handleKeyDown = (event, index) => {
    if (event.key === "ArrowLeft" && index > 0) {
      event.preventDefault();
      otpInputRefs.current[index - 1]?.focus();
    } else if (event.key === "ArrowRight" && index < 5) {
      event.preventDefault();
      otpInputRefs.current[index + 1]?.focus();
    } else if (event.key === "Backspace" && !otp[index] && index > 0) {
      event.preventDefault();
      updateOtp(index - 1, "");
      otpInputRefs.current[index - 1]?.focus();
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setIsSubmitting(true);

    try {
      const response = await verifyPasswordResetOtp({ email, otp: otp.join("") });
      if (!response.resetToken) {
        throw new Error("Máy chủ chưa trả về mã đặt lại mật khẩu");
      }
      notifySuccess("Mã đã được xác minh", "Tạo mật khẩu mới để hoàn tất.");
      navigate("/reset-password", {
        state: { email, resetToken: response.resetToken },
      });
    } catch (error) {
      handleApiError(error, "Không thể xác minh mã OTP.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResend = async () => {
    setIsResending(true);
    try {
      const response = await forgotPassword({ email });
      notifySuccess(
        "Đã gửi mã mới",
        response.message || "Kiểm tra hộp thư để tiếp tục.",
      );
    } catch (error) {
      handleApiError(error, "Không thể gửi lại mã khôi phục.");
    } finally {
      setIsResending(false);
    }
  };

  if (!email) return <Navigate to="/forgot-password" replace />;

  return (
    <AuthLayout
      variant="otp"
      panelTitle="Nhập mã khôi phục"
      panelDescription={`Mã gồm 6 chữ số đã được gửi đến ${email}.`}
    >
      <form className="auth-form" onSubmit={handleSubmit}>
        <div className="auth-field">
          <label id="otp-label">Mã khôi phục</label>
          <div className="auth-code-group" role="group" aria-labelledby="otp-label" aria-describedby="otp-hint">
            {otp.map((digit, index) => (
              <input
                className="auth-code__slot"
                id={`otp-${index + 1}`}
                key={index}
                ref={(element) => { otpInputRefs.current[index] = element; }}
                type="text"
                inputMode="numeric"
                autoComplete={index === 0 ? "one-time-code" : "off"}
                pattern="[0-9]"
                maxLength={index === 0 ? 6 : 1}
                value={digit}
                placeholder="•"
                aria-label={`Chữ số thứ ${index + 1} trong mã khôi phục`}
                required
                onChange={(event) => updateOtp(index, event.target.value)}
                onPaste={(event) => handlePaste(event, index)}
                onKeyDown={(event) => handleKeyDown(event, index)}
              />
            ))}
          </div>
          <input type="hidden" name="otp" value={otp.join("")} />
          <span className="auth-field__hint" id="otp-hint">Nhập 6 chữ số trong email bạn nhận được.</span>
        </div>
        <AuthSubmit disabled={isSubmitting || otp.join("").length !== 6}>
          {isSubmitting ? "Đang xác minh..." : "Xác minh mã"}
        </AuthSubmit>
      </form>
      <p className="auth-switch">
        Chưa nhận được email?{" "}
        <button
          className="auth-link auth-link--button"
          type="button"
          disabled={isResending}
          onClick={handleResend}
        >
          {isResending ? "Đang gửi..." : "Gửi lại mã"} <ArrowUpRight size={15} aria-hidden="true" />
        </button>
      </p>
      <p className="auth-switch auth-switch--secondary"><Link className="auth-link" to="/forgot-password">Dùng địa chỉ email khác</Link></p>
    </AuthLayout>
  );
};

export default VerifyOtp;
