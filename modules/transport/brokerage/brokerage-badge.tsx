import { Badge } from "@/components/ui/data-table";
import type { State } from "./brokerage";

const TONES = { Received: "ok", "Partly received": "info", Pending: "wait", Disputed: "danger" } as const;

export const BrokerageBadge = ({ status }: { status: State }) => <Badge tone={TONES[status]}>{status}</Badge>;
