"use client";

import { useCallback, useEffect, useState } from "react";
import { Button, secondaryClass } from "@/components/ui/button";
import { Badge } from "@/components/ui/data-table";
import { Icon } from "@/components/ui/icon";
import { Panel } from "@/components/ui/panel";
import { useAccount } from "../account/store";
import { isOwner } from "../account/user";
import type { WhatsappStatus } from "./status";

const BADGES = { off: ["neutral", "Not connected"], starting: ["wait", "Connecting"], scan: ["wait", "Waiting for scan"], ready: ["ok", "Connected"], idle: ["ok", "Connected"] } as const;

/** Links one business's WhatsApp number by scanning a code, as WhatsApp Web does. `api` is that business's address, such as /api/transport. */
export function WhatsappConnection({ api }: { api: string }) {
  const [status, setStatus] = useState<WhatsappStatus>();
  const [failed, setFailed] = useState("");
  const ask = useCallback(async (method: "GET" | "POST", path = "") => {
    try {
      const response = await fetch(`${api}/whatsapp${path}`, { method, cache: "no-store", ...(method === "POST" && { headers: { "content-type": "application/json" }, body: "{}" }) });
      const reply = await response.json();
      if (!response.ok) throw new Error(reply.message);
      setStatus(reply);
      setFailed("");
    } catch (error) {
      setFailed((error as Error).message || "Could not reach the server.");
    }
  }, [api]);
  // Starts at once and then keeps up with the phone while this page is open
  useEffect(() => {
    void ask("GET");
    const timer = setInterval(() => void ask("GET"), 3000);
    return () => clearInterval(timer);
  }, [ask]);

  const [tone, label] = BADGES[status?.state ?? "off"];
  const owner = isOwner(useAccount().records?.me);
  const problem = failed || status?.problem;
  const connected = status?.state === "ready" || status?.state === "idle";
  return (
    <Panel title="WhatsApp" action={status && <Badge tone={tone}>{label}</Badge>}>
      <div className="border-t border-line p-5 text-body">
        {problem && <p role="alert" className="mb-4 rounded-control bg-danger-soft px-4 py-3 text-cell text-danger">{problem}</p>}
        {connected && <p className="text-ink">Messages go from <strong className="font-semibold">+{status.phone}</strong>.</p>}
        {status?.state === "starting" && <p role="status" className="text-ink-meta">Connecting to WhatsApp.</p>}
        {status?.state === "scan" && status.qr && (
          <div className="flex flex-wrap items-center gap-6">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={status.qr} alt="Code to scan with WhatsApp" className="size-56 rounded-media border border-line" />
            <ol className="min-w-52 flex-1 list-decimal space-y-2 pl-5 text-ink">
              <li>Open WhatsApp on the phone that should send the messages.</li>
              <li>Open Linked devices, then Link a device.</li>
              <li>Scan this code.</li>
            </ol>
          </div>
        )}
        {status?.state === "off" && <p className="text-ink-meta">Connect a spare number, not your main one. WhatsApp can block numbers used this way.</p>}
        {status && owner && (
          <div className="mt-4">
            {status.state === "off" ? <Button onClick={() => ask("POST", "/connect")}><Icon name="message" className="size-4" />Connect WhatsApp</Button> : <button type="button" onClick={() => ask("POST", "/disconnect")} className={secondaryClass}>{connected ? "Disconnect" : "Stop"}</button>}
          </div>
        )}
      </div>
    </Panel>
  );
}
