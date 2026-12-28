"use client";

import { useCallback, useEffect, useState } from "react";
import { Button, secondaryClass } from "@/components/ui/button";
import { Badge } from "@/components/ui/data-table";
import { Facts, FormDialog, SelectField } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Icon } from "@/components/ui/icon";
import { Panel } from "@/components/ui/panel";
import { Tabs } from "@/components/ui/tabs";
import { RichField, RichText } from "@/components/ui/rich-text";
import { useToast } from "@/components/ui/toast";
import { useAccount } from "../../account/store";
import { isOwner } from "../../account/user";
import { formatPhone } from "../../transport/contact";
import { API, useTrading } from "../store";
import type { WhatsappStatus } from "../whatsapp/status";
import { STANDARD_TERMS } from "./business";

const VIEWS = { profile: "Profile", gst: "GST and invoices", bank: "Bank and UPI", whatsapp: "WhatsApp" };
const SHOW_ON = { no: "GST invoices only", yes: "All invoices" };

export function SettingsPage({ view }: { view: string }) {
  const current = view in VIEWS ? (view as keyof typeof VIEWS) : "profile";
  return (
    <>
      <Tabs label="Settings" current={current} tabs={VIEWS} href={(key) => `/trading/settings?view=${key}`} />
      {current === "whatsapp" ? <Whatsapp /> : <Details view={current} />}
    </>
  );
}

/** One tab of the business details. Saving it leaves the other tabs' details as they were. */
function Details({ view }: { view: "profile" | "gst" | "bank" }) {
  const { business, send } = useTrading();
  const [editing, setEditing] = useState(false);
  const [toast, notify] = useToast();
  const name = business.name || "Joy Guru Trader";
  const facts: Record<typeof view, [string, string][]> = {
    profile: [["Name", name], ["Phone", business.phone && formatPhone(business.phone)], ["Address", business.address]],
    gst: [["GST on bills", business.gstOn ? "Enabled" : "Disabled"], ["GSTIN", business.gstin], ["Show GSTIN on", SHOW_ON[business.showGstin ? "yes" : "no"]]],
    bank: [["Bank and branch", business.bank], ["Account number", business.account], ["IFSC", business.ifsc], ["UPI ID", business.upi]],
  };
  return (
    <>
      <Panel title={VIEWS[view]} action={<Button onClick={() => setEditing(true)}><Icon name="edit" className="size-4" />Edit</Button>}>
        <div className="border-t border-line p-5">
          <Facts className="grid-cols-1 sm:grid-cols-2" facts={facts[view]} />
          {view === "gst" && (
            <div className="mt-5 border-t border-line pt-5">
              <h3 className="mb-2 text-body font-semibold text-ink">Terms and conditions</h3>
              {business.terms ? <RichText html={business.terms} className="text-body text-ink-body" /> : "–"}
            </div>
          )}
        </div>
      </Panel>
      {editing && (
        <FormDialog
          title={`Edit ${view === "profile" ? "profile" : VIEWS[view]}`}
          submitLabel="Save changes"
          onSubmit={async (values) => {
            const { id, errors } = await send("PUT", "/business", { ...business, name, gstOn: business.gstOn ? "yes" : "no", showGstin: business.showGstin ? "yes" : "no", ...values });
            if (id) notify(`${VIEWS[view]} saved`);
            return errors;
          }}
          onClose={() => setEditing(false)}
        >
          {(field) => (
            <>
              {view === "profile" && (
                <>
                  <Field {...field("name")} label="Name" defaultValue={name} maxLength={100} />
                  <Field {...field("phone")} label="Phone" type="tel" defaultValue={business.phone} maxLength={16} />
                  <div className="sm:col-span-2"><Field {...field("address")} label="Address" defaultValue={business.address} maxLength={200} /></div>
                </>
              )}
              {view === "gst" && (
                <>
                  <SelectField {...field("gstOn")} label="GST on bills" defaultValue={business.gstOn ? "yes" : "no"} options={[["yes", "Enabled"], ["no", "Disabled"]]} />
                  <SelectField {...field("showGstin")} label="Show GSTIN on" defaultValue={business.showGstin ? "yes" : "no"} options={Object.entries(SHOW_ON)} />
                  <Field {...field("gstin")} label="GSTIN" defaultValue={business.gstin} maxLength={18} className="uppercase" hint="Needed for GST invoices." />
                  <div className="sm:col-span-2"><RichField {...field("terms")} label="Terms and conditions" defaultValue={business.terms} standard={{ label: "Use standard terms", html: STANDARD_TERMS }} /></div>
                </>
              )}
              {view === "bank" && (
                <>
                  <Field {...field("bank")} label="Bank and branch" defaultValue={business.bank} maxLength={100} />
                  <Field {...field("account")} label="Account number" inputMode="numeric" defaultValue={business.account} maxLength={20} />
                  <Field {...field("ifsc")} label="IFSC" defaultValue={business.ifsc} maxLength={11} className="uppercase" />
                  <Field {...field("upi")} label="UPI ID" defaultValue={business.upi} maxLength={100} />
                </>
              )}
            </>
          )}
        </FormDialog>
      )}
      {toast}
    </>
  );
}

const BADGES = { off: ["neutral", "Not connected"], starting: ["wait", "Connecting"], scan: ["wait", "Waiting for scan"], ready: ["ok", "Connected"], idle: ["ok", "Connected"] } as const;

/** Links the office WhatsApp by scanning a code, as WhatsApp Web does. */
function Whatsapp() {
  const [status, setStatus] = useState<WhatsappStatus>();
  const [failed, setFailed] = useState("");
  const ask = useCallback(async (method: "GET" | "POST", path = "") => {
    try {
      const response = await fetch(`${API}/whatsapp${path}`, { method, cache: "no-store", ...(method === "POST" && { headers: { "content-type": "application/json" }, body: "{}" }) });
      const reply = await response.json();
      if (!response.ok) throw new Error(reply.message);
      setStatus(reply);
      setFailed("");
    } catch (error) {
      setFailed((error as Error).message || "Could not reach the server.");
    }
  }, []);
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
