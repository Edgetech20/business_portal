import { Badge } from "@/components/ui/data-table";
import type { Trip } from "./ledger";

const TONES = { Completed: "ok", "In transit": "info", Pending: "wait" } as const;

export const TripBadge = ({ status }: { status: Trip["status"] }) => <Badge tone={TONES[status]}>{status}</Badge>;
