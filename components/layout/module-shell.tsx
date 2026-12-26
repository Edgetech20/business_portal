import { cookies } from "next/headers";
import { requireUser } from "@/lib/session";
import { AccountStore } from "@/modules/account/store";
import type { BusinessModule } from "@/modules/types";
import { ModuleFrame } from "./module-frame";
import { SIDEBAR_COOKIE } from "./sidebar-cookie";

/** Frame shared by every screen inside a business. Reads the saved sidebar state so it never flickers on load. */
export async function ModuleShell({ module, children }: { module: BusinessModule; children: React.ReactNode }) {
  await requireUser(module.shortName);
  const collapsed = (await cookies()).get(SIDEBAR_COOKIE)?.value === "collapsed";
  const today = new Date().toLocaleDateString("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });
  return (
    <AccountStore>
      <ModuleFrame module={module} initiallyCollapsed={collapsed} date={today}>
        {children}
      </ModuleFrame>
    </AccountStore>
  );
}
