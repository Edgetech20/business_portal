"use client";

import { today } from "../../transport/ledger/ledger";
import type { Template } from "../../whatsapp/template";
import { WhatsappPage } from "../../whatsapp/whatsapp-page";
import { API, useTrading } from "../store";
import { letters, RULES } from "./message";

export function TradingWhatsapp({ view }: { view: string }) {
  const lists = useTrading();
  const { contacts, bills, payments } = lists;
  /** The newest record this message could be about. */
  function example(template: Template) {
    const of = (about: { contactId: number }) => contacts.filter(({ id }) => id === about.contactId);
    const subjects = [
      ...bills.filter(({ cancelled }) => !cancelled).toReversed().flatMap((bill) => of(bill).map((contact) => ({ contact, bill }))),
      ...payments.filter(({ reverses }) => !reverses).toReversed().flatMap((payment) => of(payment).map((contact) => ({ contact, payment }))),
      ...contacts.map((contact) => ({ contact })),
    ];
    for (const subject of subjects) {
      const [letter] = letters(template, subject, lists, today());
      if (letter) return letter;
    }
  }
  const link = ({ billId, contactId }: { billId?: number | null; contactId?: number | null }) =>
    billId ? `/trading/${bills.find(({ id }) => id === billId)?.kind === "purchase" ? "purchases" : "sales"}/${billId}` : `/trading/${contacts.find(({ id }) => id === contactId)?.kind === "supplier" ? "suppliers" : "customers"}/${contactId}`;
  return <WhatsappPage view={view} href="/trading/whatsapp" api={API} rules={RULES} templates={lists.templates} send={lists.send} example={example} link={link} />;
}
