"use client";

import { useEffect } from "react";
import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

interface ExitSessionDialogProps {
  open: boolean;
  onCancel: () => void;
  onConfirmExit: () => void;
}

export function ExitSessionDialog({
  open,
  onCancel,
  onConfirmExit,
}: ExitSessionDialogProps) {
  useEffect(() => {
    if (!open) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onCancel();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onCancel]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/45 p-4 backdrop-blur-[2px]"
      onClick={onCancel}
    >
      <Card
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="exit-dialog-title"
        aria-describedby="exit-dialog-desc"
        className="w-full max-w-md shadow-xl"
        onClick={(event) => event.stopPropagation()}
      >
        <CardHeader className="gap-2">
          <div className="flex size-10 items-center justify-center rounded-full bg-destructive/10 text-destructive">
            <AlertTriangle className="size-5" />
          </div>
          <CardTitle id="exit-dialog-title" className="text-lg">
            Keluar dari Sesi Belajar?
          </CardTitle>
          <CardDescription id="exit-dialog-desc" className="leading-relaxed">
            Jika keluar sekarang, progres sesi ini dibatalkan dan unit akan
            dimulai dari awal.
          </CardDescription>
        </CardHeader>
        <CardFooter className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button
            variant="outline"
            onClick={onConfirmExit}
            className="w-full border-destructive/40 text-destructive hover:bg-destructive/10 hover:text-destructive sm:w-auto"
          >
            Keluar & Batalkan Sesi
          </Button>
          <Button onClick={onCancel} className="w-full sm:w-auto">
            Lanjutkan Belajar
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
}
