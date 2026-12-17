"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { UserButton } from "@clerk/nextjs";
import {
  Building2,
  FileCheck2,
  FileWarning,
  Home,
  Menu,
  SearchCheck,
  Settings,
  ShieldCheck,
  X,
} from "lucide-react";
import { useAppAuth } from "@/components/AuthProvider";
import { Badge } from "@/components/ui/badge";
import { BUSINESS_STATUS_LABELS, getUserRoleLabel } from "@/lib/types";
import { cn } from "@/lib/utils";

const BUSINESS_NAV_ITEMS = [
  { href: "/", label: "Home", icon: Home, adminTab: null },
  { href: "/lookup", label: "Check Customer", icon: SearchCheck, adminTab: null },
  { href: "/onboarding", label: "My Business", icon: Building2, adminTab: null },
  { href: "/reports", label: "Report RTO", icon: FileWarning, adminTab: null },
];

const ADMIN_NAV_ITEMS = [
  { href: "/admin?tab=businesses", label: "Registered Businesses", icon: Building2, adminTab: "businesses" },
  { href: "/admin?tab=reports", label: "Reported Cases", icon: FileCheck2, adminTab: "reports" },
  { href: "/admin?tab=settings", label: "Platform Settings", icon: Settings, adminTab: "settings" },
];

