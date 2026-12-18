import type { Metadata } from "next";
import type { ReactNode } from "react";
import { PetugasShell } from "@/components/shells/PetugasShell";

export const metadata: Metadata = { title: { absolute: "Tugas petugas · SAMPAI" } };

export default function Layout({ children }: { children: ReactNode }) {
  return <PetugasShell>{children}</PetugasShell>;
}
