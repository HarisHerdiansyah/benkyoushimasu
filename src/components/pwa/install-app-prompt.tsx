"use client";

import { useSyncExternalStore } from "react";
import { Download, Share, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  dismissPwaInstall,
  getPwaInstallServerSnapshot,
  getPwaInstallSnapshot,
  subscribePwaInstall,
  triggerPwaInstall,
} from "@/lib/pwa-install";

interface InstallAppPromptProps {
  variant?: "banner" | "sidebar" | "compact";
}

export function InstallAppPrompt({
  variant = "banner",
}: InstallAppPromptProps) {
  const snapshot = useSyncExternalStore(
    subscribePwaInstall,
    getPwaInstallSnapshot,
    getPwaInstallServerSnapshot,
  );

  if (snapshot.isStandalone) {
    return null;
  }

  if (variant === "sidebar") {
    if (!snapshot.canNativeInstall) {
      return null;
    }

    return (
      <Button
        type="button"
        variant="ghost"
        size="sm"
        disabled={snapshot.isPrompting}
        onClick={() => void triggerPwaInstall()}
        className="w-full justify-start text-muted-foreground hover:text-foreground"
      >
        <Download className="size-4" />
        <span>{snapshot.isPrompting ? "Memasang..." : "Pasang Aplikasi"}</span>
      </Button>
    );
  }

  if (variant === "compact") {
    if (!snapshot.canNativeInstall || !snapshot.isDismissed) {
      return null;
    }

    return (
      <Button
        type="button"
        variant="ghost"
        size="icon"
        disabled={snapshot.isPrompting}
        onClick={() => void triggerPwaInstall()}
        aria-label="Pasang aplikasi Benkyoushimasu"
        title="Pasang Aplikasi"
      >
        <Download className="size-4 text-primary" />
      </Button>
    );
  }

  if (snapshot.isDismissed || (!snapshot.canNativeInstall && !snapshot.isIosSafari)) {
    return null;
  }

  return (
    <div
      role="region"
      aria-label="Saran pasang aplikasi"
      className="mb-5 rounded-xl border border-primary/25 bg-card p-3.5 shadow-2xs sm:p-4"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-start gap-3 sm:items-center">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-2xs">
            <span className="font-jp text-base font-bold leading-none">あ</span>
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-foreground">
              Pasang Benkyoushimasu
            </p>
            {snapshot.canNativeInstall ? (
              <p className="text-xs text-muted-foreground">
                Buka lebih cepat dari layar utama dalam mode layar penuh.
              </p>
            ) : (
              <p className="text-xs text-muted-foreground">
                Ketuk tombol Bagikan
                <Share
                  className="mx-1 inline size-3.5 align-text-bottom text-foreground"
                  aria-hidden="true"
                />
                di Safari, lalu pilih Tambahkan ke Layar Utama.
              </p>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center justify-end gap-2">
          {snapshot.canNativeInstall ? (
            <Button
              type="button"
              size="sm"
              disabled={snapshot.isPrompting}
              onClick={() => void triggerPwaInstall()}
            >
              <Download className="size-3.5" />
              <span>{snapshot.isPrompting ? "Memasang..." : "Pasang"}</span>
            </Button>
          ) : null}
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={dismissPwaInstall}
            aria-label="Tutup saran pasang aplikasi"
            title="Nanti saja"
            className="text-muted-foreground hover:text-foreground"
          >
            <X className="size-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}
