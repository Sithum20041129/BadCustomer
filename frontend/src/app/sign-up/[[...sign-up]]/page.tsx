"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { SignUp } from "@clerk/nextjs";
import { Building2 } from "lucide-react";
import { IS_CLERK_ENABLED, useAppAuth } from "@/components/AuthProvider";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function SignUpPage() {
  const router = useRouter();
  const { setDevClerkUserId } = useAppAuth();

  if (!IS_CLERK_ENABLED) {
    return (
      <div className="mx-auto flex min-h-[70vh] max-w-md flex-col justify-center py-8">
        <Card>
          <CardHeader className="space-y-1 text-center">
            <div className="mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-lg bg-[#DE4E00] text-white">
              <Building2 className="h-5 w-5" />
            </div>
            <CardTitle className="text-xl">Register Your Store</CardTitle>
            <CardDescription>
              Clerk keys are not configured yet, so you can onboard a demo store
              account right away or sign in with an existing demo business.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <Button
              type="button"
              className="w-full"
              onClick={() => {
                setDevClerkUserId("user_dev_new_merchant");
                router.push("/onboarding");
              }}
            >
              Continue as New Business Owner
            </Button>
            <Link
              href="/login"
              className="flex h-10 w-full items-center justify-center rounded-lg border border-[var(--border-default)] bg-white text-sm font-semibold text-[#111827] transition-colors hover:bg-[var(--bg-subtle)]"
            >
              Already have an account? Log in
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="flex min-h-[75vh] items-center justify-center py-8">
      <SignUp
        routing="path"
        path="/sign-up"
        signInUrl="/sign-in"
        fallbackRedirectUrl="/onboarding"
      />
    </div>
  );
}
