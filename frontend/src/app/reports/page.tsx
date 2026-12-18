"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { useAppAuth } from "@/components/AuthProvider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label, Select } from "@/components/ui/input";
import { apiRequest } from "@/lib/api";
import { readCache, removeCache, writeCache } from "@/lib/cache";
import {
  REJECTION_REASON_LABELS,
  REPORT_STATUS_LABELS,
  SELECTABLE_REJECTION_REASONS,
  type IncidentReportItem,
  type RejectionReason,
} from "@/lib/types";

type SelectableReason = Exclude<RejectionReason, "ABUSIVE_BEHAVIOR">;

function formatReportAddress(report: IncidentReportItem): string {
  const parts = [
    report.addressLine1,
    report.addressApartment,
    report.addressStreet,
    report.deliveryCity,
    report.postalCode,
  ].filter(Boolean);
  return parts.length > 0 ? parts.join(", ") : report.deliveryCity;
}

export default function ReportsPage() {
  const { isLoaded, isSignedIn, cacheScope, getAuthContext } = useAppAuth();

  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerNic, setCustomerNic] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [addressLine1, setAddressLine1] = useState("");
  const [addressApartment, setAddressApartment] = useState("");
  const [addressStreet, setAddressStreet] = useState("");
  const [deliveryCity, setDeliveryCity] = useState("");
  const [postalCode, setPostalCode] = useState("");
  const [reason, setReason] = useState<SelectableReason>("REFUSED_AT_DOORSTEP");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [reports, setReports] = useState<IncidentReportItem[]>([]);

  const loadReports = useCallback(
    async (options?: { force?: boolean }) => {
      const cached = readCache<IncidentReportItem[]>(cacheScope, "business_reports");
      if (cached) {
        setReports(cached.data);
        if (cached.isFresh && !options?.force) {
          return;
        }
      }
      try {
        const auth = await getAuthContext();
        const data = await apiRequest<{ items: IncidentReportItem[] }>("/reports", { auth });
        setReports(data.items);
        writeCache(cacheScope, "business_reports", data.items);
      } catch {
        if (!cached) {
          setReports([]);
        }
      }
    },
    [cacheScope, getAuthContext]
  );

  useEffect(() => {
    if (!isLoaded || !isSignedIn) return;
    void loadReports();
  }, [isLoaded, isSignedIn, loadReports, cacheScope]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setSuccess(null);

    try {
      const auth = await getAuthContext();

      await apiRequest("/reports", {
        method: "POST",
        auth,
        body: JSON.stringify({
          customerName,
          customerPhone,
          customerNic: customerNic.trim() || undefined,
          customerEmail: customerEmail.trim() || undefined,
          addressLine1,
          addressApartment: addressApartment.trim() || undefined,
          addressStreet,
          deliveryCity,
          postalCode,
          reason,
        }),
      });

      setSuccess("Report submitted! Customer risk score has been updated immediately.");
      setCustomerName("");
      setCustomerPhone("");
      setCustomerNic("");
      setCustomerEmail("");
      setAddressLine1("");
      setAddressApartment("");
      setAddressStreet("");
      setDeliveryCity("");
      setPostalCode("");
      removeCache(cacheScope, "business_dashboard");
      await loadReports({ force: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not submit your report.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          Report a Refused COD Order
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Enter the customer&apos;s name, phone number, and delivery address. Their risk
          score will be updated immediately to warn other shops.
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

      <Card>
        <CardHeader>
          <CardTitle>Customer &amp; Delivery Address</CardTitle>
          <CardDescription>
            Fields marked with * are required. Customer details are kept private and
            never shared publicly.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="grid gap-5 md:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="rep-name">Customer Name *</Label>
              <Input
                id="rep-name"
                required
                placeholder="e.g., Kamal Perera"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="rep-phone">Customer Phone Number *</Label>
              <Input
                id="rep-phone"
                required
                placeholder="e.g., 077 123 4567"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="rep-nic">
                NIC Number{" "}
                <span className="font-normal text-slate-400">(optional)</span>
              </Label>
              <Input
                id="rep-nic"
                placeholder="e.g., 199512345678 or 951234567V"
                value={customerNic}
                onChange={(e) => setCustomerNic(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="rep-email">
                Email{" "}
                <span className="font-normal text-slate-400">(optional)</span>
              </Label>
              <Input
                id="rep-email"
                type="email"
                placeholder="e.g., buyer@example.com"
                value={customerEmail}
                onChange={(e) => setCustomerEmail(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="rep-line1">Number or Name *</Label>
              <Input
                id="rep-line1"
                required
                placeholder="e.g., No. 42 or Rose Villa"
                value={addressLine1}
                onChange={(e) => setAddressLine1(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="rep-apt">
                Apartment / Suite{" "}
                <span className="font-normal text-slate-400">(optional)</span>
              </Label>
              <Input
                id="rep-apt"
                placeholder="e.g., Apt 4B, 2nd Floor"
                value={addressApartment}
                onChange={(e) => setAddressApartment(e.target.value)}
              />
            </div>

            <div className="space-y-1.5 md:col-span-2">
              <Label htmlFor="rep-street">Street Name *</Label>
              <Input
                id="rep-street"
                required
                placeholder="e.g., Galle Road"
                value={addressStreet}
                onChange={(e) => setAddressStreet(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="rep-city">City *</Label>
              <Input
                id="rep-city"
                required
                placeholder="e.g., Dehiwala, Kandy, Galle"
                value={deliveryCity}
                onChange={(e) => setDeliveryCity(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="rep-postal">Postal Code *</Label>
              <Input
                id="rep-postal"
                required
                placeholder="e.g., 10350"
                value={postalCode}
                onChange={(e) => setPostalCode(e.target.value)}
              />
            </div>

            <div className="space-y-1.5 md:col-span-2">
              <Label htmlFor="rep-reason">What happened? *</Label>
              <Select
                id="rep-reason"
                value={reason}
                onChange={(e) => setReason(e.target.value as SelectableReason)}
              >
                {SELECTABLE_REJECTION_REASONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </Select>
            </div>

            <div className="md:col-span-2">
              <Button type="submit" size="lg" disabled={submitting}>
                {submitting ? "Submitting..." : "Submit Report"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Your Shop&apos;s Submitted Reports</CardTitle>
          <CardDescription>
            Check whether your reports have been confirmed by our review team.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {reports.length === 0 ? (
            <p className="text-sm text-slate-500">
              You haven&apos;t submitted any reports yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="py-2 pr-4">Customer</th>
                    <th className="py-2 pr-4">Delivery Address</th>
                    <th className="py-2 pr-4">What happened</th>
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
                        {formatReportAddress(report)}
                      </td>
                      <td className="py-3 pr-4 text-slate-700">
                        {REJECTION_REASON_LABELS[report.reason]}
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
    </div>
  );
}