function NavLinks({
  role,
  hasCompany = true,
  mobile = false,
  heroMode = false,
  onNavigate,
}: {
  role?: string;
  hasCompany?: boolean;
  mobile?: boolean;
  heroMode?: boolean;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const currentAdminTab = searchParams.get("tab") || "businesses";
  const isAdmin = role === "SUPER_ADMIN";
  const isStaff = role === "BUSINESS_STAFF";
  const items = isAdmin
    ? ADMIN_NAV_ITEMS
    : BUSINESS_NAV_ITEMS.filter(
        (item) => hasCompany || item.href === "/" || item.href === "/onboarding"
      ).map((item) =>
        item.href === "/onboarding" && isStaff ? { ...item, label: "Company" } : item
      );

  return (
    <>
      {items.map((item) => {
        const Icon = item.icon;
        const active = item.adminTab
          ? pathname.startsWith("/admin") && currentAdminTab === item.adminTab
          : item.href === "/"
            ? pathname === "/"
            : pathname.startsWith(item.href);

        if (mobile) {
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              className={cn(
                "flex w-full items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-colors",
                active
                  ? "bg-[#2563EB] text-white"
                  : "text-[#111827] hover:bg-[#F3F4F6]"
              )}
            >
              <Icon className="h-4 w-4 shrink-0" />
              {item.label}
            </Link>
          );
        }

        if (heroMode) {
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold transition-all",
                active
                  ? "bg-white text-[#111827] shadow-xs"
                  : "text-white/90 hover:bg-white/10 hover:text-white"
              )}
            >
              {item.label}
            </Link>
          );
        }

        return (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
              active
                ? "bg-[var(--brand-primary)] text-white shadow-xs"
                : "text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
            )}
          >
            <Icon className="h-4 w-4" />
            {item.label}
          </Link>
        );
      })}
    </>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { isClerkMode, isLoaded, isSignedIn, loadingUser, currentUser } = useAppAuth();
  const isAdmin = currentUser?.role === "SUPER_ADMIN";
  const hasCompany = !isSignedIn || isAdmin || Boolean(currentUser?.businessId);
  const businessStatus = currentUser?.business?.status;
  const isHomeHero = pathname === "/";

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

  // Enforce company membership: signed-in non-admin users without a company
  // cannot access protected app routes (/lookup, /reports, /admin) until they
  // join an existing company or create a new one on /onboarding.
  useEffect(() => {
    if (!isLoaded || !isSignedIn || loadingUser || !currentUser) return;
    if (currentUser.role === "SUPER_ADMIN") return;
    if (currentUser.businessId) return;

    const requiresCompany =
      pathname.startsWith("/lookup") ||
      pathname.startsWith("/reports") ||
      pathname.startsWith("/admin");

    if (requiresCompany) {
      router.replace("/onboarding?requireCompany=1");
    }
  }, [isLoaded, isSignedIn, loadingUser, currentUser, pathname, router]);

  if (isHomeHero) {
    return (
      <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
        {/* Floating Pill Header over Full-Bleed Hero */}
        <header className="absolute inset-x-0 top-0 z-30">
          <div className="mx-auto flex h-20 max-w-7xl items-center justify-between gap-4 px-4 sm:px-8">
            <Link
              href={isAdmin ? "/admin?tab=businesses" : "/"}
              className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-xs font-extrabold tracking-wider text-[#111827] uppercase shadow-sm transition-transform hover:scale-[1.02]"
            >
              <ShieldCheck className="h-4 w-4 text-[#0F4C3A]" />
              BAD CUSTOMER
            </Link>

            <nav className="hidden items-center gap-1 rounded-full bg-black/25 p-1.5 backdrop-blur-md md:flex">
              <Suspense fallback={null}>
                <NavLinks role={currentUser?.role} hasCompany={hasCompany} heroMode />
              </Suspense>
            </nav>

            <div className="flex items-center gap-2">
              {isClerkMode && isSignedIn ? (
                <>
                  <Link
                    href={isAdmin ? "/admin?tab=businesses" : "/onboarding"}
                    className="hidden rounded-full bg-white px-4 py-2 text-xs font-extrabold tracking-wider text-[#111827] uppercase shadow-sm transition-transform hover:scale-[1.02] sm:inline-flex"
                  >
                    Dashboard
                  </Link>
                  <UserButton />
                </>
              ) : (
                <>
                  <Link
                    href={isClerkMode ? "/sign-in" : "/login"}
                    className="hidden rounded-full bg-black/20 px-4 py-2 text-xs font-bold text-white backdrop-blur-md transition-colors hover:bg-black/30 sm:inline-flex"
                  >
                    Log in
                  </Link>
                  <Link
                    href="/sign-up"
                    className="hidden rounded-full bg-white px-4 py-2 text-xs font-extrabold tracking-wider text-[#111827] uppercase shadow-sm transition-transform hover:scale-[1.02] sm:inline-flex"
                  >
                    Sign up
                  </Link>
                </>
              )}

              <button
                type="button"
                aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
                aria-expanded={mobileMenuOpen}
                onClick={() => setMobileMenuOpen((prev) => !prev)}
                className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-white text-[#111827] shadow-sm transition-colors hover:bg-[#F3F4F6] md:hidden"
              >
                {mobileMenuOpen ? (
                  <X className="h-5 w-5" />
                ) : (
                  <Menu className="h-5 w-5" />
                )}
              </button>
            </div>
          </div>

          {/* Mobile Dropdown Menu */}
          {mobileMenuOpen && (
            <div className="mx-4 mt-1 rounded-2xl border border-[var(--border-default)] bg-white p-3 shadow-xl md:hidden">
              <nav className="flex flex-col gap-1">
                <Suspense fallback={null}>
                  <NavLinks
                    role={currentUser?.role}
                    hasCompany={hasCompany}
                    mobile
                    onNavigate={() => setMobileMenuOpen(false)}
                  />
                </Suspense>
                <div className="mt-2 grid grid-cols-2 gap-2 border-t border-[var(--border-default)] pt-2">
                  <Link
                    href={isClerkMode ? "/sign-in" : "/login"}
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center justify-center rounded-xl border border-[var(--border-default)] py-2 text-xs font-bold text-[#111827] hover:bg-[#F3F4F6]"
                  >
                    Log in
                  </Link>
                  <Link
                    href="/sign-up"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center justify-center rounded-xl bg-[#2563EB] py-2 text-xs font-bold text-white hover:bg-[#1D4ED8]"
                  >
                    Sign up
                  </Link>
                </div>
              </nav>
            </div>
          )}
        </header>

        <main>{children}</main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <header className="sticky top-0 z-30 border-b border-[var(--border-default)] bg-[var(--bg-surface)]/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 md:grid md:grid-cols-[1fr_auto_1fr]">
          <Link
            href={isAdmin ? "/admin?tab=businesses" : "/"}
            className="flex items-center gap-2.5 justify-self-start font-bold text-[var(--text-primary)]"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--brand-pop)] text-white shadow-xs">
              <ShieldCheck className="h-4 w-4" />
            </span>
            <span className="text-base tracking-tight">
              Bad<span className="text-[var(--brand-primary)]">Customer</span>
            </span>
          </Link>

          <nav className="hidden items-center justify-center gap-1 justify-self-center md:flex">
            <Suspense fallback={null}>
              <NavLinks role={currentUser?.role} hasCompany={hasCompany} />
            </Suspense>
          </nav>

          <div className="flex items-center justify-end gap-2.5 justify-self-end">
            {currentUser?.role && (
              <Badge variant="info" className="hidden sm:inline-flex">
                {getUserRoleLabel(currentUser)}
              </Badge>
            )}
            {businessStatus && (
              <Badge
                variant={
                  businessStatus === "VERIFIED"
                    ? "success"
                    : businessStatus === "PENDING"
                      ? "warning"
                      : "danger"
                }
              >
                {BUSINESS_STATUS_LABELS[businessStatus]}
              </Badge>
            )}

            {isClerkMode && isSignedIn && <UserButton />}

            <button
              type="button"
              aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
              aria-expanded={mobileMenuOpen}
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)] md:hidden"
            >
              {mobileMenuOpen ? (
                <X className="h-5 w-5" />
              ) : (
                <Menu className="h-5 w-5" />
              )}
            </button>
          </div>
        </div>

        {/* Mobile Dropdown Menu */}
        {mobileMenuOpen && (
          <div className="border-t border-[var(--border-default)] bg-[var(--bg-surface)] px-4 py-3 shadow-lg md:hidden">
            <nav className="flex flex-col gap-1">
              <Suspense fallback={null}>
                <NavLinks
                  role={currentUser?.role}
                  mobile
                  onNavigate={() => setMobileMenuOpen(false)}
                />
              </Suspense>
            </nav>
          </div>
        )}
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">{children}</main>
    </div>
  );
}
