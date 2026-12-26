"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookOpen, CircleHelp, Dumbbell, History, TrendingUp } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { LockButton } from "@/components/layout/lock-button";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { InstallAppPrompt } from "@/components/pwa/install-app-prompt";

interface NavItem {
  href: string;
  label: string;
  icon: typeof BookOpen;
}

const NAV_ITEMS: readonly NavItem[] = [
  { href: "/belajar", label: "Belajar", icon: BookOpen },
  { href: "/latihan", label: "Latihan", icon: Dumbbell },
  { href: "/progres", label: "Progres", icon: TrendingUp },
  { href: "/riwayat", label: "Riwayat", icon: History },
];

interface AppShellProps {
  passcodeEnabled: boolean;
  children: React.ReactNode;
}

export function AppShell({ passcodeEnabled, children }: AppShellProps) {
  const pathname = usePathname();
  const isPanduanActive =
    pathname === "/panduan" || pathname.startsWith("/panduan/");

  return (
    <div className="flex min-h-screen bg-background">
      {/* Desktop Sidebar */}
      <aside className="hidden md:fixed md:inset-y-0 md:flex md:w-64 md:flex-col md:border-r md:border-sidebar-border md:bg-sidebar md:text-sidebar-foreground">
        <div className="flex h-16 items-center gap-3 px-6">
          <div className="flex size-9 items-center justify-center rounded-xl bg-sidebar-primary text-sidebar-primary-foreground shadow-xs">
            <span className="font-jp text-lg font-bold leading-none">あ</span>
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold tracking-tight text-sidebar-foreground">
              Benkyoushimasu
            </p>
            <p className="font-jp truncate text-xs text-muted-foreground">
              勉強します
            </p>
          </div>
        </div>

        <nav
          aria-label="Navigasi utama"
          className="flex flex-1 flex-col gap-1 px-3 py-4"
        >
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive =
              pathname === item.href || pathname.startsWith(`${item.href}/`);

            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                  isActive
                    ? "bg-sidebar-accent text-sidebar-accent-foreground shadow-2xs"
                    : "text-sidebar-foreground/75 hover:bg-sidebar-accent/60 hover:text-sidebar-foreground",
                )}
              >
                <Icon
                  className={cn(
                    "size-4 shrink-0",
                    isActive ? "text-sidebar-primary" : "text-muted-foreground",
                  )}
                />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="space-y-1 border-t border-sidebar-border p-3">
          <Link
            href="/panduan"
            aria-current={isPanduanActive ? "page" : undefined}
            className={cn(
              "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
              isPanduanActive
                ? "bg-sidebar-accent text-sidebar-accent-foreground shadow-2xs"
                : "text-muted-foreground hover:bg-sidebar-accent/60 hover:text-sidebar-foreground",
            )}
          >
            <CircleHelp
              className={cn(
                "size-4 shrink-0",
                isPanduanActive ? "text-sidebar-primary" : "text-muted-foreground",
              )}
            />
            <span>Panduan & FAQ</span>
          </Link>
          <InstallAppPrompt variant="sidebar" />
          <ThemeToggle />
          {passcodeEnabled ? (
            <LockButton />
          ) : (
            <p className="px-3 py-1.5 text-xs text-muted-foreground">
              Mode penggunaan personal
            </p>
          )}
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col md:pl-64">
        {/* Mobile Top Bar */}
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-border bg-background/95 px-4 backdrop-blur-sm md:hidden">
          <Link href="/belajar" className="flex items-center gap-2.5">
            <div className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <span className="font-jp text-base font-bold leading-none">
                あ
              </span>
            </div>
            <span className="text-sm font-semibold tracking-tight">
              Benkyoushimasu
            </span>
          </Link>
          <div className="flex items-center gap-1">
            <InstallAppPrompt variant="compact" />
            <Link
              href="/panduan"
              aria-label="Panduan dan FAQ"
              title="Panduan & FAQ"
              aria-current={isPanduanActive ? "page" : undefined}
              className={buttonVariants({
                variant: isPanduanActive ? "secondary" : "ghost",
                size: "icon",
              })}
            >
              <CircleHelp
                className={cn("size-4", isPanduanActive && "text-primary")}
              />
            </Link>
            <ThemeToggle compact />
            {passcodeEnabled ? <LockButton compact /> : null}
          </div>
        </header>

        <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 pb-24 sm:px-6 md:px-10 md:py-10 md:pb-12">
          <InstallAppPrompt variant="banner" />
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Navigasi bawah"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-background/95 backdrop-blur-sm md:hidden"
      >
        <div className="grid h-16 grid-cols-4 items-center px-2">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive =
              pathname === item.href || pathname.startsWith(`${item.href}/`);

            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "flex flex-col items-center justify-center gap-1 rounded-lg py-1.5 text-[11px] font-medium transition-colors",
                  isActive
                    ? "text-primary"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                <Icon className="size-5" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
