"use client";

import Image from "next/image";
import { useEffect, useState } from "react";

const noticeKey = "sasaoupa:cookie-notice";

export function CookieBanner() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    try {
      setVisible(localStorage.getItem(noticeKey) !== "seen");
    } catch {
      setVisible(true);
    }
  }, []);

  function dismiss() {
    setVisible(false);
    try {
      localStorage.setItem(noticeKey, "seen");
    } catch {
      // The notice can still be closed when storage is disabled.
    }
  }

  if (!visible) return null;

  return (
    <aside className="cookie-banner" aria-labelledby="cookie-banner-title">
      <Image className="cookie-banner-art" src="/arcade-cookie.webp" alt="" width={192} height={192} unoptimized />
      <div>
        <h2 id="cookie-banner-title">Cookies</h2>
        <p>Sasaoupa utilise des cookies pour te garder connecté.</p>
      </div>
      <button className="button secondary" type="button" onClick={dismiss}>Compris</button>
    </aside>
  );
}
