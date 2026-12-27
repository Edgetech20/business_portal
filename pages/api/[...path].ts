import type { Server } from "node:http";
import type { NextApiRequest, NextApiResponse } from "next";
import { createApp } from "@/backend/src/app";
import { database } from "@/backend/src/running";

// The backend reads the body itself, and answers by itself
export const config = { api: { bodyParser: false, externalResolver: true } };

let app: Server | undefined;
/** Hands every /api request to the backend, in the same program as the screens. */
export default function handler(request: NextApiRequest, response: NextApiResponse) {
  // The website's own copy has no database, and only asks for /api/route, which needs none
  app ??= createApp(database()!);
  app.emit("request", request, response);
}
