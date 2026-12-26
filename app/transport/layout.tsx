import type { Metadata } from "next";
import { ModuleShell } from "@/components/layout/module-shell";
import { transportModule } from "@/modules/transport/module";
import { TransportStore } from "@/modules/transport/store";

export const metadata: Metadata = { title: { default: "Transport", template: "%s | Joy Guru Transport" } };

export default function TransportLayout({ children }: { children: React.ReactNode }) {
  return (
    <ModuleShell module={transportModule}>
      <TransportStore>{children}</TransportStore>
    </ModuleShell>
  );
}
