"use client";

import { useEffect, useState } from "react";

/** Short message at the bottom of the screen that clears itself. Returns the element to render and a way to show a message. */
export function useToast() {
  const [message, setMessage] = useState("");
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setMessage(""), 4000);
    return () => clearTimeout(timer);
  }, [message]);
  const toast = (
    <div role="status" className="pointer-events-none fixed inset-x-4 bottom-6 z-40 flex justify-center">
      {message && <p className="max-w-full truncate rounded-control bg-ink px-4 py-2.5 text-sm font-medium text-canvas shadow-lg">{message}</p>}
    </div>
  );
  return [toast, setMessage] as const;
}
