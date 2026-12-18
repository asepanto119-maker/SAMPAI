import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { AppProvider } from "@/lib/app-context";
import { ServiceWorker } from "@/components/ServiceWorker";

const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], weight: ["600", "700"], variable: "--font-jakarta", display: "swap" });
const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const mono = JetBrains_Mono({ subsets: ["latin"], weight: ["500", "600", "700"], variable: "--font-jetbrains", display: "swap" });

export const metadata: Metadata = {
  title: { default: "SAMPAI · Pelacakan Penyaluran Bansos", template: "%s · SAMPAI" },
  description: "Melacak bansos barang dari gudang sampai ke tangan warga Kota Makassar. Prototipe Makassar Hackathon 2026 dengan data simulasi.",
  applicationName: "SAMPAI",
  appleWebApp: { capable: true, title: "SAMPAI", statusBarStyle: "default" },
  icons: { apple: "/icons/apple-touch-icon.png" },
};

export const viewport: Viewport = {
  themeColor: "#0B1D51",
  width: "device-width",
  initialScale: 1,
};

// Terapkan Mode Tampilan Sederhana sebelum halaman tergambar (tanpa kedip).
const sederhanaInit = `try{if(localStorage.getItem("sampai:sederhana")==="1")document.documentElement.dataset.sederhana="1"}catch(e){}`;

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="id" className={`${jakarta.variable} ${inter.variable} ${mono.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: sederhanaInit }} />
      </head>
      {/* Ekstensi peramban (mis. ColorZilla: cz-shortcut-listen) menambah atribut ke <body> sebelum React aktif. */}
      <body className="min-h-dvh" suppressHydrationWarning>
        <a href="#konten" className="skip-link">
          Lewati ke konten utama
        </a>
        <AppProvider>{children}</AppProvider>
        <ServiceWorker />
      </body>
    </html>
  );
}
