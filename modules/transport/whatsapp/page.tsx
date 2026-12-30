"use client";

import { WhatsappPage } from "../../whatsapp/whatsapp-page";
import { API, useTransport } from "../store";
import { letters, RULES } from "./message";

export function TransportWhatsapp({ view }: { view: string }) {
  const lists = useTransport();
  // The newest booking with a lorry, so every detail has something in it
  const trip = lists.trips.findLast(({ transporterId }) => transporterId) ?? lists.trips.at(-1);
  return <WhatsappPage view={view} href="/transport/whatsapp" api={API} rules={RULES} templates={lists.templates} send={lists.send} example={(template) => trip && letters(template, trip, lists)[0]} link={({ tripId }) => `/transport/transport-bookings/${tripId}`} />;
}
