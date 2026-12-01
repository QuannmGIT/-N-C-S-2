import { useState } from "react";
import { Link } from "react-router-dom";
import logo from "/assets/brand/logo.svg";
import { useTranslation } from "../lib/i18n.jsx";
import WarrantyModal from "./WarrantyModal.jsx";
import "../styles/footer.css";

/**
 * Footer 4 cột đồng bộ thống nhất trên tất cả các trang của VoltCore.
 */
export default function Footer() {
  const { t } = useTranslation();
  const [warrantyOpen, setWarrantyOpen] = useState(false);

  return (
    <>
      <footer className="vc-site-footer">
        <div className="vc-site-footer-grid">
          <div className="vc-site-footer-brand">
            <Link to="/" className="vc-site-footer-logo">
              <div className="vc-site-footer-logo-icon">
                <img src={logo} alt="VoltCore Logo" />
              </div>
              <div>
                Volt<span>Core</span>
              </div>
            </Link>
            <p>{t("footer.tagline")}</p>
          </div>

          <div className="vc-site-footer-col">
            <h4>{t("footer.shopTitle")}</h4>
            <ul>
              <li>
                <Link to="/shop">{t("footer.newArrivals")}</Link>
              </li>
              <li>
                <Link to="/shop">{t("footer.bestSellers")}</Link>
              </li>
              <li>
                <Link to="/shop">{t("footer.saleOff")}</Link>
              </li>
            </ul>
          </div>

          <div className="vc-site-footer-col">
            <h4>{t("footer.supportTitle")}</h4>
            <ul>
              <li>
                <Link to="/account">{t("footer.orderTracking")}</Link>
              </li>
              <li>
                <button
                  type="button"
                  className="vc-footer-link-btn"
                  onClick={() => setWarrantyOpen(true)}
                >
                  {t("footer.warranty")}
                </button>
              </li>
              <li>
                <Link to="/contact">{t("nav.contact")}</Link>
              </li>
            </ul>
          </div>

          <div className="vc-site-footer-col">
            <h4>VoltCore</h4>
            <ul>
              <li>
                <Link to="/">{t("nav.home")}</Link>
              </li>
              <li>
                <Link to="/shop">{t("nav.products")}</Link>
              </li>
              <li>
                <Link to="/blog">{t("nav.blog")}</Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="vc-site-footer-bottom">
          <p>{t("footer.allRights")}</p>
          <div className="vc-site-footer-bottom-links">
            <Link to="/contact">Terms of Use</Link>
            <Link to="/contact">Privacy Policy</Link>
            <Link to="/contact">Cookies</Link>
          </div>
        </div>
      </footer>

      <WarrantyModal
        open={warrantyOpen}
        onClose={() => setWarrantyOpen(false)}
      />
    </>
  );
}
