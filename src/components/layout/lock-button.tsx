"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Lock } from "lucide-react";
import { Button } from "@/components/ui/button";

interface LockButtonProps {
  compact?: boolean;
}

export function LockButton({ compact = false }: LockButtonProps) {
  const router = useRouter();
  const [locking, setLocking] = useState(false);

  async function handleLock() {
    setLocking(true);
    try {
      await fetch("/api/auth/lock", { method: "POST" });
      router.push("/kunci");
      router.refresh();
    } finally {
      setLocking(false);
    }
  }

  if (compact) {
    return (
      <Button
        variant="ghost"
        size="icon"
        onClick={handleLock}
        disabled={locking}
        aria-label="Kunci aplikasi"
        title="Kunci aplikasi"
      >
        <Lock className="size-4" />
      </Button>
    );
  }

  return (
    <Button
      variant="ghost"
      size="sm"
      onClick={handleLock}
      disabled={locking}
      className="w-full justify-start text-muted-foreground hover:text-foreground"
    >
      <Lock className="size-4" />
      {locking ? "Mengunci..." : "Kunci Aplikasi"}
    </Button>
  );
}
