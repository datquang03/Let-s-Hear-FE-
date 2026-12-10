import { ArrowUpRight } from "lucide-react";
import { Link } from "react-router-dom";

const AccountComingSoon = ({ icon: Icon, label, title, description }) => (
  <article className="account-card account-empty">
    <span className="account-empty__icon">
      <Icon size={25} aria-hidden="true" />
    </span>
    <span className="account-card__eyebrow">{label}</span>
    <h2>{title}</h2>
    <p>{description}</p>
    <Link to="/#tracks">
      Khám phá âm nhạc <ArrowUpRight size={17} aria-hidden="true" />
    </Link>
  </article>
);

export default AccountComingSoon;
