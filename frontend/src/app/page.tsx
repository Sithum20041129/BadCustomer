"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import {
  ArrowUpRight,
  Building2,
  FileWarning,
  SearchCheck,
  ShieldAlert,
} from "lucide-react";
import { useAppAuth } from "@/components/AuthProvider";
import { Badge } from "@/components/ui/badge";
import { BUSINESS_STATUS_LABELS, ROLE_LABELS } from "@/lib/types";

gsap.registerPlugin(ScrollTrigger);

export default function HomePage() {
  const { currentUser, userError } = useAppAuth();

  const pageRef = useRef<HTMLDivElement>(null);
  const heroRef = useRef<HTMLElement>(null);
  const deliveryWrapRef = useRef<HTMLDivElement>(null);
  const customerWrapRef = useRef<HTMLDivElement>(null);
  const deliveryRef = useRef<HTMLImageElement>(null);
  const customerRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    const ctx = gsap.context(() => {
      // Hero entrance
      gsap.from(".hero-stagger", {
        y: 24,
        opacity: 0,
        duration: 0.75,
        stagger: 0.1,
        ease: "power3.out",
        clearProps: "transform",
      });

      gsap.from(deliveryWrapRef.current, {
        x: -40,
        opacity: 0,
        duration: 0.85,
        delay: 0.15,
        ease: "power3.out",
        clearProps: "transform",
      });

      gsap.from(customerWrapRef.current, {
        x: 40,
        opacity: 0,
        duration: 0.85,
        delay: 0.25,
        ease: "power3.out",
        clearProps: "transform",
      });

      // Scroll-linked motion: start from exact resting position (x: 0) and slide closer together
      // Kept on inner <img> refs so entrance transform on wrappers never causes a scroll jump
      if (heroRef.current) {
        gsap.fromTo(
          deliveryRef.current,
          { x: 0, y: 0, rotation: 0 },
          {
            x: () => (window.innerWidth >= 768 ? 140 : 42),
            y: 0,
            rotation: 2,
            ease: "none",
            immediateRender: false,
            scrollTrigger: {
              trigger: heroRef.current,
              start: "top top",
              end: "bottom top",
              scrub: 1,
              invalidateOnRefresh: true,
            },
          }
        );

        gsap.fromTo(
          customerRef.current,
          { x: 0, y: 0, rotation: 0 },
          {
            x: () => (window.innerWidth >= 768 ? -140 : -42),
            y: 0,
            rotation: -2,
            ease: "none",
            immediateRender: false,
            scrollTrigger: {
              trigger: heroRef.current,
              start: "top top",
              end: "bottom top",
              scrub: 1,
              invalidateOnRefresh: true,
            },
          }
        );
      }

      // Scroll reveal for editorial sections below the hero
      gsap.utils.toArray<HTMLElement>(".reveal-section").forEach((section) => {
        gsap.from(section, {
          y: 28,
          opacity: 0,
          duration: 0.7,
          ease: "power2.out",
          clearProps: "transform",
          scrollTrigger: {
            trigger: section,
            start: "top 85%",
            once: true,
          },
        });
      });
    }, pageRef);

    return () => ctx.revert();
  }, []);

  return (
    <div ref={pageRef}>
      {/* Full-Bleed Shaded Dark Green Hero Section */}
      <section
        ref={heroRef}
        className="relative flex min-h-[680px] flex-col justify-between overflow-hidden bg-gradient-to-b from-[#093426] via-[#0F4C3A] to-[#06241B] pt-28 text-white sm:pt-32 lg:min-h-[760px]"
      >
        {/* Subtle radial depth highlight */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-1/4 h-[460px] w-[720px] -translate-x-1/2 rounded-full bg-[#10B981]/15 blur-3xl"
        />
        {/* Top Centered Copy Stack & Square CTA Buttons */}
        <div className="relative pt-7 z-20 mx-auto w-full max-w-5xl px-4 text-center sm:px-6">
          <h1 className="hero-stagger font-display-serif mx-auto max-w-5xl text-6xl font-extrabold leading-[1.08] tracking-tight text-white sm:text-6xl lg:text-[4.25rem]">
            Some customers love shopping. <br />
            Others just love{" "}
            <span className="relative inline-block text-[#FDE047]">
              returning
              <svg
                aria-hidden="true"
                viewBox="0 0 240 24"
                fill="none"
                preserveAspectRatio="none"
                className="pointer-events-none absolute -bottom-1.5 left-0 h-3 w-full sm:-bottom-2 sm:h-4"
              >
                <path
                  d="M3 16.5C46 9.5 138 5.5 236 12.5"
                  stroke="#FDE047"
                  strokeWidth="6"
                  strokeLinecap="round"
                  opacity="0.95"
                />
                <path
                  d="M14 20.5C74 14.5 162 12 224 16"
                  stroke="#FEF08A"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  opacity="0.75"
                />
              </svg>
            </span>
            .
          </h1>

          {/* Subheadline complementing the editorial serif header */}
          <p className="hero-stagger mx-auto mt-7 max-w-3xl text-base font-medium leading-relaxed tracking-normal text-[#D1FAE5]/95 sm:text-xl lg:text-[1.35rem]">
            We help online stores dodge serial COD refusers before the package even
            leaves your store. Search a buyer, get an instant bad percentage{" "}
      
            score, and keep your margins safe.
          </p>

          {/* 2 Square CTA Buttons (replacing stats) */}
          <div className="hero-stagger mt-7 flex flex-wrap items-center justify-center gap-4">
            <Link
              href="/lookup"
              className="inline-flex h-12 items-center justify-center gap-2 rounded-lg bg-[#2563EB] px-6 text-sm font-bold text-white shadow-[0_10px_24px_rgba(0,0,0,0.28)] transition-all hover:bg-[#1D4ED8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#0F4C3A]"
            >
              <SearchCheck className="h-4 w-4" />
              Run a Risk Check
            </Link>
            <Link
              href="/reports"
              className="inline-flex h-12 items-center justify-center gap-2 rounded-lg bg-white px-6 text-sm font-bold text-[#111827] shadow-[0_10px_24px_rgba(17,24,39,0.14)] transition-all hover:bg-[#F3F4F6]"
            >
              <FileWarning className="h-4 w-4 text-[#FF5A5F]" />
              Report a Customer
            </Link>
          </div>

          {currentUser && (
            <div className="hero-stagger mt-5 inline-flex flex-wrap items-center justify-center gap-2 rounded-full bg-black/20 px-4 py-1.5 text-xs text-white backdrop-blur-xs">
              <span>
                Signed in as <strong>{currentUser.name || currentUser.email}</strong>
              </span>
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
          )}
        </div>

        {/* Bottom-Anchored Large Cropped Character PNGs */}
        <div className="pointer-events-none relative mx-auto mt-4 h-[210px] w-full max-w-7xl sm:h-[300px] lg:h-[370px]">
          <div ref={deliveryWrapRef} className="absolute bottom-0 left-0">
            <img
              ref={deliveryRef}
              src="/images/delivery_guy_cropped.png"
              alt="Delivery rider holding a Cash on Delivery parcel"
              className="block h-[210px] w-auto max-w-none select-none object-contain object-bottom drop-shadow-[0_18px_24px_rgba(3,20,14,0.65)] will-change-transform sm:h-[300px] lg:h-[380px]"
            />
          </div>
          <div ref={customerWrapRef} className="absolute bottom-0 right-0">
            <img
              ref={customerRef}
              src="/images/customer_cropped.png"
              alt="Customer refusing the Cash on Delivery order at the doorstep"
              className="block h-[195px] w-auto max-w-none select-none object-contain object-bottom drop-shadow-[0_18px_24px_rgba(3,20,14,0.65)] will-change-transform sm:h-[280px] lg:h-[350px]"
            />
          </div>
        </div>
      </section>

      {/* Main Content Below Hero */}
      <div className="mx-auto max-w-6xl space-y-16 px-4 py-16 sm:px-6 lg:py-20">
        {userError && (
          <div className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] px-4 py-3 text-sm text-[#92400E]">
            Could not connect to the server right now. Please make sure the backend
            service is running and refresh this page.
          </div>
        )}

        {/* Editorial Split: How It Works + Live Score Preview */}
        <section className="reveal-section grid items-center gap-12 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-6">
            <p className="font-mono-tabular text-xs font-bold tracking-widest text-[#0F4C3A] uppercase">
              How It Works
            </p>
            <h2 className="font-display-serif text-3xl font-extrabold leading-[1.12] tracking-tight text-[#111827] sm:text-4xl">
              Three seconds before dispatch saves you the return shipping.
            </h2>

            <div className="divide-y divide-[#E5E7EB] border-y border-[#E5E7EB]">
              <div className="flex items-start gap-4 py-5">
                <span className="font-mono-tabular pt-0.5 text-sm font-bold text-[#0F4C3A]">
                  01
                </span>
                <div>
                  <h3 className="text-base font-bold text-[#111827]">
                    Paste the buyer&apos;s phone number
                  </h3>
                  <p className="mt-1 text-sm leading-relaxed text-[#6B7280]">
                    Normalized and hashed privately—raw customer numbers and
                    reporting store names are never exposed.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-4 py-5">
                <span className="font-mono-tabular pt-0.5 text-sm font-bold text-[#0F4C3A]">
                  02
                </span>
                <div>
                  <h3 className="text-base font-bold text-[#111827]">
                    Read the Bad Percentage
                  </h3>
                  <p className="mt-1 text-sm leading-relaxed text-[#6B7280]">
                    Scored from moderator-verified RTOs, weighted by recency,
                    severity, and distinct stores affected.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-4 py-5">
                <span className="font-mono-tabular pt-0.5 text-sm font-bold text-[#0F4C3A]">
                  03
                </span>
                <div>
                  <h3 className="text-base font-bold text-[#111827]">
                    Ship smart or report RTOs
                  </h3>
                  <p className="mt-1 text-sm leading-relaxed text-[#6B7280]">
                    Request prepaid on high-risk orders, and upload courier proof
                    when a COD parcel bounces.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Authentic Product Score Preview Card */}
          <div className="lg:col-span-6">
            <div className="rounded-2xl border border-[#E5E7EB] bg-white p-6 shadow-[var(--shadow-card)] sm:p-8">
              <div className="flex items-center justify-between border-b border-[#E5E7EB] pb-4">
                <div>
                  <p className="font-mono-tabular text-[11px] font-semibold tracking-wider text-[#9CA3AF] uppercase">
                    Sample Lookup Result
                  </p>
                  <p className="font-mono-tabular mt-1 text-base font-bold text-[#111827]">
                    +94 77 ••• 4567
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FECACA] bg-[#FEF2F2] px-3 py-1 text-xs font-bold text-[#EF4444]">
                  <ShieldAlert className="h-3.5 w-3.5" />
                  HIGH RISK
                </span>
              </div>

              <div className="mt-6 flex items-end justify-between gap-4">
                <div>
                  <p className="text-xs font-medium text-[#6B7280]">
                    Bad Percentage Score
                  </p>
                  <p className="font-mono-tabular mt-1 text-5xl font-extrabold tracking-tight text-[#EF4444]">
                    84%
                  </p>
                </div>
                <p className="text-right text-xs font-semibold text-[#111827]">
                  Recommendation:
                  <span className="mt-0.5 block text-[#EF4444]">
                    Prepaid / Advance Only
                  </span>
                </p>
              </div>

              {/* Risk Meter Bar */}
              <div className="mt-4 h-2.5 w-full overflow-hidden rounded-full bg-[#F3F4F6]">
                <div className="h-full w-[84%] rounded-full bg-[#EF4444]" />
              </div>

              <div className="mt-6 grid grid-cols-2 gap-3 rounded-xl bg-[#FAFAFA] p-4 text-xs">
                <div>
                  <span className="text-[#6B7280]">Verified RTOs</span>
                  <p className="font-mono-tabular mt-0.5 text-sm font-bold text-[#111827]">
                    4 reports
                  </p>
                </div>
                <div>
                  <span className="text-[#6B7280]">Distinct Stores</span>
                  <p className="font-mono-tabular mt-0.5 text-sm font-bold text-[#111827]">
                    3 verified shops
                  </p>
                </div>
                <div className="col-span-2 border-t border-[#E5E7EB] pt-3">
                  <span className="text-[#6B7280]">Most Common Reason</span>
                  <p className="mt-0.5 font-semibold text-[#111827]">
                    Refused at doorstep
                  </p>
                </div>
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold">
                <span className="font-mono-tabular text-[#10B981]">
                  0–25% Safe
                </span>
                <span className="font-mono-tabular text-[#F59E0B]">
                  26–60% Caution
                </span>
                <span className="font-mono-tabular text-[#EF4444]">
                  61–100% High Risk
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* High-Contrast Dark Editorial Action Banner */}
        <section className="reveal-section relative overflow-hidden rounded-2xl bg-[#111827] p-8 text-white sm:p-12">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-[#10B981]/20 blur-3xl"
          />

          <div className="relative flex flex-col justify-between gap-8 lg:flex-row lg:items-center">
            <div className="max-w-xl space-y-3">
              <p className="font-mono-tabular text-xs font-bold tracking-widest text-[#FDE047] uppercase">
                Protect Your Store
              </p>
              <h2 className="font-display-serif text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
                Stop paying courier fees for ghosted orders.
              </h2>
              <p className="text-sm leading-relaxed text-[#9CA3AF] sm:text-base">
                Register your store, invite your dispatch staff, and start checking
                COD buyers before they hit the road.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Link
                href="/lookup"
                className="inline-flex h-12 items-center gap-2 rounded-lg bg-[#2563EB] px-5 text-sm font-bold text-white transition-colors hover:bg-[#1D4ED8]"
              >
                <SearchCheck className="h-4 w-4" />
                Run a Risk Check
              </Link>
              <Link
                href="/reports"
                className="inline-flex h-12 items-center gap-2 rounded-lg bg-[#0F4C3A] px-5 text-sm font-bold text-white transition-colors hover:bg-[#0B3B2B]"
              >
                <FileWarning className="h-4 w-4" />
                Report an RTO
              </Link>
              <Link
                href="/onboarding"
                className="inline-flex h-12 items-center gap-2 rounded-lg border border-white/20 px-5 text-sm font-semibold text-white transition-colors hover:bg-white/10"
              >
                <Building2 className="h-4 w-4" />
                {currentUser?.role === "BUSINESS_STAFF"
                  ? "Company & Team"
                  : "Register Store"}
                <ArrowUpRight className="h-4 w-4 opacity-75" />
              </Link>
            </div>
          </div>
        </section>
      </div>

      {/* Minimal Footer */}
      <footer className="border-t border-[#E5E7EB] bg-white">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 py-6 text-xs text-[#6B7280] sm:flex-row sm:px-6">
          <p className="font-semibold text-[#111827]">
            BAD CUSTOMER{" "}
            <span className="font-normal text-[#6B7280]">
              — Privacy-first COD return intelligence
            </span>
          </p>
          <div className="flex items-center gap-5 font-medium">
            <Link href="/lookup" className="hover:text-[#111827]">
              Check Customer
            </Link>
            <Link href="/reports" className="hover:text-[#111827]">
              Report RTO
            </Link>
            <Link href="/onboarding" className="hover:text-[#111827]">
              My Business
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
