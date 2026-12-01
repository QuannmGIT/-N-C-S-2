import { useEffect, useId, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../lib/api.js";
import { useAuth } from "../lib/auth.jsx";
import { useTranslation } from "../lib/i18n.jsx";
import { useToast } from "../lib/toast.jsx";
import "../styles/contact.css";

const SUPPORT_EMAIL = "VoltCoreSupport@gmail.com";
const SUPPORT_PHONE_RAW = "0702342997";

const TOPIC_KEYS = [
  "consulting",
  "bom_quote",
  "warranty_support",
  "order_payment",
  "feedback_other",
];

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const VN_PHONE_RE = /^(?:\+?84|0)(?:2\d{8,9}|[35789]\d{8})$/;

function getVietnamLabStatus(now = new Date()) {
  const vnDate = new Date(now.getTime() + 7 * 60 * 60 * 1000);
  const day = vnDate.getUTCDay();
  const hours = vnDate.getUTCHours();
  const minutes = vnDate.getUTCMinutes();
  const totalMinutes = hours * 60 + minutes;

  const isOpen =
    day === 0
      ? totalMinutes >= 9 * 60 && totalMinutes < 17 * 60 + 30
      : totalMinutes >= 8 * 60 && totalMinutes < 21 * 60;

  const timeLabel = `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")} GMT+7`;
  return { isOpen, timeLabel };
}

function SvgPhone() {
  return (
    <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.12.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.58 2.81.7A2 2 0 0 1 22 16.92z" />
    </svg>
  );
}

function SvgMail() {
  return (
    <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="2" y="4" width="20" height="16" rx="2.5" />
      <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
    </svg>
  );
}

function SvgClock() {
  return (
    <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="10" />
      <polyline points="12 6 12 12 16 14" />
    </svg>
  );
}

function SvgCopy() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="9" y="9" width="13" height="13" rx="2" />
      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
    </svg>
  );
}

function SvgCheck() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polyline points="20 6 9 17 4 12" />
    </svg>
  );
}

function SvgShield() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
      <path d="m9 12 2 2 4-4" />
    </svg>
  );
}

