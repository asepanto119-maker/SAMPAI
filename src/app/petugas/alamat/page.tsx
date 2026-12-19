"use client";

import { useAppData } from "@/lib/app-context";
import { DeliveryAddressEditor } from "@/components/DeliveryAddressEditor";
import { ButtonLink } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/States";

export default function PetugasAlamatPage() {
  const { user } = useAppData();

  if (!user || user.role !== "petugas_kelurahan") {
    return (
      <EmptyState
        icon="location_on"
        title="Khusus Petugas Kelurahan"
        action={<ButtonLink href="/petugas" variant="secondary" icon="list_alt">Kembali ke tugas</ButtonLink>}
      >
        Halaman ini dipakai Petugas Kelurahan untuk melengkapi alamat pengantaran penerima di wilayah tugasnya.
      </EmptyState>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-headline-md">Data Alamat Pengantaran</h1>
        <p className="mt-1 text-body-md text-muted">
          Kel. {user.kelurahan}. Lengkapi lokasi rumah dan patokan untuk penerima yang sudah ada di daftar dari Perlinsos (data simulasi). Paket hanya bisa masuk pengantaran bila alamat sudah lengkap.
        </p>
      </div>
      <DeliveryAddressEditor stacked />
    </div>
  );
}
