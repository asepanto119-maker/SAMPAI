import type { Metadata } from "next";
import type { ReactNode } from "react";
import { WargaShell } from "@/components/shells/WargaShell";

export const metadata: Metadata = { title: { absolute: "Cek status bansos · SAMPAI" } };

export default function Layout({ children }: { children: ReactNode }) {
  return <WargaShell>{children}</WargaShell>;
}
