"use client";

import { useRouter } from "next/navigation";
import { SignIn } from "@clerk/nextjs";
import { LogIn } from "lucide-react";
import { DEV_PERSONAS, IS_CLERK_ENABLED, useAppAuth } from "@/components/AuthProvider";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function SignInPage() {
  const router = useRouter();
  const { devClerkUserId, setDevClerkUserId } = useAppAuth();

  if (IS_CLERK_ENABLED) {
    return (
      <div className="flex min-h-[75vh] items-center justify-center py-8">
        <SignIn
          routing="path"
          path="/sign-in"
          signUpUrl="/sign-up"
          fallbackRedirectUrl="/onboarding"
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-md py-10">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <LogIn className="h-5 w-5" />
            Sign In (Demo Accounts)
          </CardTitle>
          <CardDescription>
            Choose a seeded demo account to explore the Business Owner, Staff, or Super Admin
            dashboards. Add Clerk keys in <code className="font-mono text-xs">.env.local</code>{" "}
            for live Clerk authentication.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          {DEV_PERSONAS.map((persona) => {
            const isCurrent = devClerkUserId === persona.id;
            return (
              <button
                key={persona.id}
                type="button"
                onClick={() => {
                  setDevClerkUserId(persona.id);
                  if (persona.id === "user_seed_super_admin") {
                    router.push("/admin");
                  } else if (persona.id === "user_seed_staff_colombo") {
                    router.push("/lookup");
                  } else {
                    router.push("/onboarding");
                  }
                }}
                className={`flex w-full items-center justify-between rounded-md border px-3.5 py-2.5 text-left text-sm transition-colors ${
                  isCurrent
                    ? "border-slate-900 bg-slate-900 text-white"
                    : "border-slate-200 bg-white text-slate-800 hover:bg-slate-50"
                }`}
              >
                <span className="font-medium">{persona.label}</span>
                {isCurrent && <span className="text-xs opacity-80">Active</span>}
              </button>
            );
          })}
        </CardContent>
      </Card>
    </div>
  );
}
