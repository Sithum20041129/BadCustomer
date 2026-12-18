"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useCallback, useEffect, useState } from "react";
import {
  Building2,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  FileWarning,
  KeyRound,
  Plus,
  Settings,
  Trash2,
  UserPlus,
  Users,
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
  ROLE_LABELS,
  type Business,
  type IncidentReportItem,
} from "@/lib/types";

type BusinessTab = "staff" | "reports" | "settings";

export default function MyBusinessPage() {
  const router = useRouter();
  const { isLoaded, isSignedIn, cacheScope, currentUser, getAuthContext, refreshUser } =
    useAppAuth();
  const [business, setBusiness] = useState<Business | null>(null);
  const [reports, setReports] = useState<IncidentReportItem[]>([]);
  const [activeTab, setActiveTab] = useState<BusinessTab>("staff");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Join existing company by code
  const [joinCode, setJoinCode] = useState("");
  const [joining, setJoining] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  // New shop registration (initial setup or popup modal for managers)
  const [showAddBusinessModal, setShowAddBusinessModal] = useState(false);
  const [regName, setRegName] = useState("");
  const [regBrnOrUrl, setRegBrnOrUrl] = useState("");
  const [regContactPhone, setRegContactPhone] = useState("");
  const [registering, setRegistering] = useState(false);

  // Onboard new staff member form
  const [staffName, setStaffName] = useState("");
  const [staffEmail, setStaffEmail] = useState("");
  const [addingStaff, setAddingStaff] = useState(false);
  const [removingId, setRemovingId] = useState<string | null>(null);

  // Business settings form
  const [editName, setEditName] = useState("");
  const [editBrnOrUrl, setEditBrnOrUrl] = useState("");
  const [editContactPhone, setEditContactPhone] = useState("");
  const [savingSettings, setSavingSettings] = useState(false);

  const isManager =
    currentUser?.role === "BUSINESS_OWNER" || currentUser?.role === "SUPER_ADMIN";

  const loadBusinessData = useCallback(
    async (options?: { force?: boolean }) => {
      const cached = readCache<{ business: Business | null; reports: IncidentReportItem[] }>(
        cacheScope,
        "business_dashboard"
      );

      if (cached) {
        setBusiness(cached.data.business);
        setReports(cached.data.reports);
        if (cached.data.business) {
          setEditName(cached.data.business.name);
          setEditBrnOrUrl(cached.data.business.brnOrUrl);
          setEditContactPhone(cached.data.business.contactPhone);
        }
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
        const bizRes = await apiRequest<{ business: Business | null }>("/businesses/me", {
          auth,
        });
        setBusiness(bizRes.business);

        let loadedReports: IncidentReportItem[] = [];
        if (bizRes.business) {
          setEditName(bizRes.business.name);
          setEditBrnOrUrl(bizRes.business.brnOrUrl);
          setEditContactPhone(bizRes.business.contactPhone);

          if (bizRes.business.status === "VERIFIED") {
            try {
              const repRes = await apiRequest<{ items: IncidentReportItem[] }>(
                "/reports?limit=50",
                { auth }
              );
              loadedReports = repRes.items;
            } catch {
              loadedReports = [];
            }
          }
        }
        setReports(loadedReports);
        writeCache(cacheScope, "business_dashboard", {
          business: bizRes.business,
          reports: loadedReports,
        });
      } catch (err) {
        if (!cached) {
          setError(err instanceof Error ? err.message : "Could not load your business details.");
        }
      } finally {
        setLoading(false);
      }
    },
    [cacheScope, getAuthContext]
  );

  useEffect(() => {
    if (!isLoaded || !isSignedIn) return;
    if (currentUser?.role === "SUPER_ADMIN") {
      router.replace("/admin?tab=businesses");
      return;
    }
    void loadBusinessData();
  }, [isLoaded, isSignedIn, loadBusinessData, cacheScope, currentUser?.role, router]);

  async function handleJoinByCode(e: FormEvent) {
    e.preventDefault();
    setJoining(true);
    setError(null);
    setSuccess(null);
    try {
      const auth = await getAuthContext();
      const res = await apiRequest<{ business: Business }>("/businesses/join", {
        method: "POST",
        auth,
        body: JSON.stringify({ joinCode }),
      });
      setSuccess(`Welcome! You have joined ${res.business.name} as a Staff Member.`);
      setJoinCode("");
      await refreshUser({ force: true });
      await loadBusinessData({ force: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not join company with that code.");
    } finally {
      setJoining(false);
    }
  }

  function handleCopyJoinCode(code: string) {
    void navigator.clipboard.writeText(code);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  }

  async function handleRegister(e: FormEvent) {
    e.preventDefault();
    setRegistering(true);
    setError(null);
    setSuccess(null);
    try {
      const auth = await getAuthContext();
      await apiRequest("/businesses", {
        method: "POST",
        auth,
        body: JSON.stringify({
          name: regName,
          brnOrUrl: regBrnOrUrl,
          contactPhone: regContactPhone,
        }),
      });
      setSuccess("Shop registered! Your business is active and ready to use.");
      setRegName("");
      setRegBrnOrUrl("");
      setRegContactPhone("");
      setShowAddBusinessModal(false);
      await refreshUser({ force: true });
      await loadBusinessData({ force: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not register your business.");
    } finally {
      setRegistering(false);
    }
  }

  async function handleOnboardStaff(e: FormEvent) {
    e.preventDefault();
    setAddingStaff(true);
    setError(null);
    setSuccess(null);
    try {
      const auth = await getAuthContext();
      await apiRequest("/businesses/staff", {
        method: "POST",
        auth,
        body: JSON.stringify({
          name: staffName.trim() || undefined,
          email: staffEmail.trim(),
        }),
      });
      setSuccess(`Onboarded ${staffName.trim() || staffEmail.trim()} as a Staff Member.`);
      setStaffName("");
      setStaffEmail("");
      await loadBusinessData({ force: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not onboard staff member.");
    } finally {
      setAddingStaff(false);
    }
  }

  async function handleRemoveStaff(userId: string, label: string) {
    setRemovingId(userId);
    setError(null);
    setSuccess(null);
    try {
      const auth = await getAuthContext();
      await apiRequest(`/businesses/staff/${userId}`, {
        method: "DELETE",
        auth,
      });
      setSuccess(`Removed ${label} from your team.`);
      await loadBusinessData({ force: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not remove staff member.");
    } finally {
      setRemovingId(null);
    }
  }

  async function handleSaveSettings(e: FormEvent) {
    e.preventDefault();
    setSavingSettings(true);
    setError(null);
    setSuccess(null);
    try {
      const auth = await getAuthContext();
      await apiRequest("/businesses/me", {
        method: "PATCH",
        auth,
        body: JSON.stringify({
          name: editName,
          brnOrUrl: editBrnOrUrl,
          contactPhone: editContactPhone,
        }),
      });
      setSuccess("Business settings saved.");
      await refreshUser({ force: true });
      await loadBusinessData({ force: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save business settings.");
    } finally {
      setSavingSettings(false);
    }
  }

  if (loading) {
    return (
      <Card>
        <CardContent className="py-12 text-center text-sm text-slate-500">
          Loading your business dashboard...
        </CardContent>
      </Card>
    );
  }

  // Show two clear options if this user does not belong to a company yet
  if (!business) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Get Started with COD Shield
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Join your employer&apos;s company using a Company Code, or register your own
            online shop.
          </p>
        </div>

        {error && (
          <div className="rounded-md border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
            {error}
          </div>
        )}
        {success && (
          <div className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
            {success}
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <KeyRound className="h-5 w-5" />
                Join an Existing Company
              </CardTitle>
              <CardDescription>
                Are you a dispatch or order-confirmation staff member? Enter the Company Join
                Code from your Business Manager.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleJoinByCode} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="join-code">Company Join Code *</Label>
                  <Input
                    id="join-code"
                    required
                    placeholder="e.g., COD-A7K9P2"
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                    className="font-mono uppercase"
                  />
                </div>
                <Button type="submit" size="lg" className="w-full" disabled={joining}>
                  {joining ? "Joining Company..." : "Join Company"}
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Building2 className="h-5 w-5" />
                Register a New Shop
              </CardTitle>
              <CardDescription>
                Own or manage an online store? Register your shop to start checking customers
                and onboarding staff right away.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleRegister} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="biz-name">Shop / Business Name *</Label>
                  <Input
                    id="biz-name"
                    required
                    placeholder="e.g., Colombo Threads Apparel"
                    value={regName}
                    onChange={(e) => setRegName(e.target.value)}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="biz-brn">
                    Business Registration No. (BRN) or Instagram / Website Link{" "}
                    <span className="font-normal text-slate-400">(optional)</span>
                  </Label>
                  <Input
                    id="biz-brn"
                    placeholder="e.g., PV00234891 or https://instagram.com/yourshop"
                    value={regBrnOrUrl}
                    onChange={(e) => setRegBrnOrUrl(e.target.value)}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="biz-phone">Business Contact Number *</Label>
                  <Input
                    id="biz-phone"
                    required
                    placeholder="e.g., 077 200 1111"
                    value={regContactPhone}
                    onChange={(e) => setRegContactPhone(e.target.value)}
                  />
                </div>

                <Button type="submit" size="lg" className="w-full" disabled={registering}>
                  {registering ? "Registering..." : "Register Shop"}
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  const teamMembers = business.team ?? [];
  const staffCount = teamMembers.filter((m) => m.role === "BUSINESS_STAFF").length;

  return (
    <div className="space-y-6">
      {/* Shop Overview Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 rounded-xl border border-slate-200 bg-white p-6">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
              {business.name}
            </h1>
            <Badge
              variant={
                business.status === "VERIFIED"
                  ? "success"
                  : business.status === "PENDING"
                    ? "warning"
                    : "danger"
              }
            >
              {BUSINESS_STATUS_LABELS[business.status]}
            </Badge>
            {isManager && (
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setSuccess(null);
                  setShowAddBusinessModal(true);
                }}
                title="Add a new business"
                aria-label="Add a new business"
                className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 bg-slate-50 text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-100 hover:text-slate-900"
              >
                <Plus className="h-4 w-4" />
              </button>
            )}
          </div>
          <p className="mt-1 text-sm text-slate-500">
            {business.brnOrUrl} • {business.contactPhone}
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-2 text-center">
            <p className="text-xs text-slate-500">Team Members</p>
            <p className="text-lg font-semibold text-slate-900">{teamMembers.length}</p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-2 text-center">
            <p className="text-xs text-slate-500">Reported Orders</p>
            <p className="text-lg font-semibold text-slate-900">{reports.length}</p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-2 text-center">
            <p className="text-xs text-slate-500">Daily Limit</p>
            <p className="text-lg font-semibold text-slate-900">
              {business.dailyLookupLimit}/day
            </p>
          </div>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        <Button
          variant={activeTab === "staff" ? "default" : "outline"}
          onClick={() => {
            setActiveTab("staff");
            setError(null);
            setSuccess(null);
          }}
        >
          <Users className="h-4 w-4" />
          Staff Members ({teamMembers.length})
        </Button>
        <Button
          variant={activeTab === "reports" ? "default" : "outline"}
          onClick={() => {
            setActiveTab("reports");
            setError(null);
            setSuccess(null);
          }}
        >
          <FileWarning className="h-4 w-4" />
          Reported Customers ({reports.length})
        </Button>
        <Button
          variant={activeTab === "settings" ? "default" : "outline"}
          onClick={() => {
            setActiveTab("settings");
            setError(null);
            setSuccess(null);
          }}
        >
          <Settings className="h-4 w-4" />
          {isManager ? "Business Settings" : "Company Details"}
        </Button>
      </div>

      {error && (
        <div className="rounded-md border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {error}
        </div>
      )}
      {success && (
        <div className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {success}
        </div>
      )}

      {/* TAB 1: STAFF MEMBERS */}
      {activeTab === "staff" && (
        <div className="grid gap-6 lg:grid-cols-5">
          <Card className={isManager ? "lg:col-span-3" : "lg:col-span-5"}>
            <CardHeader>
              <CardTitle>Onboarded Team ({teamMembers.length})</CardTitle>
              <CardDescription>
                {staffCount} staff {staffCount === 1 ? "member" : "members"} currently have
                access to check customers and submit reports for {business.name}.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="divide-y divide-slate-200 rounded-md border border-slate-200">
                {teamMembers.map((member) => (
                  <div
                    key={member.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm"
                  >
                    <div>
                      <p className="font-medium text-slate-900">
                        {member.name || member.email}
                      </p>
                      <p className="text-xs text-slate-500">{member.email}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge
                        variant={member.role === "BUSINESS_OWNER" ? "info" : "default"}
                      >
                        {ROLE_LABELS[member.role]}
                      </Badge>
                      {isManager && member.role === "BUSINESS_STAFF" && (
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={removingId === member.id}
                          onClick={() =>
                            handleRemoveStaff(member.id, member.name || member.email)
                          }
                          className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Remove
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {isManager && (
            <div className="space-y-4 lg:col-span-2">
              {business.joinCode && (
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-base">
                      <KeyRound className="h-4 w-4" />
                      Company Join Code
                    </CardTitle>
                    <CardDescription>
                      Share this code with your staff so they can join {business.name} right
                      after signing up.
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="flex items-center justify-between gap-2 rounded-md border border-slate-200 bg-slate-50 px-3.5 py-2.5">
                      <span className="font-mono text-base font-semibold tracking-wider text-slate-900">
                        {business.joinCode}
                      </span>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => handleCopyJoinCode(business.joinCode!)}
                      >
                        {copiedCode ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-emerald-600" />
                            Copied
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" />
                            Copy
                          </>
                        )}
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              )}

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <UserPlus className="h-5 w-5" />
                    Onboard New Staff
                  </CardTitle>
                  <CardDescription>
                    Or directly add a staff member by email so they are linked automatically
                    when they sign in.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <form onSubmit={handleOnboardStaff} className="space-y-4">
                    <div className="space-y-1.5">
                      <Label htmlFor="staff-name">Staff Full Name *</Label>
                      <Input
                        id="staff-name"
                        required
                        placeholder="e.g., Nuwan Perera"
                        value={staffName}
                        onChange={(e) => setStaffName(e.target.value)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="staff-email">Staff Email Address *</Label>
                      <Input
                        id="staff-email"
                        type="email"
                        required
                        placeholder="e.g., nuwan@yourshop.lk"
                        value={staffEmail}
                        onChange={(e) => setStaffEmail(e.target.value)}
                      />
                    </div>
                    <Button type="submit" className="w-full" disabled={addingStaff}>
                      <UserPlus className="h-4 w-4" />
                      {addingStaff ? "Onboarding..." : "Onboard Staff Member"}
                    </Button>
                  </form>
                </CardContent>
              </Card>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: REPORTED CUSTOMERS */}
      {activeTab === "reports" && (
        <Card>
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-4">
            <div>
              <CardTitle>Reported Customers</CardTitle>
              <CardDescription>
                All Cash-on-Delivery order rejections reported by {business.name}.
              </CardDescription>
            </div>
            {business.status === "VERIFIED" && (
              <Link
                href="/reports"
                className="inline-flex h-9 items-center gap-1.5 rounded-md bg-slate-900 px-3.5 text-xs font-medium text-white hover:bg-slate-800"
              >
                <Plus className="h-4 w-4" />
                Report New Rejection
              </Link>
            )}
          </CardHeader>
          <CardContent>
            {business.status !== "VERIFIED" ? (
              <div className="flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                <Clock className="mt-0.5 h-4 w-4 shrink-0" />
                <p>
                  Your shop is currently{" "}
                  <strong>{BUSINESS_STATUS_LABELS[business.status]}</strong>. Once approved
                  by an admin, you will be able to report refused orders and track them here.
                </p>
              </div>
            ) : reports.length === 0 ? (
              <div className="py-8 text-center">
                <p className="text-sm text-slate-500">
                  No customers have been reported by your shop yet.
                </p>
                <Link
                  href="/reports"
                  className="mt-3 inline-flex h-9 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-4 text-xs font-medium text-slate-900 hover:bg-slate-50"
                >
                  Submit Your First Report
                </Link>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="py-2 pr-4">Customer</th>
                      <th className="py-2 pr-4">Delivery Address</th>
                      <th className="py-2 pr-4">Issue</th>
                      <th className="py-2 pr-4">Status</th>
                      <th className="py-2">Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {reports.map((report) => (
                      <tr key={report.id}>
                        <td className="py-3 pr-4 font-medium text-slate-900">
                          {report.customerName || "—"}
                        </td>
                        <td className="py-3 pr-4 text-slate-700">
                          {[
                            report.addressLine1,
                            report.addressApartment,
                            report.addressStreet,
                            report.deliveryCity,
                            report.postalCode,
                          ]
                            .filter(Boolean)
                            .join(", ")}
                        </td>
                        <td className="py-3 pr-4 text-slate-700">
                          <p>{REJECTION_REASON_LABELS[report.reason]}</p>
                          {report.adminNote && (
                            <p className="text-xs text-slate-400">
                              Note: {report.adminNote}
                            </p>
                          )}
                        </td>
                        <td className="py-3 pr-4">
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
                        </td>
                        <td className="py-3 text-xs text-slate-500">
                          {new Date(report.createdAt).toLocaleDateString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* TAB 3: BUSINESS SETTINGS */}
      {activeTab === "settings" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Shop Profile Settings</CardTitle>
              <CardDescription>
                {isManager
                  ? "Update your shop name, registration/store link, or contact phone number."
                  : "Only a Business Manager can change shop settings."}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSaveSettings} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="set-name">Shop / Business Name</Label>
                  <Input
                    id="set-name"
                    required
                    disabled={!isManager}
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="set-brn">
                    BRN or Storefront / Social Link{" "}
                    <span className="font-normal text-slate-400">(optional)</span>
                  </Label>
                  <Input
                    id="set-brn"
                    disabled={!isManager}
                    value={editBrnOrUrl}
                    onChange={(e) => setEditBrnOrUrl(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="set-phone">Business Contact Number</Label>
                  <Input
                    id="set-phone"
                    required
                    disabled={!isManager}
                    value={editContactPhone}
                    onChange={(e) => setEditContactPhone(e.target.value)}
                  />
                </div>

                {isManager && (
                  <Button type="submit" disabled={savingSettings}>
                    {savingSettings ? "Saving..." : "Save Changes"}
                  </Button>
                )}
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Account Status &amp; Limits</CardTitle>
              <CardDescription>
                Managed by COD Shield administrators to keep the network trusted.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 text-sm">
              <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-4 py-3">
                <span className="text-slate-600">Verification Status</span>
                <Badge
                  variant={
                    business.status === "VERIFIED"
                      ? "success"
                      : business.status === "PENDING"
                        ? "warning"
                        : "danger"
                  }
                >
                  {BUSINESS_STATUS_LABELS[business.status]}
                </Badge>
              </div>
              <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-4 py-3">
                <span className="text-slate-600">Daily Customer Check Limit</span>
                <span className="font-semibold text-slate-900">
                  {business.dailyLookupLimit} checks / day
                </span>
              </div>
              <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-4 py-3">
                <span className="text-slate-600">Registered On</span>
                <span className="font-medium text-slate-900">
                  {new Date(business.createdAt).toLocaleDateString()}
                </span>
              </div>

              {business.status === "VERIFIED" ? (
                <div className="flex items-start gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50 p-3.5 text-emerald-900">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                  <p className="text-xs leading-relaxed">
                    Your shop is verified and has full access to customer risk checks and
                    rejection reporting.
                  </p>
                </div>
              ) : (
                <div className="flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 p-3.5 text-amber-900">
                  <Clock className="mt-0.5 h-4 w-4 shrink-0" />
                  <p className="text-xs leading-relaxed">
                    Your shop is waiting for admin verification. You will get full access once
                    approved.
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* Popup Modal: Register a New Business (Business Managers) */}
      {showAddBusinessModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          onClick={() => setShowAddBusinessModal(false)}
        >
          <div
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <div className="flex items-center gap-2">
                <Building2 className="h-5 w-5 text-slate-900" />
                <h2 className="text-base font-semibold text-slate-900">
                  Add a New Business
                </h2>
              </div>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setShowAddBusinessModal(false)}
                className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleRegister} className="space-y-4 p-6">
              <p className="text-xs text-slate-500">
                Add details for your additional store. It will be activated immediately.
              </p>

              <div className="space-y-1.5">
                <Label htmlFor="modal-biz-name">Shop / Business Name *</Label>
                <Input
                  id="modal-biz-name"
                  required
                  placeholder="e.g., Kandy Threads Outlet"
                  value={regName}
                  onChange={(e) => setRegName(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="modal-biz-brn">
                  BRN or Instagram / Website Link{" "}
                  <span className="font-normal text-slate-400">(optional)</span>
                </Label>
                <Input
                  id="modal-biz-brn"
                  placeholder="e.g., PV00987654 or https://instagram.com/newshop"
                  value={regBrnOrUrl}
                  onChange={(e) => setRegBrnOrUrl(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="modal-biz-phone">Business Contact Number *</Label>
                <Input
                  id="modal-biz-phone"
                  required
                  placeholder="e.g., 077 200 1111"
                  value={regContactPhone}
                  onChange={(e) => setRegContactPhone(e.target.value)}
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowAddBusinessModal(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={registering}>
                  {registering ? "Submitting..." : "Submit Business"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
