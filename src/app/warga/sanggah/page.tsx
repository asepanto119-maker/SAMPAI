"use client";

import Link from "next/link";
import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useApp } from "@/lib/app-context";
import { normalizePackageCode } from "@/lib/domain/codes";
import { DISPUTE_CATEGORY_LABEL } from "@/lib/domain/mutations";
import type { DisputeCategory } from "@/lib/domain/types";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Field, TextArea, TextInput } from "@/components/ui/Field";
import { Icon } from "@/components/ui/Icon";
import { LoadingState } from "@/components/ui/States";
import { PhotoCapture, type CapturedPhoto } from "@/components/PhotoCapture";
import { SpeakButton } from "@/components/SpeakButton";

export default function SanggahWargaPage() {
  return (
    <Suspense fallback={<LoadingState what="formulir" />}>
      <Form />
    </Suspense>
  );
}

const CITIZEN_CATEGORIES: DisputeCategory[] = ["BELUM_DITERIMA", "TIDAK_UTUH", "PINDAH_DOMISILI"];

const HINT: Record<DisputeCategory, string> = {
  BELUM_DITERIMA: "Status di aplikasi tertulis diterima, padahal paket belum sampai ke tangan Anda.",
  TIDAK_UTUH: "Paket diterima tetapi isi paket kurang, rusak, atau tidak sesuai.",
  PINDAH_DOMISILI: "Diteruskan ke Admin Dinsos untuk penyesuaian alamat pengantaran.",
  LAINNYA: "Kendala lain terkait penyaluran, misalnya diminta pungutan.",
};

