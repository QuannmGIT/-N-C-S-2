import { useEffect } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import { useLanguage } from "../lib/i18n.jsx";
import "../styles/warranty-modal.css";

function SvgShieldCheck() {
  return (
    <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
      <path d="m9 12 2 2 4-4" />
    </svg>
  );
}

function SvgCheckCircle() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="10" />
      <path d="m9 12 2 2 4-4" />
    </svg>
  );
}

function SvgAlertCircle() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="10" />
      <line x1="12" y1="8" x2="12" y2="12" />
      <line x1="12" y1="16" x2="12.01" y2="16" />
    </svg>
  );
}

function SvgClockFast() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="10" />
      <polyline points="12 6 12 12 16 14" />
    </svg>
  );
}

function SvgClose() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <line x1="18" y1="6" x2="6" y2="18" />
      <line x1="6" y1="6" x2="18" y2="18" />
    </svg>
  );
}

export default function WarrantyModal({ open, onClose }) {
  const { lang } = useLanguage();
  const isEn = lang === "en";
  const navigate = useNavigate();

  useEffect(() => {
    if (!open) return undefined;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, onClose]);

  if (!open || typeof document === "undefined") return null;

  const handleRequestSupport = () => {
    onClose();
    navigate("/contact");
  };

  return createPortal(
    <div
      className="vc-warranty-backdrop"
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="vc-warranty-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="vc-warranty-modal-title"
      >
        <div className="vc-warranty-header">
          <div className="vc-warranty-title-wrap">
            <span className="vc-warranty-shield">
              <SvgShieldCheck />
            </span>
            <div>
              <h2 id="vc-warranty-modal-title" className="vc-warranty-title">
                {isEn
                  ? "1-Year Official Hardware Warranty Policy"
                  : "Chính sách Bảo hành Linh kiện 1 Năm (12 Tháng)"}
              </h2>
              <p className="vc-warranty-sub">
                {isEn
                  ? "Manufacturer-aligned warranty coverage & electronic invoice verification at VoltCore Lab."
                  : "Áp dụng theo tiêu chuẩn nhà sản xuất bán dẫn & kích hoạt bảo hành điện tử theo mã đơn VC-..."}
              </p>
            </div>
          </div>

          <button
            type="button"
            className="vc-warranty-close"
            onClick={onClose}
            aria-label={isEn ? "Close" : "Đóng"}
          >
            <SvgClose />
          </button>
        </div>

        <div className="vc-warranty-body">
          <div className="vc-warranty-highlights">
            <div className="vc-warranty-pill-box">
              <div className="vc-warranty-pill-val">
                {isEn ? "12 Months" : "12 Tháng"}
              </div>
              <div className="vc-warranty-pill-lbl">
                {isEn
                  ? "Standard hardware & instrument warranty"
                  : "Bảo hành tiêu chuẩn bo mạch, module & thiết bị đo"}
              </div>
            </div>

            <div className="vc-warranty-pill-box">
              <div className="vc-warranty-pill-val">
                {isEn ? "30-Day 1:1" : "1 Đổi 1 (30 ngày)"}
              </div>
              <div className="vc-warranty-pill-lbl">
                {isEn
                  ? "Instant replacement for factory DOA defects"
                  : "Đổi mới ngay nếu phát sinh lỗi kỹ thuật nhà sản xuất"}
              </div>
            </div>

            <div className="vc-warranty-pill-box">
              <div className="vc-warranty-pill-val">
                {isEn ? "24 – 48h Lab" : "24 – 48 Giờ"}
              </div>
              <div className="vc-warranty-pill-lbl">
                {isEn
                  ? "Bench verification & free 2-way return shipping"
                  : "Kiểm định nhanh tại Phòng Lab & miễn phí ship 2 chiều"}
              </div>
            </div>
          </div>

          <div className="vc-warranty-clause">
            <h3 className="vc-warranty-sec-title is-ok">
              <SvgCheckCircle />
              <span>
                {isEn
                  ? "1. Eligible Warranty Conditions"
                  : "1. Phạm vi & Điều kiện bảo hành hợp lệ"}
              </span>
            </h3>
            <ul className="vc-warranty-list">
              {isEn ? (
                <>
                  <li>
                    <strong>12-month coverage from invoice date:</strong> Applies to microcontrollers (ESP32, STM32, Arduino), display modules (OLED, TFT, E-Paper, LCD), wireless transceivers, BMS boards, lab power supplies, multimeters, and rework stations.
                  </li>
                  <li>
                    <strong>Electronic warranty lookup:</strong> Verified directly via your order code (<code>VC-...</code>), registered phone number, or email — no paper receipt required.
                  </li>
                  <li>
                    <strong>Manufacturer defect scope:</strong> Covers IC/silicon failures, USB-UART bridge faults, internal regulator defects, and dead I2C/SPI/ADC/PWM peripherals when operated within rated datasheet specifications, with intact VoltCore warranty seals/serials.
                  </li>
                </>
              ) : (
                <>
                  <li>
                    <strong>Thời hạn 12 tháng kể từ ngày mua:</strong> Áp dụng cho bo mạch vi điều khiển (ESP32, STM32, Arduino), màn hình hiển thị (OLED, TFT, E-Paper, LCD), module thu phát không dây, mạch BMS, bộ nguồn Lab, đồng hồ vạn năng và trạm khò hàn.
                  </li>
                  <li>
                    <strong>Bảo hành điện tử tiện lợi:</strong> Tra cứu trực tiếp qua mã đơn hàng (<code>VC-...</code>), số điện thoại hoặc email đặt hàng trên hệ thống VoltCore mà không cần giữ phiếu giấy.
                  </li>
                  <li>
                    <strong>Lỗi kỹ thuật từ nhà sản xuất:</strong> Hư hỏng tự thân của chip bán dẫn, lỗi IC nạp USB-UART, lỗi khối nguồn nội hoặc ngoại vi ADC/I2C/SPI/PWM khi cấp đúng dải điện áp định mức trong Datasheet và tem bảo hành/mã PCB còn nguyên vẹn.
                  </li>
                </>
              )}
            </ul>
          </div>

          <div className="vc-warranty-clause">
            <h3 className="vc-warranty-sec-title is-err">
              <SvgAlertCircle />
              <span>
                {isEn
                  ? "2. Exclusions (Manufacturer-Standard Non-Warranty Cases)"
                  : "2. Các trường hợp từ chối bảo hành (Theo chuẩn hãng)"}
              </span>
            </h3>
            <ul className="vc-warranty-list">
              {isEn ? (
                <>
                  <li>
                    <strong>Electrical overstress &amp; reverse polarity:</strong> Applying over-voltage (e.g., feeding 5V/12V directly into 3.3V-only VCC/GPIO pins), reverse polarity (<code>VCC/GND</code>), output short-circuits, or ESD/surge damage causing burnt ICs, bulged capacitors, or lifted PCB traces.
                  </li>
                  <li>
                    <strong>Physical or thermal modification:</strong> Cracked display glass (OLED/LCD/TFT/E-Paper), broken USB connectors, bent/snapped headers, or unauthorized hot-air desoldering/reworking of original onboard ICs.
                  </li>
                  <li>
                    <strong>Environmental damage &amp; consumables:</strong> Liquid ingress, chemical corrosion, severe oxidation, or natural wear of consumable parts (soldering tips, heating cores, test leads, natural battery cycle degradation).
                  </li>
                </>
              ) : (
                <>
                  <li>
                    <strong>Quá áp, ngược cực hoặc chập tải:</strong> Cấp vượt điện áp định mức (như cấp 5V/12V trực tiếp vào chân nguồn/logic 3.3V), đấu ngược cực <code>VCC / GND</code>, chập ngõ ra hoặc xung tĩnh điện/sét lan truyền làm nổ/cháy đen IC, phù tụ, đứt đường mạch đồng.
                  </li>
                  <li>
                    <strong>Biến dạng cơ lý &amp; can thiệp phần cứng:</strong> Nứt vỡ tấm nền kính (OLED, LCD, TFT, E-Paper), gãy cổng USB, cong gãy chân cắm hoặc tự ý khò tháo, thay đổi linh kiện gốc trên bo mạch.
                  </li>
                  <li>
                    <strong>Môi trường &amp; vật tư tiêu hao:</strong> Mạch vào nước, ẩm mốc oxy hóa nặng, hóa chất ăn mòn; hoặc hao mòn tự nhiên của phụ kiện tiêu hao (mũi hàn, ruột nhiệt, dây đo đứt gãy cơ học, pin Lithium giảm dung lượng theo chu kỳ nạp xả).
                  </li>
                </>
              )}
            </ul>
          </div>

          <div className="vc-warranty-clause">
            <h3 className="vc-warranty-sec-title is-info">
              <SvgClockFast />
              <span>
                {isEn
                  ? "3. Claim Process & Turnaround Commitment"
                  : "3. Quy trình tiếp nhận & Cam kết xử lý"}
              </span>
            </h3>
            <ul className="vc-warranty-list">
              {isEn ? (
                <>
                  <li>
                    Submit your order code <code>VC-...</code> and symptom description via the <strong>Contact Lab</strong> page, email <strong>VoltCoreSupport@gmail.com</strong>, or hotline <strong>0702342997</strong>.
                  </li>
                  <li>
                    Eligible hardware is replaced 1-for-1 (or refunded/upgraded if discontinued) within <strong>24 – 48 business hours</strong> of receipt at VoltCore Lab.
                  </li>
                </>
              ) : (
                <>
                  <li>
                    Gửi mã đơn hàng <code>VC-...</code> kèm mô tả triệu chứng qua trang <strong>Liên hệ</strong>, email <strong>VoltCoreSupport@gmail.com</strong> hoặc Hotline <strong>0702342997</strong>.
                  </li>
                  <li>
                    Phòng Lab kiểm tra và phản hồi kết quả trong <strong>24 – 48 giờ làm việc</strong>; đổi ngay sản phẩm mới tương đương (hoặc hoàn tiền 100% nếu mã linh kiện ngừng sản xuất).
                  </li>
                </>
              )}
            </ul>
          </div>
        </div>

        <div className="vc-warranty-footer">
          <span className="vc-warranty-foot-note">
            Hotline: 0702342997 · VoltCoreSupport@gmail.com
          </span>
          <div className="vc-warranty-foot-actions">
            <button
              type="button"
              className="vc-warranty-btn-secondary"
              onClick={handleRequestSupport}
            >
              {isEn ? "Submit Warranty Request →" : "Gửi yêu cầu bảo hành →"}
            </button>
            <button
              type="button"
              className="vc-warranty-btn-primary"
              onClick={onClose}
            >
              {isEn ? "Close" : "Đã hiểu"}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
