/** The office WhatsApp, linked the way WhatsApp Web is. "idle" is linked, and opens by itself for the next message. `qr` is a picture to scan, only while state is "scan". */
export type WhatsappStatus = { state: "off" | "idle" | "starting" | "scan" | "ready"; qr: string; phone: string; /** Why it stopped. */ problem: string };
export const MAX_MESSAGE = 2000;
