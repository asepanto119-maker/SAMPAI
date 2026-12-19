"use client";

import { PageHeader } from "@/components/dinsos/PageHeader";
import { PerlinsosImportPanel } from "@/components/dinsos/PerlinsosImportPanel";
import { DeliveryAddressEditor } from "@/components/DeliveryAddressEditor";
import { ButtonLink } from "@/components/ui/Button";

export default function DataAlamatPengantaranPage() {
  return (
    <div>
      <PageHeader
        title="Data Alamat Pengantaran"
        desc="Penentuan kelayakan dilakukan Perlinsos Digital. Layar ini melengkapi alamat rumah dan patokan untuk penerima yang sudah ada di daftar dari Perlinsos (data simulasi)."
        actions={
          <ButtonLink href="/dinsos" variant="secondary" icon="dashboard">
            Kembali ke ringkasan
          </ButtonLink>
        }
      />
      <PerlinsosImportPanel />
      <DeliveryAddressEditor />
    </div>
  );
}
