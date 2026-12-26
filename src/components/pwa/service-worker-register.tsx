"use client";

import { useEffect } from "react";
import { initPwaInstallListener } from "@/lib/pwa-install";

export function ServiceWorkerRegister() {
  useEffect(() => {
    initPwaInstallListener();

    if (
      typeof window === "undefined" ||
      !("serviceWorker" in navigator) ||
      process.env.NODE_ENV !== "production"
    ) {
      return;
    }

    navigator.serviceWorker.register("/sw.js").catch(() => {
      // Abaikan jika browser menolak registrasi service worker.
    });
  }, []);

  return null;
}
