import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useCart, changeQty, removeItem, clearCart } from "../lib/cart.js";
import { vnd } from "../lib/format.js";
import { useToast } from "../lib/toast.jsx";
import { useTranslation } from "../lib/i18n.jsx";
import { withImageWidth } from "../lib/imageOptimize.js";
import carts from "/assets/icons/cart.svg";

export default function CartDrawer({ open, onClose }) {
  const cart = useCart();
  const toast = useToast();
  const navigate = useNavigate();
  const { t } = useTranslation();

  const subtotal = cart.reduce((s, i) => s + i.price * i.qty, 0);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [open, onClose]);

  return (
    <>
      <div
        className={`cart-overlay${open ? " open" : ""}`}
        aria-hidden="true"
        onClick={onClose}
      />
      <aside
        className={`cart-drawer${open ? " open" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-label={t("cart.title")}
        aria-hidden={!open}
      >
        <div className="cart-header">
          <h2>
            <img
              src={carts}
              alt=""
              className="cart-icon cart-icon-light"
            />{" "}
            {t("cart.title")}
          </h2>
          <button
            type="button"
            className="cart-close"
            aria-label={t("common.close")}
            onClick={onClose}
          >
            ✕
          </button>
        </div>

        <div className="cart-items">
          {cart.length === 0 ? (
            <div className="cart-empty">
              <div className="cart-empty-icon">
                <img src={carts} alt="" />
              </div>
              <div>{t("cart.empty")}</div>
              <div style={{ fontSize: "0.8rem", color: "var(--text-muted)" }}>
                {t("cart.emptyDesc")}
              </div>
            </div>
          ) : (
            cart.map((item) => (
              <div className="cart-item" key={item.id}>
                <div className="cart-item-img">
                  <img
                    src={withImageWidth(item.img, 120)}
                    alt={item.name}
                    width="56"
                    height="56"
                    loading="lazy"
                    decoding="async"
                    onError={(e) => {
                      e.target.src = "/assets/products/Microcontrollers.png";
                    }}
                  />
                </div>
                <div>
                  <div className="cart-item-name">{item.name}</div>
                  <div className="cart-item-price">{vnd(item.price)}</div>
                </div>
                <div className="cart-item-controls">
                  <button
                    type="button"
                    className="qty-btn"
                    aria-label={`Tăng số lượng ${item.name}`}
                    onClick={() => changeQty(item.id, 1)}
                  >
                    +
                  </button>
                  <span className="qty-val">{item.qty}</span>
                  <button
                    type="button"
                    className="qty-btn"
                    aria-label={`Giảm số lượng ${item.name}`}
                    onClick={() => changeQty(item.id, -1)}
                  >
                    −
                  </button>
                  <button
                    type="button"
                    className="remove-btn"
                    onClick={() => removeItem(item.id)}
                  >
                    ✕ {t("cart.remove")}
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        <div
          className="cart-footer"
          style={{ display: cart.length ? "block" : "none" }}
        >
          <div className="cart-subtotal">
            <span>{t("cart.subtotal")}</span>
            <span>{vnd(subtotal)}</span>
          </div>
          <button
            type="button"
            className="checkout-btn"
            onClick={() => {
              if (cart.length === 0) {
                toast(t("cart.empty"));
                return;
              }
              onClose();
              navigate("/checkout");
            }}
          >
            {t("cart.checkout")} →
          </button>
          <button type="button" className="clear-btn" onClick={() => clearCart()}>
            {t("cart.clear")}
          </button>
        </div>
      </aside>
    </>
  );
}
