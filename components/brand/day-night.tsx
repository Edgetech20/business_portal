"use client";

import { useEffect, useState } from "react";
import { isNight } from "@/lib/night";

/** Puts `.night` on a scene after dark, and keeps it right while the page stays open. Colours are in globals.css. */
export function DayNight({ startsNight, className, children }: { startsNight: boolean; className: string; children: React.ReactNode }) {
  const [night, setNight] = useState(startsNight);
  useEffect(() => {
    const check = () => setNight(isNight(Date.now()));
    check();
    const timer = setInterval(check, 60_000);
    return () => clearInterval(timer);
  }, []);
  return <div className={`${className} ${night ? "night" : ""}`}>{children}</div>;
}
