import { useEffect } from "react";
import Navbar from "../components/Navbar.jsx";
import Footer from "../components/Footer.jsx";
import ContactSection from "../components/ContactSection.jsx";
import { usePageStylesheets } from "../lib/usePageStyles.js";
import { useTranslation } from "../lib/i18n.jsx";

export default function ContactPage() {
  const ready = usePageStylesheets(["/styles/variant/style.css"]);
  const { t } = useTranslation();

  useEffect(() => {
    document.title = t("contact.pageTitle");
  }, [t]);

  if (!ready) return null;

  return (
    <>
      <Navbar
        logo="icon"
        logoHref="/"
        links={[
          { label: "Home", to: "/" },
          { label: "Products", to: "/shop" },
          { label: "Blog", to: "/blog" },
          { label: "Contact", to: "/contact", active: true },
        ]}
      />

      <main>
        <ContactSection />
      </main>

      <Footer variant="store" />
    </>
  );
}
