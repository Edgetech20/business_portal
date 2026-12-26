import type { Metadata } from "next";
import { ModuleShell } from "@/components/layout/module-shell";
import { tradingModule } from "@/modules/trading/module";
import { TradingStore } from "@/modules/trading/store";

export const metadata: Metadata = { title: { default: "Trading", template: "%s | Joy Guru Trading" } };

export default function TradingLayout({ children }: { children: React.ReactNode }) {
  return (
    <ModuleShell module={tradingModule}>
      <TradingStore>{children}</TradingStore>
    </ModuleShell>
  );
}
