"use client";

import Link from "next/link";
import { SignUp } from "@clerk/nextjs";
import { IS_CLERK_ENABLED } from "@/components/AuthProvider";

export default function SignUpPage() {
  if (!IS_CLERK_ENABLED) {
    return (
      <div className="mx-auto max-w-md rounded-lg border border-slate-200 bg-white p-6 text-center">
        <h1 className="text-lg font-semibold text-slate-900">Clerk Auth Not Configured</h1>
        <p className="mt-2 text-sm text-slate-600">
          Set <code className="font-mono text-xs">NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY</code> in{" "}
          <code className="font-mono text-xs">frontend/.env.local</code> to enable Clerk sign-up,
          or use the Dev Persona selector in the header.
        </p>
        <Link
          href="/"
          className="mt-4 inline-block rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white"
        >
          Return Home
        </Link>
      </div>
    );
  }

  return (
    <div className="flex min-h-[75vh] items-center justify-center py-8">
      <SignUp routing="path" path="/sign-up" signInUrl="/sign-in" />
    </div>
  );
}
