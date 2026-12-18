import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "SAMPAI · Pelacakan Penyaluran Bansos",
    short_name: "SAMPAI",
    description: "Pencatatan serah terima bansos barang dari gudang sampai ke rumah warga.",
    start_url: "/petugas",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#F4F7FF",
    theme_color: "#0B1D51",
    lang: "id",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
