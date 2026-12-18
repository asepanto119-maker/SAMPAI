import type { Metadata } from "next";
import type { ReactNode } from "react";
import { DinsosShell } from "@/components/shells/DinsosShell";

export const metadata: Metadata = { title: { absolute: "Dashboard Dinsos · SAMPAI" } };

export default function Layout({ children }: { children: ReactNode }) {
  return <DinsosShell>{children}</DinsosShell>;
}
