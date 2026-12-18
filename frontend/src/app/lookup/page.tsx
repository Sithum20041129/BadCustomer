"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, Lock, Search, ShieldAlert } from "lucide-react";
import { useAppAuth } from "@/components/AuthProvider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { apiRequest } from "@/lib/api";
import { readCache, writeCache } from "@/lib/cache";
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
  const { isLoaded, isSignedIn, cacheScope, getAuthContext } = useAppAuth();
  const [phone, setPhone] = useState("");
  const [nic, setNic] = useState("");
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [searching, setSearching] = useState(false);
  const [result, setResult] = useState<MaskedRiskResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<LookupHistoryResponse | null>(null);

  const loadHistory = useCallback(
    async (options?: { force?: boolean }) => {
      const cached = readCache<LookupHistoryResponse>(cacheScope, "lookup_history");
      if (cached) {
        setHistory(cached.data);
        if (cached.isFresh && !options?.force) {
          return;
        }
      }
      try {
        const auth = await getAuthContext();
        const data = await apiRequest<LookupHistoryResponse>("/lookup/history", { auth });
        setHistory(data);
        writeCache(cacheScope, "lookup_history", data);
      } catch {
        if (!cached) {
          setHistory(null);
        }
      }
    },
    [cacheScope, getAuthContext]
  );

  useEffect(() => {
    if (!isLoaded || !isSignedIn) return;
    void loadHistory();
  }, [isLoaded, isSignedIn, loadHistory, cacheScope]);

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
      await loadHistory({ force: true });
    } catch (err) {
      setResult(null);
      setError(err instanceof Error ? err.message : "Could not check this phone number.");
    } finally {
      setSearching(false);
    }
  }

  const tierInfo =
    result?.riskTier === "HIGH"
      ? {
          badge: "danger" as const,
          bar: "bg-rose-600",
          panel: "border-rose-300 bg-rose-50/70",
          icon: ShieldAlert,
          iconColor: "text-rose-700",
          headline: "High Risk — Ask for Advance Payment",
          guidance:
            "This phone number has confirmed Cash-on-Delivery rejections. We recommend asking for a bank transfer or partial deposit before dispatching.",
        }
      : result?.riskTier === "MEDIUM"
        ? {
            badge: "warning" as const,
            bar: "bg-amber-500",
            panel: "border-amber-300 bg-amber-50/70",
            icon: AlertTriangle,
            iconColor: "text-amber-700",
            headline: "Medium Risk — Call Customer to Confirm",
            guidance:
              "Some delivery issues were reported in the past. Call the customer to confirm their address and availability before sending the parcel.",
          }
        : {
            badge: "success" as const,
            bar: "bg-emerald-600",
            panel: "border-emerald-300 bg-emerald-50/70",
            icon: CheckCircle2,
            iconColor: "text-emerald-700",
            headline: "Low Risk — Safe to Send COD",
            guidance:
              "No major Cash-on-Delivery issues found for this phone number. You can dispatch as usual.",
          };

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
                {searching ? "Checking..." : "Run a Risk Check"}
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
        <Card className={tierInfo.panel}>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <tierInfo.icon className={`h-6 w-6 ${tierInfo.iconColor}`} />
                <CardTitle className="text-xl">{tierInfo.headline}</CardTitle>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {result.identity_match_confidence !== undefined && (
                  <Badge variant="info" className="font-mono-tabular px-2.5 py-1 text-xs">
                    Match: {result.identity_match_confidence}% (
                    {result.match_type === "exact_anchor"
                      ? `Exact: ${result.matched_on?.join(", ")}`
                      : result.match_type === "fuzzy_pair"
                        ? "Fuzzy Name & Address"
                        : "No History"}
                    )
                  </Badge>
                )}
                <Badge
                  variant={tierInfo.badge}
                  className="font-mono-tabular px-3 py-1 text-sm font-semibold"
                >
                  Bad Percentage: {result.bad_percentage ?? result.riskScore}%
                </Badge>
              </div>
            </div>
            <CardDescription className="pt-1 text-slate-700">
              {result.reasoning || tierInfo.guidance}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div>
              <div className="mb-1.5 flex justify-between text-xs font-medium text-slate-600">
                <span>0 (Very Safe)</span>
                <span>50 (Caution)</span>
                <span>100 (Very High Risk)</span>
              </div>
              <div className="h-3 w-full overflow-hidden rounded-full bg-white/80 ring-1 ring-slate-200">
                <div
                  className={`h-full transition-all ${tierInfo.bar}`}
                  style={{ width: `${Math.max(4, Math.min(100, result.riskScore))}%` }}
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-lg border border-slate-200 bg-white p-4">
                <p className="text-xs text-slate-500">Confirmed Rejections</p>
                <p className="mt-1 text-2xl font-semibold text-slate-900">
                  {result.verifiedReportCount}
                </p>
                <p className="mt-0.5 text-[11px] text-slate-400">Verified with proof</p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-white p-4">
                <p className="text-xs text-slate-500">Shops Affected</p>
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
