"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { approveBookingAction, rejectOrCancelBookingAction } from "@/actions/booking.actions";
import { banUserAction, unbanUserAction } from "@/actions/user.actions";
import { Check, X, Ban, ShieldAlert, ShieldCheck } from "lucide-react";

export function AdminBookingActions({
  booking,
}: {
  booking: {
    id: string;
    status: string;
    bookingCode: string;
    user?: {
      id: string;
      fullName?: string;
      role?: string;
      isBlocked?: boolean;
      blockedUntil?: string | Date | null;
      approvedCancelCount?: number;
    };
  };
}) {
  const router = useRouter();
  const [modalAction, setModalAction] = useState<"REJECTED" | "CANCELLED" | null>(null);
  const [reason, setReason] = useState("");
  const [loading, setLoading] = useState(false);

  const [banModalOpen, setBanModalOpen] = useState(false);
  const [banType, setBanType] = useState<"TEMPORARY" | "PERMANENT">("TEMPORARY");
  const [durationHours, setDurationHours] = useState<number>(72);
  const [banReason, setBanReason] = useState("");

  const targetUser = booking.user;
  const canBanTarget = targetUser && targetUser.id && targetUser.role !== "ADMIN";

  function openActionModal(nextAction: "REJECTED" | "CANCELLED") {
    setReason("");
    setModalAction(nextAction);
  }

  async function handleApprove() {
    setLoading(true);
    try {
      const res: any = await approveBookingAction(booking.id);
      if (res?.error) {
        toast.error(res.error);
      } else {
        toast.success(`Booking ${booking.bookingCode} approved.`);
        router.refresh();
      }
    } catch (err: any) {
      toast.error(err?.message || "Failed to approve booking.");
    } finally {
      setLoading(false);
    }
  }

  async function handleSubmitReason() {
    if (!modalAction) return;
    const trimmed = reason.trim();
    if (trimmed.length < 5) {
      toast.error("Please enter at least 5 characters for the reason.");
      return;
    }

    setLoading(true);
    try {
      const res: any = await rejectOrCancelBookingAction({
        bookingId: booking.id,
        action: modalAction,
        reason: trimmed,
      });
      if (res?.error) {
        toast.error(res.error);
      } else {
        toast.success(
          `Booking ${booking.bookingCode} ${modalAction === "REJECTED" ? "rejected" : "cancelled"}.`
        );
        setModalAction(null);
        setReason("");
        router.refresh();
      }
    } catch (err: any) {
      toast.error(err?.message || "Failed to update booking status.");
    } finally {
      setLoading(false);
    }
  }

  async function handleBanSubmit() {
    if (!targetUser?.id) return;
    if (banReason.trim().length < 3) {
      toast.error("Please provide a reason for banning this user.");
      return;
    }
    setLoading(true);
    try {
      const res: any = await banUserAction({
        userId: targetUser.id,
        banType,
        durationHours,
        reason: banReason.trim(),
      });
      if (res?.error) {
        toast.error(res.error);
      } else {
        toast.success(
          banType === "PERMANENT"
            ? `${targetUser.fullName || "User"} permanently banned.`
            : `${targetUser.fullName || "User"} banned for ${durationHours}h.`
        );
        setBanModalOpen(false);
        setBanReason("");
        router.refresh();
      }
    } catch (err: any) {
      toast.error(err?.message || "Failed to ban user.");
    } finally {
      setLoading(false);
    }
  }

  async function handleUnban() {
    if (!targetUser?.id) return;
    setLoading(true);
    try {
      const res: any = await unbanUserAction(targetUser.id);
      if (res?.error) {
        toast.error(res.error);
      } else {
        toast.success(`${targetUser.fullName || "User"} unbanned.`);
        router.refresh();
      }
    } catch (err: any) {
      toast.error(err?.message || "Failed to unban user.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center justify-end gap-1.5">
      {booking.status === "PENDING" && (
        <>
          <Button
            size="sm"
            onClick={handleApprove}
            disabled={loading}
            className="bg-emerald-600 hover:bg-emerald-700"
          >
            <Check className="w-4 h-4 mr-1" /> Approve
          </Button>
          <Button
            size="sm"
            variant="destructive"
            onClick={() => openActionModal("REJECTED")}
            disabled={loading}
          >
            <X className="w-4 h-4 mr-1" /> Reject
          </Button>
        </>
      )}

      {(booking.status === "PENDING" || booking.status === "APPROVED") && (
        <Button
          size="sm"
          variant="outline"
          onClick={() => openActionModal("CANCELLED")}
          disabled={loading}
        >
          <Ban className="w-4 h-4 mr-1" /> Cancel
        </Button>
      )}

      {canBanTarget && (
        targetUser.isBlocked ? (
          <Button
            size="sm"
            variant="outline"
            disabled={loading}
            onClick={handleUnban}
            className="border-emerald-300 text-emerald-700 hover:bg-emerald-50"
          >
            <ShieldCheck className="w-4 h-4 mr-1" /> Unban
          </Button>
        ) : (
          <Button
            size="sm"
            variant="outline"
            disabled={loading}
            onClick={() => {
              setBanType("TEMPORARY");
              setDurationHours(72);
              setBanReason(
                `Repeated post-approval cancellations (${targetUser.approvedCancelCount ?? 0})`
              );
              setBanModalOpen(true);
            }}
            className="border-rose-300 text-rose-700 hover:bg-rose-50"
          >
            <ShieldAlert className="w-4 h-4 mr-1" /> Ban User
          </Button>
        )
      )}

      <Dialog
        open={!!modalAction}
        onOpenChange={(isOpen) => {
          if (!isOpen && !loading) setModalAction(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {modalAction === "REJECTED"
                ? "Reject Booking Request"
                : "Administratively Cancel Booking"}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-2 py-2">
            <label className="text-sm font-medium text-slate-700">
              Mandatory Reason (Visible to Student/Faculty)
            </label>
            <Textarea
              placeholder="e.g., Room reserved for emergency departmental board meeting or AV maintenance..."
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={4}
            />
            <p className="text-xs text-slate-500">
              Minimum 5 characters required ({reason.trim().length}/5)
            </p>
          </div>
          <DialogFooter>
            <Button type="button" variant="ghost" disabled={loading} onClick={() => setModalAction(null)}>
              Close
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={loading || reason.trim().length < 5}
              onClick={handleSubmitReason}
            >
              {loading
                ? "Saving..."
                : `Confirm ${modalAction === "REJECTED" ? "Rejection" : "Cancellation"}`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={banModalOpen}
        onOpenChange={(isOpen) => {
          if (!isOpen && !loading) setBanModalOpen(false);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Ban User: {targetUser?.fullName || "Requester"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2 text-xs">
            <p className="text-slate-600">
              Post-approval cancellations by this user:{" "}
              <strong className="text-rose-700">{targetUser?.approvedCancelCount ?? 0}</strong>
            </p>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Ban Duration Type</label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setBanType("TEMPORARY")}
                  className={`p-2 rounded-xl border font-semibold ${
                    banType === "TEMPORARY"
                      ? "bg-amber-50 border-amber-400 text-amber-900"
                      : "bg-slate-50 border-slate-200 text-slate-600"
                  }`}
                >
                  Temporary Ban
                </button>
                <button
                  type="button"
                  onClick={() => setBanType("PERMANENT")}
                  className={`p-2 rounded-xl border font-semibold ${
                    banType === "PERMANENT"
                      ? "bg-rose-50 border-rose-400 text-rose-900"
                      : "bg-slate-50 border-slate-200 text-slate-600"
                  }`}
                >
                  Permanent Ban
                </button>
              </div>
            </div>

            {banType === "TEMPORARY" && (
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Temporary Ban Period</label>
                <select
                  value={durationHours}
                  onChange={(e) => setDurationHours(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                >
                  <option value={24}>24 Hours (1 Day)</option>
                  <option value={72}>72 Hours (3 Days)</option>
                  <option value={168}>168 Hours (7 Days)</option>
                  <option value={720}>720 Hours (30 Days)</option>
                </select>
              </div>
            )}

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Ban Reason</label>
              <Textarea
                rows={3}
                value={banReason}
                onChange={(e) => setBanReason(e.target.value)}
                placeholder="Reason for banning this user..."
              />
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="ghost" disabled={loading} onClick={() => setBanModalOpen(false)}>
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={loading || banReason.trim().length < 3}
              onClick={handleBanSubmit}
            >
              {loading ? "Applying..." : banType === "PERMANENT" ? "Confirm Permanent Ban" : "Apply Temp Ban"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}