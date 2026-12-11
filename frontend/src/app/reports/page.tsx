"use client";

import { ChangeEvent, FormEvent, useCallback, useEffect, useState } from "react";
import { UploadCloud } from "lucide-react";
import { useAppAuth } from "@/components/AuthProvider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label, Select } from "@/components/ui/input";
import { apiRequest } from "@/lib/api";
import {
  REJECTION_REASON_LABELS,
  REPORT_STATUS_LABELS,
  type IncidentReportItem,
  type RejectionReason,
} from "@/lib/types";

const COURIER_PARTNERS = ["PromptX", "Domex", "Koombiyo", "Pronto", "Other"];

export default function ReportsPage() {
  const { currentUser, getAuthContext } = useAppAuth();

  const [customerPhone, setCustomerPhone] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [deliveryCity, setDeliveryCity] = useState("");
  const [courierName, setCourierName] = useState("PromptX");
  const [trackingNumber, setTrackingNumber] = useState("");
  const [orderValue, setOrderValue] = useState("");
  const [reason, setReason] = useState<RejectionReason>("REFUSED_AT_DOORSTEP");
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [proofPreviewUrl, setProofPreviewUrl] = useState<string | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [reports, setReports] = useState<IncidentReportItem[]>([]);

  const loadReports = useCallback(async () => {
    try {
      const auth = await getAuthContext();
      const data = await apiRequest<{ items: IncidentReportItem[] }>("/reports", { auth });
      setReports(data.items);
    } catch {
      setReports([]);
    }
  }, [getAuthContext]);

  useEffect(() => {
    void loadReports();
  }, [loadReports, currentUser?.clerkUserId]);

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0] ?? null;
    setProofFile(file);
    if (file) {
      setProofPreviewUrl(URL.createObjectURL(file));
    } else {
      setProofPreviewUrl(null);
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!proofFile) {
      setError("Please attach a photo of the courier return slip or WhatsApp screenshot.");
      return;
    }

    setSubmitting(true);
    setError(null);
    setSuccess(null);

    try {
      const auth = await getAuthContext();

      const presign = await apiRequest<{
        uploadUrl: string;
        publicUrl: string;
      }>("/uploads/presign", {
        method: "POST",
        auth,
        body: JSON.stringify({ contentType: proofFile.type }),
      });

      const uploadResponse = await fetch(presign.uploadUrl, {
        method: "PUT",
        headers: { "Content-Type": proofFile.type },
        body: proofFile,
      });

      if (!uploadResponse.ok) {
        throw new Error("Could not upload your proof photo. Please try another image.");
      }

      await apiRequest("/reports", {
        method: "POST",
        auth,
        body: JSON.stringify({
          customerPhone,
          customerName: customerName.trim() || undefined,
          deliveryCity,
          courierName,
          trackingNumber,
          orderValue: Number(orderValue),
          reason,
          proofImageUrl: presign.publicUrl,
        }),
      });

      setSuccess("Report submitted! Our review team will check the proof photo shortly.");
      setCustomerPhone("");
      setCustomerName("");
      setDeliveryCity("");
      setTrackingNumber("");
      setOrderValue("");
      setProofFile(null);
      setProofPreviewUrl(null);
      await loadReports();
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
          Fill in the order details and upload a photo of the courier slip or message proof.
          Once our team confirms it, other shops will be warned.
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
          <CardTitle>Order &amp; Delivery Details</CardTitle>
          <CardDescription>
            Fields marked with * are required. You can only report each tracking number once.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="grid gap-5 md:grid-cols-2">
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
              <Label htmlFor="rep-name">
                Customer Name{" "}
                <span className="font-normal text-slate-400">(optional — kept private)</span>
              </Label>
              <Input
                id="rep-name"
                placeholder="For your own reference only"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="rep-city">Delivery City / Town *</Label>
              <Input
                id="rep-city"
                required
                placeholder="e.g., Dehiwala, Kandy, Galle"
                value={deliveryCity}
                onChange={(e) => setDeliveryCity(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="rep-courier">Courier Company *</Label>
              <Select
                id="rep-courier"
                value={courierName}
                onChange={(e) => setCourierName(e.target.value)}
              >
                {COURIER_PARTNERS.map((partner) => (
                  <option key={partner} value={partner}>
                    {partner}
                  </option>
                ))}
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="rep-tracking">Courier Tracking Number *</Label>
              <Input
                id="rep-tracking"
                required
                placeholder="e.g., PX-90011223"
                value={trackingNumber}
                onChange={(e) => setTrackingNumber(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="rep-value">Order Amount (LKR) *</Label>
              <Input
                id="rep-value"
                type="number"
                min="1"
                step="0.01"
                required
                placeholder="e.g., 7500"
                value={orderValue}
                onChange={(e) => setOrderValue(e.target.value)}
              />
            </div>

            <div className="space-y-1.5 md:col-span-2">
              <Label htmlFor="rep-reason">What happened? *</Label>
              <Select
                id="rep-reason"
                value={reason}
                onChange={(e) => setReason(e.target.value as RejectionReason)}
              >
                {Object.entries(REJECTION_REASON_LABELS).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </Select>
            </div>

            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="rep-proof">
                Proof Photo (Courier return slip or WhatsApp screenshot) *
              </Label>
              <div className="flex flex-col gap-3 rounded-lg border-2 border-dashed border-slate-300 bg-slate-50 p-5 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-3">
                  <UploadCloud className="h-6 w-6 shrink-0 text-slate-500" />
                  <div>
                    <input
                      id="rep-proof"
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleFileChange}
                      className="text-sm text-slate-700 file:mr-3 file:rounded-md file:border-0 file:bg-slate-900 file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-white hover:file:bg-slate-800"
                    />
                    <p className="mt-1 text-xs text-slate-500">
                      JPG, PNG, or WebP image (up to 5 MB)
                    </p>
                  </div>
                </div>
                {proofPreviewUrl && (
                  <img
                    src={proofPreviewUrl}
                    alt="Selected proof preview"
                    className="h-16 w-24 rounded border border-slate-200 object-cover"
                  />
                )}
              </div>
            </div>

            <div className="md:col-span-2">
              <Button type="submit" size="lg" disabled={submitting}>
                {submitting ? "Uploading & Submitting..." : "Submit Report"}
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
                    <th className="py-2 pr-4">Tracking No.</th>
                    <th className="py-2 pr-4">Courier &amp; City</th>
                    <th className="py-2 pr-4">Reason</th>
                    <th className="py-2 pr-4">Amount</th>
                    <th className="py-2 pr-4">Status</th>
                    <th className="py-2">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {reports.map((report) => (
                    <tr key={report.id}>
                      <td className="py-3 pr-4 font-mono text-xs font-medium text-slate-900">
                        {report.trackingNumber}
                      </td>
                      <td className="py-3 pr-4">
                        <p className="font-medium text-slate-800">{report.courierName}</p>
                        <p className="text-xs text-slate-500">{report.deliveryCity}</p>
                      </td>
                      <td className="py-3 pr-4 text-slate-700">
                        {REJECTION_REASON_LABELS[report.reason]}
                      </td>
                      <td className="py-3 pr-4 font-medium text-slate-900">
                        LKR {report.orderValue.toLocaleString()}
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
