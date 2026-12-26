import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { NotBuilt } from "@/components/layout/not-built";
import { findScreen } from "@/modules";
import { transportModule } from "@/modules/transport/module";

type Props = { params: Promise<{ screen: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: findScreen(transportModule, (await params).screen)?.name };
}

/** Menu items without their own folder land here. app/transport/<screen>/page.tsx takes over once it exists. */
export default async function TransportScreenPage({ params }: Props) {
  const screen = findScreen(transportModule, (await params).screen);
  if (!screen) notFound();
  return <NotBuilt screen={screen} />;
}
