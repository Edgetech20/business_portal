"use client";

import { SendButton } from "../../whatsapp/send-button";
import type { Trip } from "../ledger/ledger";
import { API, useTransport } from "../store";
import { letters } from "./message";

/** Sends one of the messages for a booking by hand. */
export function SendMessage({ trip, notify }: { trip: Trip; notify: (message: string) => void }) {
  const lists = useTransport();
  return <SendButton api={API} label="WhatsApp" choices={() => lists.templates.flatMap((template) => letters(template, trip, lists))} send={(values) => lists.send("POST", `/trips/${trip.id}/messages`, values)} notify={notify} />;
}
