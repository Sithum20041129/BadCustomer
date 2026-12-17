"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { ClerkProvider, useAuth } from "@clerk/nextjs";
import { apiRequest, type ApiAuthContext } from "@/lib/api";
import type { CurrentUser } from "@/lib/types";

const CLERK_PUBLISHABLE_KEY = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY ?? "";
export const IS_CLERK_ENABLED =
  CLERK_PUBLISHABLE_KEY.startsWith("pk_") && !CLERK_PUBLISHABLE_KEY.includes("replace_me");

interface AppAuthContextValue {
  isClerkMode: boolean;
  isLoaded: boolean;
  isSignedIn: boolean;
  currentUser: CurrentUser | null;
  loadingUser: boolean;
  userError: string | null;
  devClerkUserId: string;
  setDevClerkUserId: (id: string) => void;
  getAuthContext: () => Promise<ApiAuthContext>;
  refreshUser: () => Promise<void>;
}

const AppAuthContext = createContext<AppAuthContextValue | null>(null);

export const DEV_PERSONAS = [
  { id: "user_seed_owner_colombo", label: "Business Owner / Manager (Colombo Threads - Verified)" },
  { id: "user_seed_staff_colombo", label: "Business Staff (Kasun - Colombo Threads - Verified)" },
  { id: "user_seed_owner_gadgets", label: "Business Owner 2 (Lanka Gadgets - Verified)" },
  { id: "user_seed_owner_kandy", label: "Pending Business Owner (Kandy Crafts - Pending)" },
  { id: "user_seed_super_admin", label: "Super Admin (Platform Moderator)" },
  { id: "user_dev_new_merchant", label: "New User (No Business Yet)" },
];

function ClerkAuthBridge({ children }: { children: React.ReactNode }) {
  const { isLoaded, isSignedIn, getToken } = useAuth();
  const [currentUser, setCurrentUser] = useState<CurrentUser | null>(null);
  const [loadingUser, setLoadingUser] = useState(false);
  const [userError, setUserError] = useState<string | null>(null);

  const getAuthContext = useCallback(async (): Promise<ApiAuthContext> => {
    const token = await getToken();
    return { token };
  }, [getToken]);

  const refreshUser = useCallback(async () => {
    if (!isSignedIn) {
      setCurrentUser(null);
      return;
    }
    setLoadingUser(true);
    setUserError(null);
    try {
      const auth = await getAuthContext();
      const data = await apiRequest<{ user: CurrentUser }>("/auth/me", { auth });
      setCurrentUser(data.user);
    } catch (err) {
      setUserError(err instanceof Error ? err.message : "Failed to load user profile");
    } finally {
      setLoadingUser(false);
    }
  }, [getAuthContext, isSignedIn]);

  useEffect(() => {
    if (isLoaded && isSignedIn) {
      void refreshUser();
    } else if (isLoaded && !isSignedIn) {
      setCurrentUser(null);
    }
  }, [isLoaded, isSignedIn, refreshUser]);

  return (
    <AppAuthContext.Provider
      value={{
        isClerkMode: true,
        isLoaded,
        isSignedIn: Boolean(isSignedIn),
        currentUser,
        loadingUser,
        userError,
        devClerkUserId: "",
        setDevClerkUserId: () => {},
        getAuthContext,
        refreshUser,
      }}
    >
      {children}
    </AppAuthContext.Provider>
  );
}

function DevAuthBridge({ children }: { children: React.ReactNode }) {
  const [devClerkUserId, setDevClerkUserIdState] = useState<string>(DEV_PERSONAS[0].id);
  const [currentUser, setCurrentUser] = useState<CurrentUser | null>(null);
  const [loadingUser, setLoadingUser] = useState(false);
  const [userError, setUserError] = useState<string | null>(null);

  useEffect(() => {
    const saved = window.localStorage.getItem("badcustomer_dev_user");
    if (saved) {
      setDevClerkUserIdState(saved);
    }
  }, []);

  const setDevClerkUserId = useCallback((id: string) => {
    setDevClerkUserIdState(id);
    window.localStorage.setItem("badcustomer_dev_user", id);
  }, []);

  const getAuthContext = useCallback(async (): Promise<ApiAuthContext> => {
    return { devClerkUserId };
  }, [devClerkUserId]);

  const refreshUser = useCallback(async () => {
    setLoadingUser(true);
    setUserError(null);
    try {
      const auth = await getAuthContext();
      const data = await apiRequest<{ user: CurrentUser }>("/auth/me", { auth });
      setCurrentUser(data.user);
    } catch (err) {
      setCurrentUser(null);
      setUserError(err instanceof Error ? err.message : "Unable to reach backend API");
    } finally {
      setLoadingUser(false);
    }
  }, [getAuthContext]);

  useEffect(() => {
    void refreshUser();
  }, [refreshUser]);

  return (
    <AppAuthContext.Provider
      value={{
        isClerkMode: false,
        isLoaded: true,
        isSignedIn: true,
        currentUser,
        loadingUser,
        userError,
        devClerkUserId,
        setDevClerkUserId,
        getAuthContext,
        refreshUser,
      }}
    >
      {children}
    </AppAuthContext.Provider>
  );
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  if (IS_CLERK_ENABLED) {
    return (
      <ClerkProvider
        publishableKey={CLERK_PUBLISHABLE_KEY}
        signInUrl="/sign-in"
        signUpUrl="/sign-up"
        signInFallbackRedirectUrl="/onboarding"
        signUpFallbackRedirectUrl="/onboarding"
      >
        <ClerkAuthBridge>{children}</ClerkAuthBridge>
      </ClerkProvider>
    );
  }
  return <DevAuthBridge>{children}</DevAuthBridge>;
}

export function useAppAuth(): AppAuthContextValue {
  const ctx = useContext(AppAuthContext);
  if (!ctx) {
    throw new Error("useAppAuth must be used inside AuthProvider");
  }
  return ctx;
}
