import "./account-page.css";

const AccountPageLayout = ({
  icon: Icon,
  eyebrow,
  title,
  description,
  children,
}) => (
  <main className="account-page">
    <div className="account-page__glow" aria-hidden="true" />
    <section className="account-page__content">
      <div className="account-page__heading">
        <span className="account-page__icon">
          <Icon size={22} aria-hidden="true" />
        </span>
        <div>
          <p>{eyebrow}</p>
          <h1>{title}</h1>
          <span>{description}</span>
        </div>
      </div>
      {children}
    </section>
  </main>
);

export default AccountPageLayout;
