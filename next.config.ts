import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Izinkan perangkat lain di jaringan lokal (HP penguji) memuat aset pengembangan & pembaruan otomatis.
  // Hanya berlaku untuk `next dev`; tidak memengaruhi build produksi.
  allowedDevOrigins: ["192.168.*.*", "10.*.*.*", "172.*.*.*"],
};

export default nextConfig;
