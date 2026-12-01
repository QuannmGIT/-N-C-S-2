import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import favor from "/assets/icons/fav.svg";
import { vnd } from "../lib/format.js";
import { useTranslation } from "../lib/i18n.jsx";
import { useTheme } from "../lib/theme.jsx";
import { useDevice } from "../lib/device.jsx";
import { withImageWidth } from "../lib/imageOptimize.js";

const MONO = "'JetBrains Mono', 'Fira Code', monospace";

const PRODUCT_FALLBACK_MAP = {
  // DB Canonical Slugs
  esp32s3: "/assets/products/ESP32-S3-DevKitC-1.png",
  nano: "/assets/products/Arduino Nano Every.png",
  lora32: "/assets/products/LoRa32 SX1276 Module.png",
  ov7670: "/assets/products/Camera OV7670 Module.png",
  esp8266: "/assets/products/ESP8266 NodeMCU v3.jpg",
  oled128: "/assets/products/OLED 1.3 SH1106.png",
  tft24: "/assets/products/TFT 2.4 ILI9341.png",
  lcd16: "/assets/products/LCD 16x2 with I2C.png",
  epaper: "/assets/products/E-Paper 2.9 HAT.png",
  servo: "/assets/products/MG996R Servo Motor.png",
  stepper: "/assets/products/NEMA 17 Stepper Motor.png",
  bms3s: "/assets/products/BMS 3S 40A Module.png",
  psu: "/assets/products/RD6006 Power Supply Module.png",
  multimeter: "/assets/products/UT61E Digital Multimeter.png",
  heatgun: "/assets/products/858D Hot Air Rework.png",
  logic8: "/assets/products/Logic Analyzer 8CH.png",
  // Full name Slugs
  "esp32-s3-devkitc-1": "/assets/products/ESP32-S3-DevKitC-1.png",
  "arduino-nano-every": "/assets/products/Arduino Nano Every.png",
  "lora32-sx1276-module": "/assets/products/LoRa32 SX1276 Module.png",
  "camera-ov7670-module": "/assets/products/Camera OV7670 Module.png",
  "esp8266-nodemcu-v3": "/assets/products/ESP8266 NodeMCU v3.jpg",
  "oled-1-3-sh1106": "/assets/products/OLED 1.3 SH1106.png",
  "tft-2-4-ili9341": "/assets/products/TFT 2.4 ILI9341.png",
  "lcd-16x2-with-i2c": "/assets/products/LCD 16x2 with I2C.png",
  "e-paper-2-9-hat": "/assets/products/E-Paper 2.9 HAT.png",
  "mg996r-servo-motor": "/assets/products/MG996R Servo Motor.png",
  "nema-17-stepper-motor": "/assets/products/NEMA 17 Stepper Motor.png",
  "bms-3s-40a-module": "/assets/products/BMS 3S 40A Module.png",
  "rd6006-power-supply-module": "/assets/products/RD6006 Power Supply Module.png",
  "ut61e-digital-multimeter": "/assets/products/UT61E Digital Multimeter.png",
  "858d-hot-air-rework": "/assets/products/858D Hot Air Rework.png",
  "logic-analyzer-8ch": "/assets/products/Logic Analyzer 8CH.png",
};

