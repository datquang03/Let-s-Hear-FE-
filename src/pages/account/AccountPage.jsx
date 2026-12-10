import { Link } from "react-router-dom";
import {
  ArrowUpRight,
  Check,
  Heart,
  LayoutDashboard,
  Music2,
  Settings,
  UserRound,
} from "lucide-react";
import useAuth from "../../contexts/useAuth";
import "./account-page.css";

const PAGE_DETAILS = {
  profile: {
    icon: UserRound,
    eyebrow: "TÀI KHOẢN CỦA BẠN",
    title: "Hồ sơ",
    description: "Thông tin cá nhân của bạn trên Let's Hear.",
  },
  favorites: {
    icon: Heart,
    eyebrow: "THƯ VIỆN CỦA BẠN",
    title: "Nhạc đã thích",
    description: "Những giai điệu bạn muốn nghe lại sẽ nằm ở đây.",
  },
  settings: {
    icon: Settings,
    eyebrow: "CÁ NHÂN HÓA",
    title: "Cài đặt",
    description: "Tùy chỉnh trải nghiệm nghe nhạc theo cách của bạn.",
  },
  dashboard: {
    icon: LayoutDashboard,
    eyebrow: "KHÔNG GIAN QUẢN TRỊ",
    title: "Bảng điều khiển",
    description: "Quản lý nội dung và hoạt động trên Let's Hear.",
  },
};

const AccountPage = ({ page }) => {
  const { currentUser } = useAuth();
  const details = PAGE_DETAILS[page];
  const PageIcon = details.icon;

  return (
    <main className="account-page">
      <div className="account-page__glow" aria-hidden="true" />
      <section className="account-page__content">
        <div className="account-page__heading">
          <span className="account-page__icon">
            <PageIcon size={22} aria-hidden="true" />
          </span>
          <div>
            <p>{details.eyebrow}</p>
            <h1>{details.title}</h1>
            <span>{details.description}</span>
          </div>
        </div>

        {page === "profile" ? (
          <article className="account-card account-profile">
            <div className="account-profile__avatar">
              {currentUser?.avatar ? (
                <img src={currentUser.avatar} alt="" />
              ) : (
                <span>
                  {currentUser?.username?.trim().charAt(0).toUpperCase() || "U"}
                </span>
              )}
            </div>
            <div className="account-profile__info">
              <span className="account-card__eyebrow">THÔNG TIN TÀI KHOẢN</span>
              <h2>{currentUser?.username}</h2>
              <p>{currentUser?.email}</p>
              <div className="account-profile__status">
                <span>
                  <Check size={14} aria-hidden="true" />
                  {currentUser?.isEmailVerified
                    ? "Email đã xác minh"
                    : "Chưa xác minh email"}
                </span>
                <span>
                  {currentUser?.role === "admin"
                    ? "Quản trị viên"
                    : "Người nghe"}
                </span>
              </div>
            </div>
          </article>
        ) : (
          <article className="account-card account-empty">
            <span className="account-empty__icon">
              {page === "favorites" ? (
                <Heart size={25} aria-hidden="true" />
              ) : page === "settings" ? (
                <Settings size={25} aria-hidden="true" />
              ) : (
                <Music2 size={25} aria-hidden="true" />
              )}
            </span>
            <span className="account-card__eyebrow">
              {page === "favorites" ? "SẮP CÓ MẶT" : "ĐANG HOÀN THIỆN"}
            </span>
            <h2>
              {page === "favorites"
                ? "Danh sách yêu thích sẽ sớm có mặt"
                : page === "settings"
                  ? "Cài đặt tài khoản đang được hoàn thiện"
                  : "Khu vực quản trị đang được hoàn thiện"}
            </h2>
            <p>
              {page === "favorites"
                ? "Tính năng lưu và quản lý bài hát yêu thích sẽ được mở trong bản cập nhật tiếp theo."
                : page === "settings"
                  ? "Bạn sẽ sớm có thể tùy chỉnh thông tin và trải nghiệm nghe nhạc tại đây."
                  : "Các công cụ quản lý bài hát và người dùng sẽ sớm được cập nhật."}
            </p>
            <Link to="/#tracks">
              Khám phá âm nhạc <ArrowUpRight size={17} aria-hidden="true" />
            </Link>
          </article>
        )}
      </section>
    </main>
  );
};

export default AccountPage;
