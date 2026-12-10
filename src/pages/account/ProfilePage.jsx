import { useEffect, useRef, useState } from "react";
import { Navigate } from "react-router-dom";
import {
  Check,
  ImagePlus,
  LoaderCircle,
  Mail,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import AccountPageLayout from "./AccountPageLayout";
import useAuth from "../../contexts/useAuth";
import userApi from "../../services/userApi";
import { getMediaUrl } from "../../utils/mediaUrl";
import { notifySuccess } from "../../components/musicToastService";
import { handleApiError } from "../../utils/errorHandler";
import "./profile-page.css";

const MAX_AVATAR_SIZE = 5 * 1024 * 1024;
const ALLOWED_AVATAR_TYPES = new Set([
  "image/gif",
  "image/jpeg",
  "image/png",
  "image/webp",
]);

const ProfilePage = () => {
  const {
    currentUser,
    isLoading,
    updateCurrentUser,
    changeEmail,
  } = useAuth();
  const fileInputRef = useRef(null);
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [imageFailed, setImageFailed] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [newEmail, setNewEmail] = useState("");
  const [isChangingEmail, setIsChangingEmail] = useState(false);

  useEffect(
    () => () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    },
    [previewUrl],
  );

  const handleFileChange = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!ALLOWED_AVATAR_TYPES.has(file.type)) {
      handleApiError(
        new Error("Chỉ chấp nhận ảnh JPG, PNG, WEBP hoặc GIF."),
      );
      event.target.value = "";
      return;
    }

    if (file.size > MAX_AVATAR_SIZE) {
      handleApiError(new Error("Ảnh đại diện không được vượt quá 5 MB."));
      event.target.value = "";
      return;
    }

    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
    setImageFailed(false);
  };

  const resetSelectedImage = () => {
    setSelectedFile(null);
    setPreviewUrl(null);
    setImageFailed(false);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!currentUser?._id || !selectedFile) return;

    const formData = new FormData();
    formData.append("avatar", selectedFile);
    setIsSaving(true);

    try {
      const response = await userApi.updateUser(currentUser._id, formData);
      const updatedUser = response?.data ?? response;
      if (
        !updatedUser ||
        typeof updatedUser !== "object" ||
        Array.isArray(updatedUser) ||
        !updatedUser._id
      ) {
        throw new Error("Dữ liệu hồ sơ cập nhật không hợp lệ");
      }

      updateCurrentUser(updatedUser);
      resetSelectedImage();
      notifySuccess(
        "Cập nhật hồ sơ thành công",
        "Ảnh đại diện mới đã được lưu.",
      );
    } catch (error) {
      handleApiError(error, "Không thể cập nhật hồ sơ. Vui lòng thử lại.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleEmailSubmit = async (event) => {
    event.preventDefault();
    if (!currentUser?.email || !newEmail.trim()) return;

    setIsChangingEmail(true);
    try {
      const response = await changeEmail({
        currentEmail: currentUser.email,
        newEmail: newEmail.trim(),
      });
      notifySuccess(
        "Đã gửi yêu cầu đổi email",
        response?.message ||
          "Vui lòng xác minh địa chỉ email mới để hoàn tất thay đổi.",
      );
      setNewEmail("");
    } catch (error) {
      handleApiError(error, "Không thể gửi yêu cầu đổi email. Vui lòng thử lại.");
    } finally {
      setIsChangingEmail(false);
    }
  };

  if (isLoading) {
    return (
      <AccountPageLayout
        icon={UserRound}
        eyebrow="TÀI KHOẢN CỦA BẠN"
        title="Hồ sơ cá nhân"
        description="Cập nhật ảnh đại diện và quản lý thông tin tài khoản."
      >
        <div className="profile-loading" role="status">
          <LoaderCircle size={20} />
          Đang tải hồ sơ...
        </div>
      </AccountPageLayout>
    );
  }

  if (!currentUser) {
    return <Navigate to="/login" replace state={{ from: "/profile" }} />;
  }

  const avatarSrc = previewUrl || getMediaUrl(currentUser.avatar);
  const initial = currentUser.username?.trim().charAt(0).toUpperCase() || "U";

  return (
    <AccountPageLayout
      icon={UserRound}
      eyebrow="TÀI KHOẢN CỦA BẠN"
      title="Hồ sơ cá nhân"
      description="Cập nhật ảnh đại diện và quản lý thông tin tài khoản."
    >
      <form className="profile-editor" onSubmit={handleSubmit}>
        <section className="profile-editor__visual">
          <div className="profile-editor__visual-heading">
            <span>ẢNH ĐẠI DIỆN</span>
            <p>Hãy chọn một hình ảnh thể hiện cá tính của bạn.</p>
          </div>

          <div className="profile-avatar">
            {avatarSrc && !imageFailed ? (
              <img
                src={avatarSrc}
                alt="Ảnh đại diện"
                onError={() => setImageFailed(true)}
              />
            ) : (
              <span className="profile-avatar__initial">{initial}</span>
            )}
            <button
              className="profile-avatar__edit"
              type="button"
              aria-label="Chọn ảnh đại diện mới"
              disabled={isSaving}
              onClick={() => fileInputRef.current?.click()}
            >
              <span className="profile-avatar__overlay" />
              <span className="profile-avatar__edit-content">
                <ImagePlus size={27} aria-hidden="true" />
                <span>Đổi ảnh</span>
              </span>
            </button>
            <input
              ref={fileInputRef}
              className="profile-avatar__file"
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              onChange={handleFileChange}
              aria-label="Tải ảnh đại diện lên"
            />
          </div>

          <p className="profile-editor__upload-hint">
            JPG, PNG, WEBP hoặc GIF · Tối đa 5 MB
          </p>
          {selectedFile && (
            <div className="profile-editor__preview-status">
              <Check size={15} aria-hidden="true" />
              <span title={selectedFile.name}>{selectedFile.name}</span>
              <button type="button" onClick={resetSelectedImage}>
                Bỏ chọn
              </button>
            </div>
          )}
        </section>

        <section className="profile-editor__details">
          <div className="profile-editor__details-heading">
            <span className="profile-editor__details-icon">
              <ShieldCheck size={19} aria-hidden="true" />
            </span>
            <div>
              <h2>Thông tin tài khoản</h2>
              <p>Thông tin định danh được bảo vệ an toàn.</p>
            </div>
          </div>

          <label className="profile-field" htmlFor="profile-username">
            <span>Tên người dùng</span>
            <input
              id="profile-username"
              type="text"
              value={currentUser.username || ""}
              disabled
            />
            <small>Tên người dùng không thể thay đổi.</small>
          </label>

          <label className="profile-field" htmlFor="profile-email">
            <span>Email</span>
            <input
              id="profile-email"
              type="email"
              value={currentUser.email || ""}
              readOnly
            />
            <small>
              {currentUser.isEmailVerified
                ? "Email hiện tại đã được xác minh."
                : "Cần xác minh email hiện tại trước khi đổi."}
            </small>
          </label>

          <div className="profile-editor__footer">
            <p>
              {selectedFile
                ? "Ảnh xem trước đã sẵn sàng để cập nhật."
                : "Chọn ảnh mới để bật cập nhật hồ sơ."}
            </p>
            <button
              className="profile-editor__submit"
              type="submit"
              disabled={!selectedFile || isSaving}
            >
              {isSaving ? (
                <>
                  <LoaderCircle size={17} className="profile-editor__spinner" />
                  Đang cập nhật...
                </>
              ) : (
                "Cập nhật hồ sơ"
              )}
            </button>
          </div>
        </section>
      </form>

      <form className="profile-email-form" onSubmit={handleEmailSubmit}>
        <div className="profile-email-form__heading">
          <span className="profile-editor__details-icon">
            <Mail size={19} aria-hidden="true" />
          </span>
          <div>
            <h2>Đổi địa chỉ email</h2>
            <p>Email tài khoản chỉ được cập nhật sau khi xác minh email mới.</p>
          </div>
        </div>

        <label className="profile-field" htmlFor="profile-new-email">
          <span>Email mới</span>
          <input
            id="profile-new-email"
            type="email"
            autoComplete="email"
            placeholder="tenban@example.com"
            value={newEmail}
            onChange={(event) => setNewEmail(event.target.value)}
            disabled={isChangingEmail}
            required
          />
          <small>
            Chúng tôi sẽ gửi liên kết xác minh đến địa chỉ này.
          </small>
        </label>

        <div className="profile-editor__footer">
          <p>
            {currentUser.isEmailVerified
              ? "Hãy kiểm tra hộp thư của email mới để xác nhận."
              : "Vui lòng xác minh email hiện tại trước khi gửi yêu cầu."}
          </p>
          <button
            className="profile-editor__submit"
            type="submit"
            disabled={
              !currentUser.isEmailVerified ||
              !newEmail.trim() ||
              isChangingEmail
            }
          >
            {isChangingEmail ? (
              <>
                <LoaderCircle size={17} className="profile-editor__spinner" />
                Đang gửi...
              </>
            ) : (
              "Gửi liên kết xác minh"
            )}
          </button>
        </div>
      </form>
    </AccountPageLayout>
  );
};

export default ProfilePage;
