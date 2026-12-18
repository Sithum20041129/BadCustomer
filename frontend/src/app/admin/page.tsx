"use client";

import { FormEvent, Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  Check,
  ExternalLink,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { useAppAuth } from "@/components/AuthProvider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { apiRequest } from "@/lib/api";
import { readCache, writeCache } from "@/lib/cache";
import {
  BUSINESS_STATUS_LABELS,
  REJECTION_REASON_LABELS,
  REPORT_STATUS_LABELS,
  type AdminOverview,
  type Business,
  type BusinessStatus,
  type IncidentReportItem,
  type RejectionReason,
  type ReportReasonOption,
  type ReportStatus,
} from "@/lib/types";

type AdminTab = "businesses" | "reports" | "settings";

function AdminDashboardContent() {
  const { isLoaded, isSignedIn, cacheScope, getAuthContext } = useAppAuth();
  const searchParams = useSearchParams();
  const tabParam = searchParams.get("tab");
  const activeTab: AdminTab =
    tabParam === "reports" || tabParam === "settings" ? tabParam : "businesses";

  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [businesses, setBusinesses] = useState<Business[]>([]);
  const [reports, setReports] = useState<IncidentReportItem[]>([]);
  const [reasons, setReasons] = useState<ReportReasonOption[]>([]);

  const [bizFilter, setBizFilter] = useState<BusinessStatus | "ALL">("ALL");
  const [reportFilter, setReportFilter] = useState<ReportStatus | "ALL">("ALL");
  const [limitEdits, setLimitEdits] = useState<Record<string, string>>({});
  const [notesByReportId, setNotesByReportId] = useState<Record<string, string>>({});

  // Add new report reason form
  const [newReasonLabel, setNewReasonLabel] = useState("");
  const [newReasonDescription, setNewReasonDescription] = useState("");
  const [newReasonWeight, setNewReasonWeight] = useState("20");
  const [addingReason, setAddingReason] = useState(false);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadAdminData = useCallback(
    async (options?: { force?: boolean }) => {
      const cached = readCache<{
        overview: AdminOverview;
        businesses: Business[];
        reports: IncidentReportItem[];
        reasons: ReportReasonOption[];
      }>(cacheScope, "admin_dashboard");

      if (cached) {
        setOverview(cached.data.overview);
        setBusinesses(cached.data.businesses);
        setReports(cached.data.reports);
        setReasons(cached.data.reasons);
        const initialLimits: Record<string, string> = {};
        for (const biz of cached.data.businesses) {
          initialLimits[biz.id] = String(biz.dailyLookupLimit);
        }
        setLimitEdits(initialLimits);
        setLoading(false);
        if (cached.isFresh && !options?.force) {
          return;
        }
      } else {
        setLoading(true);
      }

      setError(null);
      try {
        const auth = await getAuthContext();
        const [ovRes, bizRes, repRes, reasonRes] = await Promise.all([
          apiRequest<AdminOverview>("/admin/overview", { auth }),
          apiRequest<{ items: Business[] }>("/admin/businesses?limit=100", { auth }),
          apiRequest<{ items: IncidentReportItem[] }>("/admin/reports?limit=100", { auth }),
          apiRequest<{ items: ReportReasonOption[] }>("/admin/settings/reasons", { auth }),
        ]);
        setOverview(ovRes);
        setBusinesses(bizRes.items);
        setReports(repRes.items);
        setReasons(reasonRes.items);

        const initialLimits: Record<string, string> = {};
        for (const biz of bizRes.items) {
          initialLimits[biz.id] = String(biz.dailyLookupLimit);
        }
        setLimitEdits(initialLimits);
        writeCache(cacheScope, "admin_dashboard", {
          overview: ovRes,
          businesses: bizRes.items,
          reports: repRes.items,
          reasons: reasonRes.items,
        });
      } catch (err) {
        if (!cached) {
          setError(
            err instanceof Error
              ? err.message
              : "Only Platform Admins can access this dashboard."
          );
        }
      } finally {
        setLoading(false);
      }
    },
    [cacheScope, getAuthContext]
  );

  useEffect(() => {
    if (!isLoaded || !isSignedIn) return;
    void loadAdminData();
  }, [isLoaded, isSignedIn, loadAdminData, cacheScope]);

  async function handleBusinessUpdate(
    biz: Business,
    status: BusinessStatus,
    customLimit?: number
  ) {
    setError(null);
    setNotice(null);
    try {
      const auth = await getAuthContext();
      await apiRequest(`/admin/businesses/${biz.id}/status`, {
        method: "PATCH",
        auth,
        body: JSON.stringify({
          status,
          ...(customLimit !== undefined ? { dailyLookupLimit: customLimit } : {}),
        }),
      });
      setNotice(
        customLimit !== undefined
          ? `Updated ${biz.name} daily check limit to ${customLimit}/day.`
          : `${biz.name} is now "${BUSINESS_STATUS_LABELS[status]}".`
      );
      await loadAdminData({ force: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update shop.");
    }
  }

  async function handleReportDecision(
    id: string,
    status: Extract<ReportStatus, "VERIFIED" | "REJECTED" | "RESOLVED">
  ) {
    setError(null);
    setNotice(null);
    try {
      const auth = await getAuthContext();
      const res = await apiRequest<{
        recalculatedRisk: { riskScore: number; riskTier: string } | null;
      }>(`/admin/reports/${id}/status`, {
        method: "PATCH",
        auth,
        body: JSON.stringify({
          status,
          adminNote: notesByReportId[id]?.trim() || undefined,
        }),
      });
      const scoreMsg = res.recalculatedRisk
        ? ` Customer risk score updated to ${res.recalculatedRisk.riskScore}/100 (${res.recalculatedRisk.riskTier}).`
        : "";
      setNotice(`Report marked "${REPORT_STATUS_LABELS[status]}".${scoreMsg}`);
      await loadAdminData({ force: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update report.");
    }
  }

  async function handleAddReason(e: FormEvent) {
    e.preventDefault();
    setAddingReason(true);
    setError(null);
    setNotice(null);
    try {
      const auth = await getAuthContext();
      await apiRequest("/admin/settings/reasons", {
        method: "POST",
        auth,
        body: JSON.stringify({
          label: newReasonLabel,
          description: newReasonDescription.trim() || undefined,
          weight: Number(newReasonWeight),
        }),
      });
      setNotice(`Added new customer report reason "${newReasonLabel.trim()}".`);
      setNewReasonLabel("");
      setNewReasonDescription("");
      setNewReasonWeight("20");
      await loadAdminData({ force: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add report reason.");
    } finally {
      setAddingReason(false);
    }
  }

  async function handleToggleReason(reason: ReportReasonOption) {
    setError(null);
    setNotice(null);
    try {
      const auth = await getAuthContext();
      await apiRequest(`/admin/settings/reasons/${reason.id}`, {
        method: "PATCH",
        auth,
        body: JSON.stringify({ isActive: !reason.isActive }),
      });
      setNotice(
        `"${reason.label}" is now ${!reason.isActive ? "active" : "disabled"}.`
      );
      await loadAdminData({ force: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update report reason.");
    }
  }

  async function handleDeleteReason(reason: ReportReasonOption) {
    setError(null);
    setNotice(null);
    try {
      const auth = await getAuthContext();
      await apiRequest(`/admin/settings/reasons/${reason.id}`, {
        method: "DELETE",
        auth,
      });
      setNotice(`Removed custom report reason "${reason.label}".`);
      await loadAdminData({ force: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not remove report reason.");
    }
  }

  const filteredBusinesses =
    bizFilter === "ALL" ? businesses : businesses.filter((b) => b.status === bizFilter);
  const filteredReports =
    reportFilter === "ALL" ? reports : reports.filter((r) => r.status === reportFilter);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          Platform Admin Dashboard
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Manage registered shops, review reported COD cases, and configure customer report
          reasons.
        </p>
      </div>

      {/* Platform KPI Summary Strip */}
      {overview && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-lg border border-slate-200 bg-white p-4">
            <p className="text-xs font-medium text-slate-500">Registered Businesses</p>
            <p className="mt-1 text-2xl font-semibold text-slate-900">
              {overview.totalBusinesses}
            </p>
            <p className="mt-0.5 text-xs text-slate-500">
              {overview.businessesByStatus.VERIFIED} verified •{" "}
              {overview.businessesByStatus.PENDING} waiting
            </p>
          </div>
          <div className="rounded-lg border border-amber-200 bg-amber-50/50 p-4">
            <p className="text-xs font-medium text-amber-800">Shops Waiting Approval</p>
            <p className="mt-1 text-2xl font-semibold text-amber-950">
              {overview.businessesByStatus.PENDING}
            </p>
            <p className="mt-0.5 text-xs text-amber-700">Needs admin review</p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white p-4">
            <p className="text-xs font-medium text-slate-500">Total Reported Cases</p>
            <p className="mt-1 text-2xl font-semibold text-slate-900">
              {overview.totalReports}
            </p>
            <p className="mt-0.5 text-xs text-slate-500">
              {overview.reportsByStatus.VERIFIED} confirmed •{" "}
              {overview.reportsByStatus.PENDING} under review
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white p-4">
            <p className="text-xs font-medium text-slate-500">Report Reasons Configured</p>
            <p className="mt-1 text-2xl font-semibold text-slate-900">
              {reasons.filter((r) => r.isActive).length}
            </p>
            <p className="mt-0.5 text-xs text-slate-500">
              {reasons.length} total reasons
            </p>
          </div>
        </div>
      )}

      {error && (
        <div className="rounded-md border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {error}
        </div>
      )}
      {notice && (
        <div className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {notice}
        </div>
      )}

      {loading ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-slate-500">
            Loading platform admin data...
          </CardContent>
        </Card>
      ) : activeTab === "businesses" ? (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {(["ALL", "PENDING", "VERIFIED", "SUSPENDED"] as const).map((status) => (
              <Button
                key={status}
                size="sm"
                variant={bizFilter === status ? "default" : "outline"}
                onClick={() => setBizFilter(status)}
              >
                {status === "ALL" ? "All Shops" : BUSINESS_STATUS_LABELS[status]}
              </Button>
            ))}
          </div>

          {filteredBusinesses.map((biz) => {
            const byReason = biz.reportBreakdown?.byReason;
            return (
              <Card key={biz.id}>
                <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <CardTitle>{biz.name}</CardTitle>
                      <Badge
                        variant={
                          biz.status === "VERIFIED"
                            ? "success"
                            : biz.status === "PENDING"
                              ? "warning"
                              : "danger"
                        }
                      >
                        {BUSINESS_STATUS_LABELS[biz.status]}
                      </Badge>
                    </div>
                    <CardDescription>
                      BRN / Store Link: <strong>{biz.brnOrUrl}</strong> • Phone:{" "}
                      <span className="font-mono">{biz.contactPhone}</span> • Registered:{" "}
                      {new Date(biz.createdAt).toLocaleDateString()}
                    </CardDescription>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      variant="success"
                      disabled={biz.status === "VERIFIED"}
                      onClick={() => handleBusinessUpdate(biz, "VERIFIED")}
                    >
                      <Check className="h-4 w-4" />
                      Approve Shop
                    </Button>
                    <Button
                      size="sm"
                      variant="destructive"
                      disabled={biz.status === "SUSPENDED"}
                      onClick={() => handleBusinessUpdate(biz, "SUSPENDED")}
                    >
                      <X className="h-4 w-4" />
                      Suspend
                    </Button>
                  </div>
                </CardHeader>

                <CardContent className="space-y-4">
                  <div className="grid gap-3 sm:grid-cols-3">
                    <div className="rounded-md border border-slate-200 bg-slate-50 px-3.5 py-2.5">
                      <p className="text-xs text-slate-500">Team Size</p>
                      <p className="text-base font-semibold text-slate-900">
                        {biz._count?.users ?? 0} users
                      </p>
                    </div>
                    <div className="rounded-md border border-slate-200 bg-slate-50 px-3.5 py-2.5">
                      <p className="text-xs text-slate-500">Total Reported Cases</p>
                      <p className="text-base font-semibold text-slate-900">
                        {biz._count?.incidentReports ?? 0} reports
                      </p>
                    </div>
                    <div className="flex items-center justify-between gap-2 rounded-md border border-slate-200 bg-slate-50 px-3.5 py-2">
                      <div>
                        <p className="text-xs text-slate-500">Daily Check Limit</p>
                        <Input
                          type="number"
                          min={10}
                          max={10000}
                          value={limitEdits[biz.id] ?? String(biz.dailyLookupLimit)}
                          onChange={(e) =>
                            setLimitEdits((prev) => ({ ...prev, [biz.id]: e.target.value }))
                          }
                          className="mt-1 h-7 w-24 text-xs"
                        />
                      </div>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          handleBusinessUpdate(
                            biz,
                            biz.status,
                            Number(limitEdits[biz.id] || biz.dailyLookupLimit)
                          )
                        }
                      >
                        Save
                      </Button>
                    </div>
                  </div>

                  {byReason && (
                    <div className="rounded-md border border-slate-200 bg-white p-3">
                      <p className="mb-2 text-xs font-medium text-slate-500">
                        Reported Cases by Type
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {(Object.keys(REJECTION_REASON_LABELS) as RejectionReason[]).map(
                          (reasonKey) => (
                            <Badge key={reasonKey} variant="default">
                              {REJECTION_REASON_LABELS[reasonKey]}: {byReason[reasonKey] ?? 0}
                            </Badge>
                          )
                        )}
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      ) : activeTab === "reports" ? (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {(["ALL", "PENDING", "VERIFIED", "REJECTED", "RESOLVED"] as const).map(
              (status) => (
                <Button
                  key={status}
                  size="sm"
                  variant={reportFilter === status ? "default" : "outline"}
                  onClick={() => setReportFilter(status)}
                >
                  {status === "ALL" ? "All Reports" : REPORT_STATUS_LABELS[status]}
                </Button>
              )
            )}
          </div>

          {filteredReports.map((report) => (
            <Card key={report.id}>
              <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <CardTitle className="text-base">
                      {report.customerName || report.deliveryCity}
                    </CardTitle>
                    <Badge
                      variant={
                        report.status === "VERIFIED"
                          ? "success"
                          : report.status === "PENDING"
                            ? "warning"
                            : report.status === "REJECTED"
                              ? "danger"
                              : "info"
                      }
                    >
                      {REPORT_STATUS_LABELS[report.status]}
                    </Badge>
                    <Badge variant="default">
                      {REJECTION_REASON_LABELS[report.reason]}
                    </Badge>
                  </div>
                  <CardDescription>
                    Reported by <strong>{report.business?.name}</strong> •{" "}
                    {[
                      report.addressLine1,
                      report.addressApartment,
                      report.addressStreet,
                      report.deliveryCity,
                      report.postalCode,
                    ]
                      .filter(Boolean)
                      .join(", ")}
                  </CardDescription>
                </div>
              </CardHeader>

              <CardContent className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <Input
                  placeholder="Add an optional note (e.g., Return slip confirmed)"
                  value={notesByReportId[report.id] ?? report.adminNote ?? ""}
                  onChange={(e) =>
                    setNotesByReportId((prev) => ({
                      ...prev,
                      [report.id]: e.target.value,
                    }))
                  }
                  className="max-w-md"
                />
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant="success"
                    onClick={() => handleReportDecision(report.id, "VERIFIED")}
                  >
                    Confirm Report
                  </Button>
                  <Button
                    size="sm"
                    variant="destructive"
                    onClick={() => handleReportDecision(report.id, "REJECTED")}
                  >
                    Decline
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => handleReportDecision(report.id, "RESOLVED")}
                  >
                    Mark Resolved
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-5">
          <Card className="lg:col-span-3">
            <CardHeader>
              <CardTitle>Customer Report Reasons</CardTitle>
              <CardDescription>
                Manage the rejection reasons shops can select and how many risk points each
                reason adds.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {reasons.map((reason) => (
                <div
                  key={reason.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white p-3.5"
                >
                  <div className="max-w-md space-y-0.5">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-medium text-slate-900">{reason.label}</p>
                      <Badge variant={reason.isActive ? "success" : "default"}>
                        {reason.isActive ? "Active" : "Disabled"}
                      </Badge>
                      <Badge variant="info">+{reason.weight} pts</Badge>
                    </div>
                    {reason.description && (
                      <p className="text-xs text-slate-500">{reason.description}</p>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleToggleReason(reason)}
                    >
                      {reason.isActive ? "Disable" : "Enable"}
                    </Button>
                    {!reason.isSystem && (
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                        onClick={() => handleDeleteReason(reason)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>

          <div className="space-y-6 lg:col-span-2">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Plus className="h-5 w-5" />
                  Add Customer Report Reason
                </CardTitle>
                <CardDescription>
                  Create a new rejection category with its risk score weight (5–50 points).
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleAddReason} className="space-y-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="reason-label">Reason Title *</Label>
                    <Input
                      id="reason-label"
                      required
                      placeholder="e.g., Gave wrong delivery address"
                      value={newReasonLabel}
                      onChange={(e) => setNewReasonLabel(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="reason-desc">Short Explanation (optional)</Label>
                    <Input
                      id="reason-desc"
                      placeholder="e.g., Address did not exist or was intentionally fake"
                      value={newReasonDescription}
                      onChange={(e) => setNewReasonDescription(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="reason-weight">Risk Score Points (5–50) *</Label>
                    <Input
                      id="reason-weight"
                      type="number"
                      min={5}
                      max={50}
                      required
                      value={newReasonWeight}
                      onChange={(e) => setNewReasonWeight(e.target.value)}
                    />
                  </div>
                  <Button type="submit" className="w-full" disabled={addingReason}>
                    {addingReason ? "Adding..." : "Add Report Reason"}
                  </Button>
                </form>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Scoring Rules Reference</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-xs text-slate-600">
                <p>
                  <strong>Low Risk:</strong> 0 – 25 points (Safe to send COD)
                </p>
                <p>
                  <strong>Medium Risk:</strong> 26 – 60 points (Call customer to confirm)
                </p>
                <p>
                  <strong>High Risk:</strong> 61 – 100 points (Ask for advance payment)
                </p>
                <p>
                  <strong>Multi-Shop Multiplier:</strong> 1.3x when 2 or more different shops
                  report the same customer.
                </p>
                <p>
                  <strong>Time Decay:</strong> 50% weight after 6 months; 20% weight after 12
                  months.
                </p>
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}

export default function AdminDashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="py-12 text-center text-sm text-slate-500">
          Loading platform admin dashboard...
        </div>
      }
    >
      <AdminDashboardContent />
    </Suspense>
  );
}
