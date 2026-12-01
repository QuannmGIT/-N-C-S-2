/* eslint-disable react-refresh/only-export-components -- provider, hook and context are one unit, same shape as toast.jsx */
import { createContext, useContext, useEffect, useState } from "react";

const MOBILE_BREAKPOINT = 768;

function detectIsMobile() {
  if (typeof window === "undefined") return false;
  const width = window.innerWidth;
  if (width <= MOBILE_BREAKPOINT) return true;

  // Nhận diện thêm qua User-Agent của điện thoại khi xoay ngang màn hình nhỏ
  const ua = typeof navigator !== "undefined" ? navigator.userAgent || "" : "";
  const isMobileUA =
    /Android|webOS|iPhone|iPod|BlackBerry|IEMobile|Opera Mini/i.test(ua);
  if (isMobileUA && width <= 920) return true;

  return false;
}

const DeviceContext = createContext({
  isMobile: false,
  isLaptop: true,
  deviceType: "laptop",
});

export function DeviceProvider({ children }) {
  const [isMobile, setIsMobile] = useState(() => detectIsMobile());

  useEffect(() => {
    const handleCheck = () => {
      const next = detectIsMobile();
      setIsMobile((prev) => (prev !== next ? next : prev));
    };

    handleCheck();

    const mql = window.matchMedia(`(max-width: ${MOBILE_BREAKPOINT}px)`);
    window.addEventListener("resize", handleCheck, { passive: true });
    window.addEventListener("orientationchange", handleCheck, { passive: true });
    if (mql.addEventListener) {
      mql.addEventListener("change", handleCheck);
    }

    return () => {
      window.removeEventListener("resize", handleCheck);
      window.removeEventListener("orientationchange", handleCheck);
      if (mql.removeEventListener) {
        mql.removeEventListener("change", handleCheck);
      }
    };
  }, []);

  // Gắn thuộc tính data-device và class trực tiếp lên html / body để CSS nhận diện tức thời
  useEffect(() => {
    const deviceType = isMobile ? "mobile" : "laptop";
    document.documentElement.setAttribute("data-device", deviceType);
    document.body.classList.toggle("is-mobile-ui", isMobile);
    document.body.classList.toggle("is-laptop-ui", !isMobile);
  }, [isMobile]);

  // Tự động nạp bộ stylesheet dành riêng cho giao diện điện thoại (/styles/mobile.css)
  useEffect(() => {
    const id = "voltcore-mobile-stylesheet";
    if (!document.getElementById(id)) {
      const link = document.createElement("link");
      link.id = id;
      link.rel = "stylesheet";
      link.href = "/styles/mobile.css";
      document.head.appendChild(link);
    }
  }, []);

  return (
    <DeviceContext.Provider
      value={{
        isMobile,
        isLaptop: !isMobile,
        deviceType: isMobile ? "mobile" : "laptop",
      }}
    >
      {children}
    </DeviceContext.Provider>
  );
}

export function useDevice() {
  return useContext(DeviceContext);
}
