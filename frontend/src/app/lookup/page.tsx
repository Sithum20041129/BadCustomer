"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { Lock, Search } from "lucide-react";
import { useAppAuth } from "@/components/AuthProvider";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { apiRequest } from "@/lib/api";
import { REJECTION_REASON_LABELS, type MaskedRiskResult } from "@/lib/types";

interface LookupHistoryResponse {
  quota: {
    limit: number;
    usedToday: number;
    remaining: number;
  };
  recentLookups: Array<{
    id: string;
    searchedPhoneHashPrefix: string;
    createdAt: string;
  }>;
}

export default function LookupPage() {
  const { currentUser, getAuthContext } = useAppAuth();
  const [phone, setPhone] = useState("");
  const [nic, setNic] = useState("");
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [searching, setSearching] = useState(false);
  const [result, setResult] = useState<MaskedRiskResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<LookupHistoryResponse | null>(null);

  const loadHistory = useCallback(async () => {
    try {
      const auth = await getAuthContext();
      const data = await apiRequest<LookupHistoryResponse>("/lookup/history", { auth });
      setHistory(data);
    } catch {
      setHistory(null);
    }
  }, [getAuthContext]);

  useEffect(() => {
    void loadHistory();
  }, [loadHistory, currentUser?.clerkUserId]);

  async function handleLookup(e: FormEvent) {
    e.preventDefault();
    setSearching(true);
    setError(null);
    try {
      const auth = await getAuthContext();
      const data = await apiRequest<MaskedRiskResult>("/lookup", {
        method: "POST",
        auth,
        body: JSON.stringify({
          phone: phone.trim(),
          nic: nic.trim() || undefined,
          email: email.trim() || undefined,
          name: name.trim() || undefined,
          address: address.trim() || undefined,
        }),
      });
      setResult(data);
      await loadHistory();
    } catch (err) {
      setResult(null);
      setError(err instanceof Error ? err.message : "Could not check this phone number.");
    } finally {
      setSearching(false);
    }
  }

  const pendingCount = result?.metrics?.pending_report_count ?? 0;
  const hasHistory = Boolean(result?.verifiedReportCount);
  const needsReview = result?.match_type === "fuzzy_pair";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Check a Customer Before Dispatch
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Type the customer&apos;s phone number to see their Cash-on-Delivery reliability
            score.
          </p>
        </div>

        {history && (
          <div className="rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-right">
            <p className="text-xs text-slate-500">Today&apos;s Remaining Checks</p>
            <p className="text-sm font-semibold text-slate-900">
              {history.quota.remaining}{" "}
              <span className="font-normal text-slate-500">
                of {history.quota.limit} left
              </span>
            </p>
          </div>
        )}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Order Identity Check</CardTitle>
          <CardDescription>
            Phone number is required. Add optional NIC, email, name, or delivery address
            to catch repeat refusers using alternate phone numbers.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleLookup} className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="lookup-phone">Customer Phone Number *</Label>
              <Input
                id="lookup-phone"
                required
                placeholder="e.g., 077 123 4567"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="h-11 text-base"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="lookup-name">
                Customer Name{" "}
                <span className="font-normal text-slate-400">(optional)</span>
              </Label>
              <Input
                id="lookup-name"
                placeholder="e.g., Kamal Perera"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="h-11"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="lookup-nic">
                NIC Number{" "}
                <span className="font-normal text-slate-400">(optional)</span>
              </Label>
              <Input
                id="lookup-nic"
                placeholder="e.g., 951234567V or 199512304567"
                value={nic}
                onChange={(e) => setNic(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="lookup-email">
                Email <span className="font-normal text-slate-400">(optional)</span>
              </Label>
              <Input
                id="lookup-email"
                type="email"
                placeholder="e.g., buyer@gmail.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="lookup-address">
                Delivery Address{" "}
                <span className="font-normal text-slate-400">(optional)</span>
              </Label>
              <Input
                id="lookup-address"
                placeholder="e.g., No. 42, Galle Rd, Dehiwala, 10350"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
              />
            </div>

            <div className="sm:col-span-2">
              <Button type="submit" size="lg" disabled={searching}>
                <Search className="h-4 w-4" />
                {searching ? "Checking..." : "Check incident history"}
              </Button>
            </div>
          </form>

          <p className="mt-3 flex items-center gap-1.5 text-xs text-slate-500">
            <Lock className="h-3.5 w-3.5" />
            Privacy protected: phone numbers are never stored in plain text, and customer
            names or addresses are never shown.
          </p>

          {error && (
            <div className="mt-4 rounded-md border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
              {error}
            </div>
          )}
        </CardContent>
      </Card>

      {result && (
        <Card>
          <CardHeader>
            <CardTitle className="text-xl">
              {needsReview ? "Possible history match" : hasHistory ? "Verified incident history" : pendingCount ? "Unverified reports found" : "Insufficient history"}
            </CardTitle>
            <CardDescription>
              {needsReview
                ? "Similar name and address records need manual confirmation."
                : hasHistory
                  ? "Review the reported incidents and confirm the current order details with the buyer."
                  : pendingCount
                    ? "Confirm the current order details with the buyer."
                    : "No incident history matched these details. Follow your usual order confirmation process."}
            </CardDescription>
          </CardHeader>
          {pendingCount > 0 && (
            <CardContent className="text-sm text-slate-700">
              Pending merchant reports: {pendingCount}
            </CardContent>
          )}
          {hasHistory && !needsReview && (
          <CardContent>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-lg border border-slate-200 bg-white p-4">
                <p className="text-xs text-slate-500">Moderator-verified reports</p>
                <p className="mt-1 text-2xl font-semibold text-slate-900">
                  {result.verifiedReportCount}
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-white p-4">
                <p className="text-xs text-slate-500">Reporting shops</p>
                <p className="mt-1 text-2xl font-semibold text-slate-900">
                  {result.distinctBusinessCount}
                </p>
                <p className="mt-0.5 text-[11px] text-slate-400">Different verified sellers</p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-white p-4">
                <p className="text-xs text-slate-500">Most Common Issue</p>
                <p className="mt-1 text-sm font-semibold text-slate-900">
                  {result.mostCommonReason
                    ? REJECTION_REASON_LABELS[result.mostCommonReason]
                    : "No issues recorded"}
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-white p-4">
                <p className="text-xs text-slate-500">Last Reported Date</p>
                <p className="mt-1 text-sm font-semibold text-slate-900">
                  {result.lastReportedAt
                    ? new Date(result.lastReportedAt).toLocaleDateString()
                    : "Never"}
                </p>
              </div>
            </div>
          </CardContent>
          )}
        </Card>
      )}

      {history && history.recentLookups.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Recent Checks by Your Team</CardTitle>
            <CardDescription>
              Phone numbers are hidden for customer privacy — only an anonymous reference and
              timestamp are kept.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="divide-y divide-slate-200 rounded-md border border-slate-200 text-sm">
              {history.recentLookups.map((log, index) => (
                <div
                  key={log.id}
                  className="flex items-center justify-between px-4 py-2.5"
                >
                  <span className="text-xs text-slate-700">
                    Check #{history.recentLookups.length - index}{" "}
                    <span className="ml-1 font-mono text-[11px] text-slate-400">
                      ({log.searchedPhoneHashPrefix})
                    </span>
                  </span>
                  <span className="text-xs text-slate-500">
                    {new Date(log.createdAt).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
