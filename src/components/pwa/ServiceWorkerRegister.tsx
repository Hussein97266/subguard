"use client";

import { useEffect } from "react";

export function ServiceWorkerRegister() {
  useEffect(() => {
    if (
      typeof window === "undefined" ||
      typeof navigator === "undefined" ||
      typeof navigator.serviceWorker?.register !== "function"
    ) {
      return;
    }

    const sw = navigator.serviceWorker;
    const registerSw = () => {
      sw.register("/sw.js", { scope: "/" }).catch(() => {
        // Ignore service worker registration errors in unsupported environments
      });
    };

    if (document.readyState === "complete") {
      registerSw();
      return;
    }

    window.addEventListener("load", registerSw, { once: true });
    return () => {
      window.removeEventListener("load", registerSw);
    };
  }, []);

  return null;
}
