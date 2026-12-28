import type { Instrumentation } from "next";

export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs" && process.env.NEXT_PHASE !== "phase-production-build") await (await import("./backend/src/start")).start();
}

/** Puts errors while showing a page in the system log. The API logs its own. */
export const onRequestError: Instrumentation.onRequestError = async (error, request) => {
  // Inside the if, so the build for the other runtime leaves the database out
  if (process.env.NEXT_RUNTIME === "nodejs") await (await import("./backend/src/start")).logPageError(error, request.path.split("?")[0]);
};
