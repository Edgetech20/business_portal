import { ConfirmDialog } from "@/components/ui/dialog";
import { tripRef, type Trip } from "../ledger/ledger";
import { useTransport } from "../store";

/** Asks before deleting. A booking with payments stays, because the ledger needs it. */
export function DeleteBooking({ trip, onDone, onClose }: { trip: Trip; onDone: (message: string) => void; onClose: () => void }) {
  const { payments, send } = useTransport();
  const ref = tripRef(trip.id);
  const paid = payments.some((one) => one.trip === trip.id);
  return (
    <ConfirmDialog
      title={paid ? "Cannot delete this booking" : "Delete this booking?"}
      message={paid ? `${ref} has payments in the ledger, so it cannot be deleted.` : `${ref} and its documents will be removed for good. This cannot be undone.`}
      confirm={
        paid
          ? undefined
          : {
              label: "Delete",
              danger: true,
              run: async () => {
                await send("DELETE", `/trips/${trip.id}`);
                onDone(`${ref} deleted`);
              },
            }
      }
      onClose={onClose}
    />
  );
}
