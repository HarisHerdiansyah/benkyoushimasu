import { Suspense } from "react";
import { connection } from "next/server";
import { AppShell } from "@/components/layout/app-shell";
import { isAuthRequired } from "@/lib/auth";
import { requireAuthenticatedPage } from "@/lib/auth-server";

async function AuthenticatedAppShell({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  await connection();
  await requireAuthenticatedPage();
  return <AppShell passcodeEnabled={isAuthRequired()}>{children}</AppShell>;
}

export default function AppLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-background px-4">
          <p className="text-sm text-muted-foreground">Memuat aplikasi...</p>
        </div>
      }
    >
      <AuthenticatedAppShell>{children}</AuthenticatedAppShell>
    </Suspense>
  );
}