export default function ContactSection() {
  const { t, lang } = useTranslation();
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const baseId = useId();

  const [labStatus, setLabStatus] = useState(() => getVietnamLabStatus());
  const [copiedKey, setCopiedKey] = useState(null);

  const [form, setForm] = useState({
    fullName: "",
    email: "",
    phone: "",
    topic: "consulting",
    orderCode: "",
    message: "",
  });

  const [syncedUserKey, setSyncedUserKey] = useState(null);
  const currentUserKey = user ? `${user.username || ""}:${user.email || ""}` : null;
  if (currentUserKey && currentUserKey !== syncedUserKey) {
    setSyncedUserKey(currentUserKey);
    setForm((prev) => ({
      ...prev,
      fullName: prev.fullName || user.username || "",
      email: prev.email || user.email || "",
    }));
  }

  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [ticketResult, setTicketResult] = useState(null);

  useEffect(() => {
    const timer = setInterval(() => {
      setLabStatus(getVietnamLabStatus());
    }, 60_000);
    return () => clearInterval(timer);
  }, []);

  const handleCopy = async (key, value) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      toast(t("contact.copiedToast", { value }));
      setTimeout(() => {
        setCopiedKey((curr) => (curr === key ? null : curr));
      }, 2200);
    } catch {
      toast(value);
    }
  };

  const validateForm = (values) => {
    const nextErrors = {};
    if (values.fullName.trim().length < 2) {
      nextErrors.fullName = t("contact.errName");
    }
    if (!EMAIL_RE.test(values.email.trim())) {
      nextErrors.email = t("contact.errEmail");
    }
    const cleanPhone = values.phone.trim().replace(/[\s.\-()]/g, "");
    if (!VN_PHONE_RE.test(cleanPhone)) {
      nextErrors.phone = t("contact.errPhone");
    }
    if (values.message.trim().length < 10) {
      nextErrors.message = t("contact.errMessage");
    }
    return nextErrors;
  };

  const updateField = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => {
        const copy = { ...prev };
        delete copy[field];
        return copy;
      });
    }
    if (submitError) setSubmitError("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitError("");

    const validationErrors = validateForm(form);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setSubmitting(true);
    try {
      const res = await api("/api/contact", {
        fullName: form.fullName.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        topic: form.topic,
        orderCode: form.orderCode.trim(),
        message: form.message.trim(),
        locale: lang === "en" ? "en" : "vi",
      });

      if (!res.ok || !res.data?.success) {
        setSubmitError(res.data?.error || res.data?.message || t("contact.errSubmit"));
        return;
      }

      setTicketResult({
        ticketCode: res.data.ticketCode,
        recipientEmail: res.data.recipientEmail || SUPPORT_EMAIL,
      });
      setErrors({});
    } catch {
      setSubmitError(t("contact.errSubmit"));
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetNewTicket = () => {
    setTicketResult(null);
    setSubmitError("");
    setErrors({});
    setForm((prev) => ({
      ...prev,
      orderCode: "",
      message: "",
    }));
  };

  const normalizedOrderCode = form.orderCode.trim().toUpperCase();
  const looksLikeOrderCode = /^VC-[A-Z0-9-]{4,}$/i.test(normalizedOrderCode);

  return (
    <div id="contact-section" className="vc-contact-page">
      {/* Dải Hero đồng bộ ngôn ngữ thiết kế của Shop & Blog */}
      <header className="vc-contact-hero" aria-labelledby="vc-contact-heading">
        <div className="vc-contact-hero-inner">
          <div className="vc-contact-hero-copy">
            <h1 id="vc-contact-heading" className="vc-contact-heading">
              {lang === "en" ? (
                <>
                  Contact &amp; <span>Support Lab</span>
                </>
              ) : (
                <>
                  Liên hệ &amp; <span>Hỗ trợ Kỹ thuật</span>
                </>
              )}
            </h1>
            <p className="vc-contact-lead">{t("contact.lead")}</p>
          </div>

          <div
            className={`vc-lab-status-pill${labStatus.isOpen ? "" : " is-closed"}`}
            role="status"
            aria-live="polite"
          >
            <span
              className="vc-lab-status-dot vc-loading-pulse"
              data-loading-pulse="true"
            />
            <span>
              {labStatus.isOpen ? t("contact.statusOpen") : t("contact.statusClosed")}
              {" · "}
              {labStatus.timeLabel}
            </span>
          </div>
        </div>
      </header>

      {/* Khối 2 cột: Thẻ thông tin trực tiếp + Form gửi yêu cầu */}
      <div className="vc-contact-body">
        <div className="vc-contact-grid">
          {/* CỘT TRÁI: HOTLINE, EMAIL HỖ TRỢ & GIỜ LÀM VIỆC */}
          <aside className="vc-contact-hub" aria-label={t("nav.contact")}>
            <div className="vc-contact-channels-card">
              {/* 1. Hotline */}
              <div className="vc-ledger-row">
                <div className="vc-ledger-main">
                  <span className="vc-ledger-icon">
                    <SvgPhone />
                  </span>
                  <div className="vc-ledger-body">
                    <div className="vc-ledger-label">{t("contact.hotlineLabel")}</div>
                    <div className="vc-ledger-value">{t("contact.hotlineValue")}</div>
                    <div className="vc-ledger-sub">{t("contact.hotlineSub")}</div>
                  </div>
                </div>
                <div className="vc-ledger-actions">
                  <a
                    href={`tel:${SUPPORT_PHONE_RAW}`}
                    className="vc-contact-action-btn is-primary"
                  >
                    <SvgPhone />
                    <span>{t("contact.callNow")}</span>
                  </a>
                  <button
                    type="button"
                    className={`vc-contact-action-btn${copiedKey === "phone" ? " is-copied" : ""}`}
                    onClick={() => handleCopy("phone", SUPPORT_PHONE_RAW)}
                  >
                    {copiedKey === "phone" ? <SvgCheck /> : <SvgCopy />}
                    <span>
                      {copiedKey === "phone" ? t("contact.copiedBtn") : t("contact.copyBtn")}
                    </span>
                  </button>
                </div>
              </div>

              {/* 2. Email hỗ trợ VoltCoreSupport@gmail.com */}
              <div className="vc-ledger-row">
                <div className="vc-ledger-main">
                  <span className="vc-ledger-icon">
                    <SvgMail />
                  </span>
                  <div className="vc-ledger-body">
                    <div className="vc-ledger-label">{t("contact.emailLabel")}</div>
                    <div className="vc-ledger-value">{SUPPORT_EMAIL}</div>
                    <div className="vc-ledger-sub">{t("contact.emailSub")}</div>
                  </div>
                </div>
                <div className="vc-ledger-actions">
                  <a
                    href={`mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent("[VoltCore Support] Yêu cầu hỗ trợ kỹ thuật / Báo giá linh kiện")}`}
                    className="vc-contact-action-btn is-primary"
                  >
                    <SvgMail />
                    <span>{t("contact.sendEmail")}</span>
                  </a>
                  <button
                    type="button"
                    className={`vc-contact-action-btn${copiedKey === "email" ? " is-copied" : ""}`}
                    onClick={() => handleCopy("email", SUPPORT_EMAIL)}
                  >
                    {copiedKey === "email" ? <SvgCheck /> : <SvgCopy />}
                    <span>
                      {copiedKey === "email" ? t("contact.copiedBtn") : t("contact.copyBtn")}
                    </span>
                  </button>
                </div>
              </div>

              {/* 3. Khung giờ làm việc */}
              <div className="vc-ledger-row">
                <div className="vc-ledger-main">
                  <span className="vc-ledger-icon">
                    <SvgClock />
                  </span>
                  <div className="vc-ledger-body">
                    <div className="vc-ledger-label">{t("contact.hoursLabel")}</div>
                    <div className="vc-ledger-value">{t("contact.hoursValue")}</div>
                    <div className="vc-ledger-sub">{t("contact.hoursSub")}</div>
                  </div>
                </div>
              </div>

              <div className="vc-contact-sla-foot">
                <SvgShield />
                <span>
                  {lang === "en"
                    ? "Direct response from VoltCore hardware & firmware engineers."
                    : "Phản hồi trực tiếp từ đội ngũ kỹ sư phần cứng & firmware VoltCore."}
                </span>
              </div>
            </div>
          </aside>

          {/* CỘT PHẢI: FORM GỬI YÊU CẦU HỖ TRỢ & TƯ VẤN KỸ THUẬT */}
          <div className="vc-contact-form-panel">
            <div className="vc-form-panel-header">
              <h2 className="vc-form-panel-title">{t("contact.formHeading")}</h2>
              <p className="vc-form-routing-line">
                {t("contact.formRoutingNote")}: <strong>{SUPPORT_EMAIL}</strong>
              </p>
            </div>

            {ticketResult ? (
              <div className="vc-ticket-success" role="status" aria-live="polite">
                <div className="vc-ticket-badge-icon">
                  <SvgCheck />
                </div>
                <h3 className="vc-ticket-title">{t("contact.successTitle")}</h3>
                <p className="vc-ticket-desc">{t("contact.successDesc")}</p>

                <div className="vc-ticket-code-box">
                  <div className="vc-ticket-code-meta">
                    <span className="vc-ticket-code-label">{t("contact.ticketLabel")}</span>
                    <span className="vc-ticket-code-val">{ticketResult.ticketCode}</span>
                  </div>
                  <button
                    type="button"
                    className={`vc-contact-action-btn${copiedKey === "ticket" ? " is-copied" : ""}`}
                    onClick={() => handleCopy("ticket", ticketResult.ticketCode)}
                  >
                    {copiedKey === "ticket" ? <SvgCheck /> : <SvgCopy />}
                    <span>
                      {copiedKey === "ticket"
                        ? t("contact.copiedBtn")
                        : t("contact.copyTicketBtn")}
                    </span>
                  </button>
                </div>

                <button
                  type="button"
                  className="vc-submit-btn"
                  onClick={handleResetNewTicket}
                >
                  {t("contact.newRequestBtn")}
                </button>
              </div>
            ) : (
              <form className="vc-contact-form" onSubmit={handleSubmit} noValidate>
                {submitError && (
                  <div className="vc-form-alert-err" role="alert">
                    {submitError}
                  </div>
                )}

                <div className="vc-form-row-2">
                  <div className="vc-field">
                    <label htmlFor={`${baseId}-name`} className="vc-field-label">
                      {t("contact.fieldName")}
                      <span className="vc-field-req">*</span>
                    </label>
                    <input
                      id={`${baseId}-name`}
                      type="text"
                      className="vc-input"
                      autoComplete="name"
                      maxLength={100}
                      placeholder={t("contact.placeholderName")}
                      value={form.fullName}
                      aria-invalid={Boolean(errors.fullName)}
                      aria-describedby={errors.fullName ? `${baseId}-err-name` : undefined}
                      onChange={(e) => updateField("fullName", e.target.value)}
                    />
                    {errors.fullName && (
                      <p id={`${baseId}-err-name`} className="vc-field-error">
                        {errors.fullName}
                      </p>
                    )}
                  </div>

                  <div className="vc-field">
                    <label htmlFor={`${baseId}-phone`} className="vc-field-label">
                      {t("contact.fieldPhone")}
                      <span className="vc-field-req">*</span>
                    </label>
                    <input
                      id={`${baseId}-phone`}
                      type="tel"
                      inputMode="tel"
                      className="vc-input is-mono"
                      autoComplete="tel"
                      maxLength={20}
                      placeholder={t("contact.placeholderPhone")}
                      value={form.phone}
                      aria-invalid={Boolean(errors.phone)}
                      aria-describedby={errors.phone ? `${baseId}-err-phone` : undefined}
                      onChange={(e) => updateField("phone", e.target.value)}
                    />
                    {errors.phone && (
                      <p id={`${baseId}-err-phone`} className="vc-field-error">
                        {errors.phone}
                      </p>
                    )}
                  </div>
                </div>

                <div className="vc-form-row-2">
                  <div className="vc-field">
                    <label htmlFor={`${baseId}-email`} className="vc-field-label">
                      {t("contact.fieldEmail")}
                      <span className="vc-field-req">*</span>
                    </label>
                    <input
                      id={`${baseId}-email`}
                      type="email"
                      inputMode="email"
                      className="vc-input"
                      autoComplete="email"
                      maxLength={254}
                      placeholder={t("contact.placeholderEmail")}
                      value={form.email}
                      aria-invalid={Boolean(errors.email)}
                      aria-describedby={errors.email ? `${baseId}-err-email` : undefined}
                      onChange={(e) => updateField("email", e.target.value)}
                    />
                    {errors.email && (
                      <p id={`${baseId}-err-email`} className="vc-field-error">
                        {errors.email}
                      </p>
                    )}
                  </div>

                  <div className="vc-field">
                    <label htmlFor={`${baseId}-order`} className="vc-field-label">
                      {t("contact.fieldOrderCode")}
                    </label>
                    <div className="vc-order-inline-wrap">
                      <input
                        id={`${baseId}-order`}
                        type="text"
                        className="vc-input is-mono"
                        maxLength={40}
                        placeholder={t("contact.placeholderOrderCode")}
                        value={form.orderCode}
                        onChange={(e) => updateField("orderCode", e.target.value)}
                      />
                      {looksLikeOrderCode && (
                        <button
                          type="button"
                          className="vc-contact-action-btn is-primary"
                          onClick={() =>
                            navigate(`/invoice/${encodeURIComponent(normalizedOrderCode)}`)
                          }
                        >
                          <span>{t("contact.openInvoiceBtn")}</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                <div className="vc-field">
                  <span id={`${baseId}-topic-label`} className="vc-field-label">
                    {t("contact.fieldTopic")}
                    <span className="vc-field-req">*</span>
                  </span>
                  <div
                    className="vc-topic-group"
                    role="radiogroup"
                    aria-labelledby={`${baseId}-topic-label`}
                  >
                    {TOPIC_KEYS.map((key) => {
                      const active = form.topic === key;
                      return (
                        <button
                          key={key}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          className="vc-topic-chip"
                          onClick={() => updateField("topic", key)}
                        >
                          {t(`contact.topics.${key}`)}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="vc-field">
                  <div className="vc-field-label-row">
                    <label htmlFor={`${baseId}-message`} className="vc-field-label">
                      {t("contact.fieldMessage")}
                      <span className="vc-field-req">*</span>
                    </label>
                    <span className="vc-field-counter">{form.message.length} / 3000</span>
                  </div>
                  <textarea
                    id={`${baseId}-message`}
                    className="vc-textarea"
                    maxLength={3000}
                    placeholder={t("contact.placeholderMessage")}
                    value={form.message}
                    aria-invalid={Boolean(errors.message)}
                    aria-describedby={errors.message ? `${baseId}-err-message` : undefined}
                    onChange={(e) => updateField("message", e.target.value)}
                  />
                  {errors.message && (
                    <p id={`${baseId}-err-message`} className="vc-field-error">
                      {errors.message}
                    </p>
                  )}
                </div>

                <button
                  type="submit"
                  className="vc-submit-btn"
                  disabled={submitting}
                >
                  {submitting && (
                    <span
                      className="vc-btn-spinner vc-loading-spinner"
                      data-loading-spinner="true"
                      aria-hidden="true"
                    />
                  )}
                  <span>
                    {submitting ? t("contact.submittingBtn") : t("contact.submitBtn")}
                  </span>
                </button>

                <p className="vc-form-privacy">{t("contact.privacyNote")}</p>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
