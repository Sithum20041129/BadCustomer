"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  FileWarning,
  SearchCheck,
} from "lucide-react";
import { useAppAuth } from "@/components/AuthProvider";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { BUSINESS_STATUS_LABELS, ROLE_LABELS } from "@/lib/types";

export default function HomePage() {
  const router = useRouter();
  const { currentUser, userError } = useAppAuth();

  useEffect(() => {
    if (currentUser?.role === "BUSINESS_OWNER") {
      router.replace("/onboarding");
    } else if (currentUser?.role === "SUPER_ADMIN") {
      router.replace("/admin");
    }
  }, [currentUser?.role, router]);

  if (
    currentUser?.role === "BUSINESS_OWNER" ||
    currentUser?.role === "SUPER_ADMIN"
  ) {
    return (
      <div className="py-16 text-center text-sm text-slate-500">
        Opening your dashboard...
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <section className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-6">
          <div className="max-w-2xl space-y-3">
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
              Avoid fake Cash-on-Delivery orders before you ship
            </h1>
            <p className="text-sm leading-relaxed text-slate-600 sm:text-base">
              Enter a customer&apos;s phone number to see if they have a history of refusing
              COD parcels at other verified shops — and report refused orders with courier
              proof to protect the whole seller community.
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <Link
                href="/lookup"
                className="inline-flex h-10 items-center gap-2 rounded-md bg-slate-900 px-4 text-sm font-medium text-white transition-colors hover:bg-slate-800"
              >
                <SearchCheck className="h-4 w-4" />
                Check a Customer Now
              </Link>
              <Link
                href="/reports"
                className="inline-flex h-10 items-center gap-2 rounded-md border border-slate-300 bg-white px-4 text-sm font-medium text-slate-900 transition-colors hover:bg-slate-50"
              >
                <FileWarning className="h-4 w-4" />
                Report a Refused Order
              </Link>
            </div>
          </div>

          {currentUser && (
            <div className="w-full rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm sm:w-auto sm:min-w-[240px]">
              <p className="text-xs font-medium text-slate-500">Signed in as</p>
              <p className="mt-0.5 font-semibold text-slate-900">
                {currentUser.name || currentUser.email}
              </p>
              <p className="text-xs text-slate-500">{currentUser.email}</p>
              <div className="mt-3 flex flex-wrap items-center gap-1.5">
                <Badge variant="info">{ROLE_LABELS[currentUser.role]}</Badge>
                {currentUser.business && (
                  <Badge
                    variant={
                      currentUser.business.status === "VERIFIED"
                        ? "success"
                        : currentUser.business.status === "PENDING"
                          ? "warning"
                          : "danger"
                    }
                  >
                    {currentUser.business.name} —{" "}
                    {BUSINESS_STATUS_LABELS[currentUser.business.status]}
                  </Badge>
                )}
              </div>
            </div>
          )}
        </div>

        {userError && (
          <div className="mt-5 rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            Could not connect to the server right now. Please make sure the service is running
            and refresh this page.
          </div>
        )}
      </section>

      {/* Simple 3-step guide for first-time users */}
      <section className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <div className="flex h-7 w-7 items-center justify-center rounded-full bg-slate-900 text-xs font-semibold text-white">
            1
          </div>
          <h2 className="mt-3 text-sm font-semibold text-slate-900">
            Check before packing
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-slate-600">
            Type the customer&apos;s phone number into Check Customer before handing the
            parcel to your courier.
          </p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <div className="flex h-7 w-7 items-center justify-center rounded-full bg-slate-900 text-xs font-semibold text-white">
            2
          </div>
          <h2 className="mt-3 text-sm font-semibold text-slate-900">
            See clear advice
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-slate-600">
            Get a simple Green (Safe), Amber (Call First), or Red (Ask for Advance) rating in
            seconds.
          </p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <div className="flex h-7 w-7 items-center justify-center rounded-full bg-slate-900 text-xs font-semibold text-white">
            3
          </div>
          <h2 className="mt-3 text-sm font-semibold text-slate-900">
            Report refused orders
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-slate-600">
            Upload a photo of the courier return slip or chat screenshot so our team can
            verify and warn other shops.
          </p>
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-2">
        <Link href="/lookup" className="group">
          <Card className="h-full transition-colors group-hover:border-slate-400">
            <CardHeader>
              <div className="flex items-center justify-between">
                <SearchCheck className="h-5 w-5 text-slate-900" />
                <ArrowRight className="h-4 w-4 text-slate-400 transition-transform group-hover:translate-x-0.5" />
              </div>
              <CardTitle className="pt-2">Check Customer Risk</CardTitle>
              <CardDescription>
                Look up any phone number to see past confirmed COD rejections before you send
                an order.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex items-center gap-2 text-xs text-slate-500">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
              Private &amp; safe — no customer names or shop names are ever shared.
            </CardContent>
          </Card>
        </Link>

        <Link href="/reports" className="group">
          <Card className="h-full transition-colors group-hover:border-slate-400">
            <CardHeader>
              <div className="flex items-center justify-between">
                <FileWarning className="h-5 w-5 text-slate-900" />
                <ArrowRight className="h-4 w-4 text-slate-400 transition-transform group-hover:translate-x-0.5" />
              </div>
              <CardTitle className="pt-2">Report a Refused Order</CardTitle>
              <CardDescription>
                Did a customer refuse a Cash-on-Delivery parcel? Submit the tracking number
                and proof photo here.
              </CardDescription>
            </CardHeader>
            <CardContent className="text-xs text-slate-500">
              Every report is checked by our team so scores stay fair and accurate.
            </CardContent>
          </Card>
        </Link>

        <Link href="/onboarding" className="group">
          <Card className="h-full transition-colors group-hover:border-slate-400">
            <CardHeader>
              <div className="flex items-center justify-between">
                <Building2 className="h-5 w-5 text-slate-900" />
                <ArrowRight className="h-4 w-4 text-slate-400 transition-transform group-hover:translate-x-0.5" />
              </div>
              <CardTitle className="pt-2">
                {currentUser?.role === "BUSINESS_STAFF" ? "Company & Team" : "My Business & Staff"}
              </CardTitle>
              <CardDescription>
                Register your shop, check your approval status, or give your dispatch team
                access.
              </CardDescription>
            </CardHeader>
            <CardContent className="text-xs text-slate-500">
              Business managers can add staff members using their email address.
            </CardContent>
          </Card>
        </Link>
      </section>
    </div>
  );
}
