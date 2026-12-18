"use client";

import { useEffect } from "react";

/** Judul tab unik per halaman untuk modul berbasis komponen klien (R-39). */
export function usePageTitle(pathname: string, titles: [RegExp, string][]) {
  useEffect(() => {
    const t = titles.find(([re]) => re.test(pathname))?.[1];
    if (t) document.title = `${t} · SAMPAI`;
  }, [pathname, titles]);
}
