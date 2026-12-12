"use client";

import { Suspense } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { UserButton } from "@clerk/nextjs";
import {
  Building2,
  FileCheck2,
  FileWarning,
  LogIn,
  SearchCheck,
  Settings,
  ShieldCheck,
} from "lucide-react";
import { useAppAuth } from "@/components/AuthProvider";
import { Badge } from "@/components/ui/badge";
import { BUSINESS_STATUS_LABELS, ROLE_LABELS } from "@/lib/types";
import { cn } from "@/lib/utils";

const BUSINESS_NAV_ITEMS = [
  { href: "/onboarding", label: "My Business", icon: Building2, adminTab: null },
  { href: "/lookup", label: "Check Customer", icon: SearchCheck, adminTab: null },
  { href: "/reports", label: "Report Rejection", icon: FileWarning, adminTab: null },
];

const ADMIN_NAV_ITEMS = [
  { href: "/admin?tab=businesses", label: "Registered Businesses", icon: Building2, adminTab: "businesses" },
  { href: "/admin?tab=reports", label: "Reported Cases", icon: FileCheck2, adminTab: "reports" },
  { href: "/admin?tab=settings", label: "Platform Settings", icon: Settings, adminTab: "settings" },
];

function NavLinks({
  role,
  mobile = false,
}: {
  role?: string;
  mobile?: boolean;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const currentAdminTab = searchParams.get("tab") || "businesses";
  const isAdmin = role === "SUPER_ADMIN";
  const isStaff = role === "BUSINESS_STAFF";
  const items = isAdmin
    ? ADMIN_NAV_ITEMS
    : BUSINESS_NAV_ITEMS.map((item) =>
        item.href === "/onboarding" && isStaff ? { ...item, label: "Company" } : item
      );

  return (
    <>
      {items.map((item) => {
        const Icon = item.icon;
        const active = item.adminTab
          ? pathname.startsWith("/admin") && currentAdminTab === item.adminTab
          : pathname.startsWith(item.href);

        return (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              mobile
                ? "inline-flex shrink-0 items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors"
                : "inline-flex items-center gap-1.5 rounded-md px-3 py-2 text-sm font-medium transition-colors",
              active
                ? "bg-slate-900 text-white"
                : mobile
                  ? "bg-slate-100 text-slate-700 hover:bg-slate-200"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            )}
          >
            <Icon className={mobile ? "h-3.5 w-3.5" : "h-4 w-4"} />
            {item.label}
          </Link>
        );
      })}
    </>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const { isClerkMode, isSignedIn, currentUser } = useAppAuth();
  const isAdmin = currentUser?.role === "SUPER_ADMIN";
  const businessStatus = currentUser?.business?.status;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 md:grid md:grid-cols-[1fr_auto_1fr]">
          <Link
            href={isAdmin ? "/admin?tab=businesses" : "/"}
            className="flex items-center gap-2.5 justify-self-start font-semibold text-slate-900"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-900 text-white">
              <ShieldCheck className="h-4 w-4" />
            </span>
            <span className="text-base tracking-tight">COD Shield</span>
          </Link>

          <nav className="hidden items-center justify-center gap-1 justify-self-center md:flex">
            <Suspense fallback={null}>
              <NavLinks role={currentUser?.role} />
            </Suspense>
          </nav>

          <div className="flex items-center justify-end gap-2.5 justify-self-end">
            {currentUser?.role && (
              <Badge variant="info" className="hidden sm:inline-flex">
                {ROLE_LABELS[currentUser.role]}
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

            {isClerkMode && isSignedIn ? (
              <UserButton />
            ) : (
              <Link
                href={isClerkMode ? "/sign-in" : "/login"}
                aria-label="Sign in"
                title="Sign in"
                className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-900"
              >
                <LogIn className="h-4 w-4" />
              </Link>
            )}
          </div>
        </div>

        {/* Mobile navigation strip */}
        <nav className="flex items-center justify-center gap-1 overflow-x-auto border-t border-slate-100 bg-white px-4 py-2 md:hidden">
          <Suspense fallback={null}>
            <NavLinks role={currentUser?.role} mobile />
          </Suspense>
        </nav>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">{children}</main>
    </div>
  );
}
