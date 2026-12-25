import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { UnlockForm } from "@/components/auth/unlock-form";
import { getAuthConfigState, sanitizeRedirectPath } from "@/lib/auth";
import { verifyCurrentRequestSession } from "@/lib/auth-server";

export const metadata: Metadata = {
  title: "Kunci Akses — Benkyoushimasu",
};

interface KunciPageProps {
  searchParams: Promise<{ next?: string | string[] }>;
}

async function UnlockCardContent({ searchParams }: KunciPageProps) {
  await connection();
  const params = await searchParams;
  const rawNext = Array.isArray(params.next) ? params.next[0] : params.next;
  const nextPath = sanitizeRedirectPath(rawNext);

  const config = getAuthConfigState();
  if (config.status === "disabled") {
    redirect(nextPath);
  }
  if (config.status === "misconfigured") {
    return (
      <div
        role="alert"
        className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-3 text-sm leading-relaxed text-destructive"
      >
        {config.reason} Atur environment variable di server lalu lakukan deploy
        ulang.
      </div>
    );
  }

  const session = await verifyCurrentRequestSession();
  if (session.authenticated) {
    redirect(nextPath);
  }

  return <UnlockForm nextPath={nextPath} />;
}

export default function KunciPage({ searchParams }: KunciPageProps) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4 py-12">
      <Card className="w-full max-w-sm shadow-sm">
        <CardHeader className="space-y-2 text-center">
          <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-primary text-primary-foreground">
            <span className="font-jp text-2xl font-bold">あ</span>
          </div>
          <CardTitle className="text-xl tracking-tight">
            Benkyoushimasu
          </CardTitle>
          <CardDescription>
            Akses pribadi — masukkan kode akses untuk melanjutkan pembelajaran
            Anda.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Suspense
            fallback={
              <p className="py-4 text-center text-sm text-muted-foreground">
                Menyiapkan formulir...
              </p>
            }
          >
            <UnlockCardContent searchParams={searchParams} />
          </Suspense>
        </CardContent>
      </Card>
    </main>
  );
}
