"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Lock, Mail, ShieldCheck } from "lucide-react";
import { IS_CLERK_ENABLED, useAppAuth } from "@/components/AuthProvider";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";

interface DemoAccount {
  clerkUserId: string;
  email: string;
  roleLabel: string;
  businessLabel: string;
}

const DEMO_ACCOUNTS: DemoAccount[] = [
  {
    clerkUserId: "user_seed_owner_colombo",
    email: "owner@colombothreads.lk",
    roleLabel: "Business Manager",
    businessLabel: "Colombo Threads (Verified)",
  },
  {
    clerkUserId: "user_seed_staff_colombo",
    email: "dispatch@colombothreads.lk",
    roleLabel: "Business Staff",
    businessLabel: "Colombo Threads (Verified)",
  },
  {
    clerkUserId: "user_seed_owner_gadgets",
    email: "owner@lankagadgets.lk",
    roleLabel: "Business Manager",
    businessLabel: "Lanka Gadgets (Verified)",
  },
  {
    clerkUserId: "user_seed_owner_kandy",
    email: "owner@kandycrafts.lk",
    roleLabel: "Pending Business",
    businessLabel: "Kandy Crafts (Pending)",
  },
  {
    clerkUserId: "user_seed_super_admin",
    email: "admin@badcustomer.lk",
    roleLabel: "Super Admin",
    businessLabel: "Platform Moderator",
  },
];

export default function LoginPage() {
  const router = useRouter();
  const { setDevClerkUserId } = useAppAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (IS_CLERK_ENABLED) {
      router.replace("/sign-in");
    }
  }, [router]);

  if (IS_CLERK_ENABLED) {
    return (
      <div className="py-16 text-center text-sm text-slate-500">
        Redirecting to sign in...
      </div>
    );
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    const normalizedEmail = email.trim().toLowerCase();
    const matched = DEMO_ACCOUNTS.find((acc) => acc.email.toLowerCase() === normalizedEmail);

    if (!matched) {
      setError(
        "Account not found. Use one of the demo emails below (e.g., owner@colombothreads.lk)."
      );
      return;
    }

    if (!password.trim()) {
      setError("Please enter a password.");
      return;
    }

    setDevClerkUserId(matched.clerkUserId);
    if (matched.roleLabel === "Super Admin") {
      router.push("/admin");
    } else if (matched.roleLabel === "Business Staff") {
      router.push("/lookup");
    } else {
      router.push("/onboarding");
    }
  }

  function fillDemoAccount(account: DemoAccount) {
    setEmail(account.email);
    setPassword("demo1234");
    setError(null);
  }

  return (
    <div className="mx-auto flex min-h-[75vh] max-w-md flex-col justify-center py-8">
      <Card>
        <CardHeader className="space-y-1 text-center">
          <div className="mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-lg bg-[#DE4E00] text-white">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <CardTitle className="text-xl">Sign in to Bad Customer</CardTitle>
          <CardDescription>
            Enter your business credentials to access your company dashboard.{" "}
            <Link href="/sign-up" className="font-semibold text-[#2563EB] hover:underline">
              Create an account
            </Link>
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-6">
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
                {error}
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="login-email">Email</Label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
                <Input
                  id="login-email"
                  type="email"
                  required
                  placeholder="owner@colombothreads.lk"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="pl-9"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="login-password">Password</Label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
                <Input
                  id="login-password"
                  type="password"
                  required
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="pl-9"
                />
              </div>
            </div>

            <Button type="submit" className="w-full">
              Sign In
            </Button>
          </form>

          <div className="border-t border-slate-200 pt-4">
            <p className="mb-2 text-xs font-medium text-slate-500">
              Demo credentials (click to autofill, any password works):
            </p>
            <div className="space-y-1.5">
              {DEMO_ACCOUNTS.map((account) => (
                <button
                  key={account.clerkUserId}
                  type="button"
                  onClick={() => fillDemoAccount(account)}
                  className="flex w-full items-center justify-between rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-left text-xs transition-colors hover:border-slate-300 hover:bg-slate-100"
                >
                  <div>
                    <p className="font-medium text-slate-900">{account.roleLabel}</p>
                    <p className="font-mono text-[11px] text-slate-500">{account.email}</p>
                  </div>
                  <span className="text-[11px] text-slate-500">{account.businessLabel}</span>
                </button>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
