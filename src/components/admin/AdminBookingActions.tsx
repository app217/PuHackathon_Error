"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { approveBookingAction, adminRejectOrCancelAction } from "@/actions/booking.actions";
import { Check, X, Ban } from "lucide-react";

export function AdminBookingActions({ booking }: { booking: { id: string; status: string; bookingCode: string } }) {
  const [modalAction, setModalAction] = useState<"REJECTED" | "CANCELLED" | null>(null);
  const [reason, setReason] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleApprove() {
    setLoading(true);
    const res = await approveBookingAction(booking.id);
    setLoading(false);
    if (res.error) toast.error(res.error);
    else toast.success(`Booking ${booking.bookingCode} approved.`);
  }

  async function handleSubmitReason() {
    if (!modalAction) return;
    setLoading(true);
    const res = await adminRejectOrCancelAction({
      bookingId: booking.id,
      action: modalAction,
      reason,
    });
    setLoading(false);
    if (res.error) {
      toast.error(res.error);
    } else {
      toast.success(`Booking ${booking.bookingCode} ${modalAction.toLowerCase()}.`);
      setModalAction(null);
      setReason("");
    }
  }

  return (
    <div className="flex items-center gap-1.5">
      {booking.status === "PENDING" && (
        <>
          <Button size="sm" onClick={handleApprove} disabled={loading} className="bg-emerald-600 hover:bg-emerald-700">
            <Check className="w-4 h-4 mr-1" /> Approve
          </Button>
          <Button size="sm" variant="destructive" onClick={() => setModalAction("REJECTED")} disabled={loading}>
            <X className="w-4 h-4 mr-1" /> Reject
          </Button>
        </>
      )}

      {(booking.status === "PENDING" || booking.status === "APPROVED") && (
        <Button size="sm" variant="outline" onClick={() => setModalAction("CANCELLED")} disabled={loading}>
          <Ban className="w-4 h-4 mr-1" /> Cancel
        </Button>
      )}

      <Dialog open={!!modalAction} onOpenChange={() => setModalAction(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {modalAction === "REJECTED" ? "Reject Booking Request" : "Administratively Cancel Booking"}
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
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setModalAction(null)}>Close</Button>
            <Button
              variant="destructive"
              disabled={loading || reason.trim().length < 5}
              onClick={handleSubmitReason}
            >
              Confirm {modalAction === "REJECTED" ? "Rejection" : "Cancellation"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}