export default function ProductCard({ product, onAdd, onToast }) {
  const { t } = useTranslation();
  const { isDark } = useTheme();
  const { isMobile } = useDevice();
  const navigate = useNavigate();

  const [wished, setWished] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [failedKey, setFailedKey] = useState(null);
  const [loadedKey, setLoadedKey] = useState(null);
  const [qty, setQty] = useState(1);

  const imgIdentity = `${product?.slug || ""}|${product?.img || ""}`;
  const imgError = failedKey === imgIdentity;
  const fallbackUrl = PRODUCT_FALLBACK_MAP[product.slug] || "/assets/products/Microcontrollers.png";
  const currentImg = imgError ? fallbackUrl : product.img || fallbackUrl;
  const cardThumbImg = withImageWidth(currentImg, 400);
  const modalDetailImg = withImageWidth(currentImg, 720);
  const imgLoaded = loadedKey === imgIdentity;

  const toggleWish = (e) => {
    e.stopPropagation();
    const next = !wished;
    setWished(next);
    onToast?.(next ? t("shop.addedWishlist") : t("shop.removedWishlist"));
  };

  const handleImageError = () => {
    if (!imgError) {
      setFailedKey(imgIdentity);
    }
  };

  // Đóng modal khi bấm phím ESC và khóa cuộn nền khi modal đang mở
  useEffect(() => {
    if (!showModal) return undefined;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (e) => {
      if (e.key === "Escape") setShowModal(false);
    };
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [showModal]);

  // Chuyển sang trang Blog và tự động tìm bài viết gần đúng với tên sản phẩm
  const handleAboutDevice = (e) => {
    e.stopPropagation();
    setShowModal(false);
    navigate(`/blog?q=${encodeURIComponent(product.name)}`);
  };

  // Bảng màu đồng bộ qua CSS Custom Properties của hệ thống Theme
  const mui = {
    backdropBg: "var(--backdrop-bg)",
    modalBg: "var(--card-solid)",
    modalBorder: "1px solid var(--border-strong)",
    modalShadow: "var(--shadow-modal)",
    stageBg: "var(--input-bg)",
    stageBorder: "1px solid var(--border)",
    imgShadow: "drop-shadow(0 10px 18px rgba(0, 0, 0, 0.22))",
    closeBg: "var(--subtle-bg)",
    closeBorder: "var(--border-strong)",
    closeColor: "var(--text-sub)",
    brandColor: "var(--accent)",
    brandBg: "var(--accent-soft)",
    brandBorder: "1px solid var(--accent-border)",
    stockIn: "var(--status-ok)",
    stockOut: "var(--status-err)",
    titleColor: "var(--text-heading)",
    priceColor: "var(--accent)",
    oldPriceColor: "var(--text-muted)",
    specsBg: "var(--option-bg)",
    specsBorder: "1px solid var(--border)",
    specsLabel: "var(--text-muted)",
    specsText: "var(--text-sub)",
    mutedText: "var(--text-muted)",
    qtyBg: "var(--input-bg)",
    qtyBorder: "1px solid var(--border-strong)",
    qtyText: "var(--text)",
    primaryBg: "var(--accent)",
    primaryText: "var(--accent-contrast)",
    primaryShadow: "var(--accent-shadow)",
    aboutBg: "var(--accent-soft)",
    aboutBorder: "1px solid var(--accent-border)",
    aboutColor: "var(--accent)",
    wishBg: wished ? "var(--status-err-bg)" : "var(--subtle-bg)",
    wishBorder: wished ? "1px solid var(--status-err)" : "1px solid var(--border-strong)",
  };

  const stockColor = product.stock > 0 ? mui.stockIn : mui.stockOut;

  return (
    <>
      <div
        className="product-card"
        role="button"
        tabIndex={0}
        onClick={() => setShowModal(true)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            setShowModal(true);
          }
        }}
        style={{ transition: "all 0.2s ease", cursor: "pointer" }}
        title={t("shop.viewDetails")}
      >
        <div
          className="product-img"
          style={{ cursor: "pointer", position: "relative" }}
        >
          <img
            src={cardThumbImg}
            alt={product.name}
            className="main-img"
            width="240"
            height="180"
            onLoad={() => setLoadedKey(imgIdentity)}
            onError={handleImageError}
            loading="lazy"
            decoding="async"
            style={{
              opacity: imgLoaded ? 1 : 0.01,
              transition: "opacity 0.22s ease-out, transform 0.3s ease",
            }}
          />
          {product.badge ? (
            <span className={`product-badge ${product.badge}`}>
              {product.badge.toUpperCase()}
            </span>
          ) : null}
          <button
            type="button"
            className={`wishlist-btn${wished ? " active" : ""}`}
            aria-label={`Yêu thích ${product.name}`}
            aria-pressed={wished}
            onClick={toggleWish}
          >
            <img src={favor} alt="" />
          </button>
        </div>
        <div className="product-info">
          <span className="product-brand">{product.brand}</span>
          <h3 className="product-name" style={{ cursor: "pointer" }}>
            {product.name}
          </h3>
          <p className="product-specs">{product.specs}</p>
          <div className="product-bottom">
            <div className="product-price">
              <span className="price-new">{vnd(product.price)}</span>
              {product.oldPrice ? (
                <span className="price-old">{vnd(product.oldPrice)}</span>
              ) : null}
            </div>
            <button
              type="button"
              className="add-btn"
              onClick={(e) => {
                e.stopPropagation();
                onAdd(product, e.currentTarget);
              }}
              title={t("shop.quickAdd")}
            >
              +
            </button>
          </div>
        </div>
      </div>

      {/* PORTAL RA BODY ĐỂ LUÔN CĂN GIỮA MÀN HÌNH & LÀM MỜ TOÀN BỘ XUNG QUANH */}
      {showModal &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label={product.name}
            style={{
              position: "fixed",
              inset: 0,
              width: "100vw",
              height: "100dvh",
              backgroundColor: mui.backdropBg,
              backdropFilter: "blur(10px)",
              WebkitBackdropFilter: "blur(10px)",
              zIndex: 99999,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              padding: isMobile ? "12px" : "24px",
              boxSizing: "border-box",
              animation: "vcModalFadeIn 0.18s ease-out",
            }}
            onClick={(e) => {
              if (e.target === e.currentTarget) setShowModal(false);
            }}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              style={{
                background: mui.modalBg,
                border: mui.modalBorder,
                borderRadius: isMobile ? "14px" : "18px",
                width: "100%",
                maxWidth: "780px",
                maxHeight: isMobile ? "88dvh" : "86dvh",
                overflowY: "auto",
                margin: "auto",
                boxShadow: mui.modalShadow,
                position: "relative",
                color: mui.titleColor,
                fontFamily: MONO,
                animation: "vcModalScaleIn 0.2s cubic-bezier(0.16, 1, 0.3, 1)",
              }}
            >
              {/* Nút đóng modal */}
              <button
                type="button"
                onClick={() => setShowModal(false)}
                aria-label={t("common.close")}
                style={{
                  position: "absolute",
                  top: "14px",
                  right: "16px",
                  background: mui.closeBg,
                  border: `1px solid ${mui.closeBorder}`,
                  color: mui.closeColor,
                  width: "34px",
                  height: "34px",
                  borderRadius: "50%",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  cursor: "pointer",
                  fontSize: "1rem",
                  fontWeight: 700,
                  transition: "all 0.15s",
                  zIndex: 10,
                }}
              >
                ✕
              </button>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: isMobile
                    ? "minmax(0, 1fr)"
                    : "minmax(250px, 0.95fr) minmax(280px, 1.15fr)",
                  gap: isMobile ? "18px" : "26px",
                  padding: isMobile ? "20px 18px" : "28px",
                }}
              >
                {/* KHUNG HÌNH ẢNH LỚN CỦA SẢN PHẨM */}
                <div
                  style={{
                    background: mui.stageBg,
                    borderRadius: "14px",
                    border: mui.stageBorder,
                    padding: isMobile ? "18px" : "24px",
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    justifyContent: "center",
                    minHeight: isMobile ? "200px" : "270px",
                    position: "relative",
                  }}
                >
                  <img
                    src={modalDetailImg}
                    alt={product.name}
                    width="420"
                    height="300"
                    decoding="async"
                    onError={handleImageError}
                    style={{
                      maxWidth: "100%",
                      maxHeight: isMobile ? "200px" : "260px",
                      objectFit: "contain",
                      filter: mui.imgShadow,
                    }}
                  />
                  {product.badge && (
                    <span
                      style={{
                        position: "absolute",
                        top: "12px",
                        left: "12px",
                        padding: "4px 10px",
                        fontSize: "0.7rem",
                        fontWeight: 700,
                        borderRadius: "100px",
                        background:
                          product.badge === "sale"
                            ? "var(--status-err)"
                            : product.badge === "hot"
                            ? "var(--status-warn)"
                            : mui.primaryBg,
                        color:
                          product.badge === "sale"
                            ? "var(--on-solid)"
                            : product.badge === "hot"
                            ? "var(--solid-btn-text)"
                            : mui.primaryText,
                      }}
                    >
                      {product.badge.toUpperCase()}
                    </span>
                  )}
                  <div
                    style={{
                      marginTop: "14px",
                      fontSize: "0.72rem",
                      color: mui.mutedText,
                      textAlign: "center",
                    }}
                  >
                    {t("shop.authenticated")}
                  </div>
                </div>

                {/* THÔNG TIN CHI TIẾT SẢN PHẨM */}
                <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", gap: "16px" }}>
                  <div>
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "8px",
                        marginBottom: "10px",
                        flexWrap: "wrap",
                        paddingRight: "32px",
                      }}
                    >
                      <span
                        style={{
                          fontSize: "0.72rem",
                          fontWeight: 700,
                          color: mui.brandColor,
                          background: mui.brandBg,
                          padding: "3px 9px",
                          borderRadius: "6px",
                          border: mui.brandBorder,
                        }}
                      >
                        {product.brand || "VoltCore"}
                      </span>
                      <span
                        style={{
                          fontSize: "0.73rem",
                          fontWeight: 600,
                          color: stockColor,
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "5px",
                        }}
                      >
                        <span
                          style={{
                            width: "7px",
                            height: "7px",
                            borderRadius: "50%",
                            background: stockColor,
                            display: "inline-block",
                          }}
                        />
                        {product.stock > 0
                          ? t("shop.stockRemaining", { count: product.stock })
                          : t("shop.outOfStock")}
                      </span>
                    </div>

                    <h2
                      style={{
                        fontSize: isMobile ? "1.12rem" : "1.3rem",
                        fontWeight: 800,
                        color: mui.titleColor,
                        margin: "0 0 10px",
                        lineHeight: 1.35,
                      }}
                    >
                      {product.name}
                    </h2>

                    <div
                      style={{
                        display: "flex",
                        alignItems: "baseline",
                        gap: "10px",
                        marginBottom: "16px",
                      }}
                    >
                      <span
                        style={{
                          fontSize: isMobile ? "1.28rem" : "1.45rem",
                          fontWeight: 800,
                          color: mui.priceColor,
                        }}
                      >
                        {vnd(product.price)}
                      </span>
                      {product.oldPrice && (
                        <span
                          style={{
                            fontSize: "0.9rem",
                            color: mui.oldPriceColor,
                            textDecoration: "line-through",
                          }}
                        >
                          {vnd(product.oldPrice)}
                        </span>
                      )}
                    </div>

                    {/* Thông số kỹ thuật */}
                    <div
                      style={{
                        background: mui.specsBg,
                        border: mui.specsBorder,
                        borderRadius: "10px",
                        padding: "12px 14px",
                      }}
                    >
                      <div
                        style={{
                          fontSize: "0.74rem",
                          color: mui.specsLabel,
                          fontWeight: 700,
                          marginBottom: "6px",
                          letterSpacing: "0.04em",
                        }}
                      >
                        {t("shop.specs").toUpperCase()}:
                      </div>
                      <p
                        style={{
                          fontSize: "0.83rem",
                          color: mui.specsText,
                          margin: 0,
                          lineHeight: 1.55,
                        }}
                      >
                        {product.specs ||
                          "Linh kiện điện tử cao cấp, kiểm định chất lượng nghiêm ngặt bởi VoltCore Lab."}
                      </p>
                    </div>
                  </div>

                  {/* Bộ đếm số lượng, nút Thêm vào giỏ, Yêu thích & About Device */}
                  <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                      <span style={{ fontSize: "0.78rem", color: mui.specsLabel }}>
                        {t("shop.quantity")}
                      </span>
                      <div
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          background: mui.qtyBg,
                          border: mui.qtyBorder,
                          borderRadius: "8px",
                        }}
                      >
                        <button
                          type="button"
                          onClick={() => setQty((prev) => Math.max(1, prev - 1))}
                          style={{
                            background: "transparent",
                            border: "none",
                            color: mui.qtyText,
                            width: "30px",
                            height: "30px",
                            cursor: "pointer",
                            fontSize: "1rem",
                            fontWeight: 700,
                          }}
                        >
                          −
                        </button>
                        <span
                          style={{
                            width: "34px",
                            textAlign: "center",
                            fontSize: "0.86rem",
                            fontWeight: 700,
                            color: mui.qtyText,
                          }}
                        >
                          {qty}
                        </span>
                        <button
                          type="button"
                          onClick={() => setQty((prev) => prev + 1)}
                          style={{
                            background: "transparent",
                            border: "none",
                            color: mui.qtyText,
                            width: "30px",
                            height: "30px",
                            cursor: "pointer",
                            fontSize: "1rem",
                            fontWeight: 700,
                          }}
                        >
                          +
                        </button>
                      </div>
                    </div>

                    <div style={{ display: "flex", gap: "10px" }}>
                      <button
                        type="button"
                        onClick={(e) => {
                          for (let i = 0; i < qty; i++) {
                            onAdd(product, e.currentTarget);
                          }
                          setShowModal(false);
                        }}
                        style={{
                          flex: 1,
                          background: mui.primaryBg,
                          color: mui.primaryText,
                          border: "none",
                          borderRadius: "9px",
                          padding: "11px 18px",
                          fontFamily: MONO,
                          fontWeight: 800,
                          fontSize: "0.85rem",
                          cursor: "pointer",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          gap: "8px",
                          boxShadow: mui.primaryShadow,
                          transition: "transform 0.15s ease",
                        }}
                      >
                        🛒 {t("shop.addToCart")}
                      </button>

                      <button
                        type="button"
                        onClick={toggleWish}
                        style={{
                          background: mui.wishBg,
                          border: mui.wishBorder,
                          borderRadius: "9px",
                          width: "44px",
                          flexShrink: 0,
                          cursor: "pointer",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                        }}
                        title={t("shop.addedWishlist")}
                      >
                        <img
                          src={favor}
                          alt=""
                          style={{
                            width: 18,
                            height: 18,
                            filter: wished
                              ? "brightness(0) saturate(100%) invert(31%) sepia(93%) saturate(3825%) hue-rotate(345deg) brightness(96%) contrast(94%)"
                              : isDark
                              ? "none"
                              : "brightness(0.2)",
                          }}
                        />
                      </button>
                    </div>

                    {/* NÚT ABOUT DEVICE: NHẢY SANG BLOG & TÌM BÀI VIẾT GẦN ĐÚNG VỚI SẢN PHẨM */}
                    <button
                      type="button"
                      onClick={handleAboutDevice}
                      title={t("shop.aboutDeviceTooltip")}
                      style={{
                        width: "100%",
                        background: mui.aboutBg,
                        border: mui.aboutBorder,
                        color: mui.aboutColor,
                        borderRadius: "9px",
                        padding: "10px 16px",
                        fontFamily: MONO,
                        fontWeight: 700,
                        fontSize: "0.83rem",
                        cursor: "pointer",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: "8px",
                        transition: "all 0.15s ease",
                      }}
                    >
                      <span>📖</span>
                      <span>{t("shop.aboutDevice")}</span>
                      <span style={{ fontSize: "0.9rem" }}>→</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <style>{`
              @keyframes vcModalFadeIn {
                from { opacity: 0; }
                to { opacity: 1; }
              }
              @keyframes vcModalScaleIn {
                from { opacity: 0; transform: scale(0.95) translateY(8px); }
                to { opacity: 1; transform: scale(1) translateY(0); }
              }
            `}</style>
          </div>,
          document.body
        )}
    </>
  );
}
