"use client";

import { useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface UnlockFormProps {
  nextPath: string;
}

export function UnlockForm({ nextPath }: UnlockFormProps) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [passcode, setPasscode] = useState("");
  const [showPasscode, setShowPasscode] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const formData = new FormData(event.currentTarget);
    const rawFromForm = formData.get("passcode");
    const effectivePasscode = (
      typeof rawFromForm === "string" && rawFromForm.length > 0
        ? rawFromForm
        : (inputRef.current?.value ?? passcode)
    ).trim();

    if (!effectivePasscode) {
      setError("Masukkan kode akses terlebih dahulu.");
      inputRef.current?.focus();
      return;
    }

    setSubmitting(true);

    try {
      const timeoutSignal =
        typeof AbortSignal !== "undefined" && "timeout" in AbortSignal
          ? AbortSignal.timeout(15_000)
          : undefined;
      const response = await fetch("/api/auth/unlock", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ passcode: effectivePasscode }),
        signal: timeoutSignal,
      });

      const payload = (await response.json().catch(() => ({}))) as {
        error?: string;
      };

      if (!response.ok) {
        setError(
          payload.error ?? "Kode akses tidak sesuai. Silakan coba lagi.",
        );
        setSubmitting(false);
        return;
      }

      router.push(nextPath);
      router.refresh();
    } catch {
      setError("Gagal terhubung ke server. Silakan coba kembali.");
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="passcode">Kode Akses</Label>
        <div className="relative">
          <Input
            ref={inputRef}
            id="passcode"
            name="passcode"
            type={showPasscode ? "text" : "password"}
            autoComplete="current-password"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="go"
            placeholder="Masukkan kode akses pribadi"
            value={passcode}
            onChange={(event) => setPasscode(event.target.value)}
            disabled={submitting}
            className="pr-10"
          />
          <button
            type="button"
            onClick={() => setShowPasscode((prev) => !prev)}
            aria-label={
              showPasscode ? "Sembunyikan kode akses" : "Tampilkan kode akses"
            }
            className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-muted-foreground transition-colors hover:text-foreground"
          >
            {showPasscode ? (
              <EyeOff className="size-4" />
            ) : (
              <Eye className="size-4" />
            )}
          </button>
        </div>
      </div>

      {error ? (
        <p
          role="alert"
          className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
        >
          {error}
        </p>
      ) : null}

      <Button type="submit" className="w-full" disabled={submitting}>
        <Lock className="size-4" />
        {submitting ? "Memeriksa..." : "Buka Aplikasi"}
      </Button>
    </form>
  );
}