function Form() {
  const { createDispute } = useApp();
  const params = useSearchParams();
  const [code, setCode] = useState(params.get("kode") ?? "");
  const [category, setCategory] = useState<DisputeCategory | null>(null);
  const [desc, setDesc] = useState("");
  const [photo, setPhoto] = useState<CapturedPhoto | null>(null);
  const [agree, setAgree] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [ticket, setTicket] = useState<string | null>(null);

  if (ticket) {
    return (
      <section aria-labelledby="terkirim" className="flex flex-col gap-4 rounded-xl border border-border bg-surface p-5" aria-live="polite">
        <div className="flex items-start gap-3 rounded-lg bg-success-soft p-4 text-on-success-soft">
          <Icon name="check_circle" size={32} />
          <div>
            <h1 id="terkirim" className="text-headline-md">Sanggah terkirim</h1>
            <p className="text-body-lg">Laporan Anda masuk ke kotak sanggah Dinas Sosial. Simpan nomor tiket ini.</p>
          </div>
        </div>
        <p className="text-center font-mono text-[2rem] font-bold leading-tight text-navy">{ticket}</p>
        <SpeakButton text={`Nomor tiket sanggah Anda: ${ticket.split("").join(" ")}`} label="Bacakan nomor tiket" />
        <p className="text-body-md text-muted">Pantau tanggapan Dinas Sosial atau kirim tindak lanjut lanjutan di halaman cek status menggunakan nomor tiket ini atau kode paket Anda.</p>
        <ButtonLink href={`/warga?kode=${ticket}`} icon="search" size="lg">Pantau status sanggah</ButtonLink>
      </section>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="text-display-sm text-navy">Ajukan sanggah penyaluran</h1>
        <p className="mt-1 text-body-lg text-muted">Laporkan bila paket belum sampai, isi paket tidak sesuai, atau penerima sudah pindah domisili.</p>
      </div>

      <section aria-labelledby="daftar-perlinsos" className="flex flex-col gap-3 rounded-xl border border-primary/40 bg-primary-soft p-5 text-on-primary-soft">
        <div className="flex items-start gap-3">
          <Icon name="info" size={24} className="mt-0.5 shrink-0" />
          <div className="flex flex-col gap-2">
            <h2 id="daftar-perlinsos" className="text-headline-md text-navy">Pendaftaran & sanggah kelayakan</h2>
            <p className="text-body-lg">
              Ingin mendaftar atau mengusulkan warga yang belum menerima bansos? Pendaftaran dan sanggah kelayakan dilakukan di Perlinsos.
            </p>
            <p className="text-body-md">
              Tidak bisa mendaftar sendiri? Minta bantuan Agen Perlinsos di RT/RW Anda.
            </p>
          </div>
        </div>
        <a
          href="https://perlinsos.kemensos.go.id/"
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Buka Perlinsos (membuka situs resmi pemerintah di tab baru)"
          className="inline-flex min-h-12 items-center justify-center gap-2 self-start rounded-md bg-navy px-5 text-label-lg text-on-navy hover:opacity-90"
        >
          <span>Buka Perlinsos (tab baru)</span>
          <Icon name="travel_explore" size={18} />
        </a>
      </section>

      <form
        noValidate
        className="flex flex-col gap-5 rounded-xl border border-border bg-surface p-5"
        onSubmit={async (e) => {
          e.preventDefault();
          const err: Record<string, string> = {};
          const c = normalizePackageCode(code);
          if (!c) err.code = "Isi kode paket, contoh PKT-7F3K-21.";
          if (!category) err.category = "Pilih jenis kendala.";
          if (desc.trim().length < 10) err.desc = "Ceritakan singkat, minimal 10 karakter.";
          if (!agree) err.agree = "Centang persetujuan agar laporan bisa diproses.";
          setErrors(err);
          if (Object.keys(err).length) return;
          setBusy(true);
          setFailure(null);
          const r = await createDispute({ package_id: c!, category: category!, description: desc, photo_data_url: photo?.dataUrl ?? null });
          setBusy(false);
          if (r.ok) setTicket(r.ticket);
          else setFailure(r.reason);
        }}
      >
        <Field label="Kode paket" error={errors.code}>
          {(p) => <TextInput {...p} value={code} onChange={(e) => setCode(e.target.value)} placeholder="PKT-XXXX-XX" className="font-mono uppercase" autoComplete="off" />}
        </Field>

        <fieldset aria-describedby={errors.category ? "err-kategori" : undefined} className="flex flex-col gap-2">
          <legend className="text-label-lg">Jenis kendala</legend>
          {CITIZEN_CATEGORIES.map((c) => (
            <label key={c} className={`flex min-h-14 items-start gap-3 rounded-md border p-3 ${category === c ? "border-primary bg-primary-soft" : "border-border-strong"}`}>
              <input type="radio" name="kategori" checked={category === c} onChange={() => setCategory(c)} className="mt-1 h-5 w-5 accent-[#1e5bef]" />
              <span>
                <span className="block text-label-lg">{DISPUTE_CATEGORY_LABEL[c]}</span>
                <span className="block text-body-md text-muted">{HINT[c]}</span>
              </span>
            </label>
          ))}
          {errors.category && <p id="err-kategori" className="text-body-md text-danger-strong">{errors.category}</p>}
        </fieldset>

        <Field label="Ceritakan singkat" hint="Tanpa menulis NIK atau nomor HP." error={errors.desc}>
          {(p) => <TextArea {...p} value={desc} onChange={(e) => setDesc(e.target.value)} maxLength={600} placeholder="Tulis kendala Anda di sini" />}
        </Field>

        <PhotoCapture label="Foto pendukung (opsional)" hint="Misalnya foto isi paket yang tidak utuh." value={photo} onChange={setPhoto} />

        <div className="flex flex-col gap-1">
          <label className="flex min-h-12 items-start gap-3">
            <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-1 h-5 w-5 accent-[#1e5bef]" aria-describedby={errors.agree ? "err-setuju" : undefined} />
            <span className="text-body-md">
              Saya setuju laporan ini diproses Dinas Sosial untuk menindaklanjuti sanggah. Baca{" "}
              <Link href="/warga/privasi" className="text-primary underline underline-offset-4">kebijakan privasi</Link>.
            </span>
          </label>
          {errors.agree && <p id="err-setuju" className="text-body-md text-danger-strong">{errors.agree}</p>}
        </div>

        {failure && <p role="alert" className="text-body-md text-danger-strong">{failure}</p>}
        <Button type="submit" size="lg" icon="send" disabled={busy}>
          {busy ? "Mengirim…" : "Kirim laporan sanggah"}
        </Button>
        <p className="flex items-start gap-2 text-body-md text-muted">
          <Icon name="info" size={18} className="mt-0.5" /> Kami tidak meminta nomor HP. Pantau tindak lanjut dengan nomor tiket di halaman cek status.
        </p>
      </form>
    </div>
  );
}
