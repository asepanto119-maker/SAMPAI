"use client";

import { useMemo, useState } from "react";
import { useAppData } from "@/lib/app-context";
import { KELURAHAN, kelurahanByName } from "@/lib/seed/kelurahan";
import { STATUS_LABEL } from "@/lib/domain/status";
import { formatAngka } from "@/lib/domain/format";
import type { Package, PriorityReason } from "@/lib/domain/types";
import { PageHeader } from "@/components/dinsos/PageHeader";
import { Badge, PackageCode, SimBadge } from "@/components/ui/Badge";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Field, Select, TextInput } from "@/components/ui/Field";
import { Icon } from "@/components/ui/Icon";
import { EmptyState } from "@/components/ui/States";

const PAGE = 25;
const ITEMS = ["Beras 10 kg + Sembako", "Beras 10 kg", "Beras 10 kg + Paket Gizi Lansia"];

export default function PenerimaPage() {
  const { snapshot, addRecipient } = useAppData();
  const [form, setForm] = useState({ nama: "", kelurahan: "Mangasa", rt: "", rw: "", kategori: "REGULER", item: ITEMS[0] });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [created, setCreated] = useState<{ pkg: Package; kode4: string } | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [kel, setKel] = useState("");
  const [page, setPage] = useState(0);

  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return snapshot.packages
      .filter((p) => (!kel || p.kelurahan === kel) && (!s || p.id.toLowerCase().includes(s) || p.recipient_masked_name.toLowerCase().startsWith(s)))
      .sort((a, b) => Number(Boolean(b.manual_entry)) - Number(Boolean(a.manual_entry)) || b.created_at - a.created_at || a.id.localeCompare(b.id));
  }, [snapshot.packages, q, kel]);
  const pages = Math.max(1, Math.ceil(list.length / PAGE));
  const shown = list.slice(page * PAGE, page * PAGE + PAGE);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const err: Record<string, string> = {};
    if (form.nama.trim().length < 2) err.nama = "Isi nama penerima (hanya dipakai untuk membuat nama tersamar).";
    if (!/^\d{1,3}$/.test(form.rt)) err.rt = "RT berupa angka, misalnya 3.";
    if (!/^\d{1,3}$/.test(form.rw)) err.rw = "RW berupa angka, misalnya 2.";
    setErrors(err);
    if (Object.keys(err).length) return;
    setBusy(true);
    setFailure(null);
    const kode4 = Math.floor(Math.random() * 10_000).toString().padStart(4, "0");
    const r = await addRecipient({
      nama: form.nama,
      rt: form.rt,
      rw: form.rw,
      kelurahan: kelurahanByName(form.kelurahan)!,
      item_type: form.item,
      priority: form.kategori === "REGULER" ? null : (form.kategori as PriorityReason),
      kode4,
    });
    setBusy(false);
    if (r.ok && r.pkg) {
      setCreated({ pkg: r.pkg, kode4 });
      setForm((f) => ({ ...f, nama: "", rt: "", rw: "" }));
    } else if (!r.ok) setFailure(r.reason);
  };

  return (
    <div>
      <PageHeader
        title="Penerima simulasi"
        desc={<span className="inline-flex flex-wrap items-center gap-2">Menambah penerima ke data simulasi DTSEN untuk demo. Bukan modul penetapan kelayakan. <SimBadge /></span>}
      />
      <div className="grid gap-6 xl:grid-cols-[400px_1fr]">
        <section aria-labelledby="tambah" className="flex flex-col gap-4 rounded-xl border border-border bg-surface p-5">
          <h2 id="tambah" className="text-headline-md">Tambah penerima</h2>
          <p className="flex items-start gap-2 rounded-md bg-primary-soft p-3 text-body-md text-on-primary-soft">
            <Icon name="lock" size={18} className="mt-0.5" />
            Tidak ada kolom NIK. Nama lengkap tidak disimpan: sistem hanya menyimpan bentuk tersamar seperti S*** (RT 03).
          </p>
          <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
            <Field label="Nama penerima" hint="Hanya huruf depannya yang disimpan." error={errors.nama}>
              {(p) => <TextInput {...p} value={form.nama} onChange={(e) => setForm({ ...form, nama: e.target.value })} autoComplete="off" placeholder="Nama penerima" />}
            </Field>
            <Field label="Kelurahan">
              {(p) => (
                <Select {...p} value={form.kelurahan} onChange={(e) => setForm({ ...form, kelurahan: e.target.value })}>
                  {KELURAHAN.map((k) => <option key={k.id} value={k.name}>Kel. {k.name} (Kec. {k.kecamatan})</option>)}
                </Select>
              )}
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="RT" error={errors.rt}>
                {(p) => <TextInput {...p} inputMode="numeric" value={form.rt} onChange={(e) => setForm({ ...form, rt: e.target.value })} placeholder="03" />}
              </Field>
              <Field label="RW" error={errors.rw}>
                {(p) => <TextInput {...p} inputMode="numeric" value={form.rw} onChange={(e) => setForm({ ...form, rw: e.target.value })} placeholder="02" />}
              </Field>
            </div>
            <fieldset className="flex flex-col gap-2">
              <legend className="text-label-lg">Kategori layanan</legend>
              <div className="grid grid-cols-3 gap-2">
                {[["REGULER", "Reguler"], ["LANSIA", "Lansia"], ["DISABILITAS", "Disabilitas"]].map(([v, l]) => (
                  <label key={v} className={`flex min-h-12 items-center justify-center gap-2 rounded-md border px-2 text-label-lg ${form.kategori === v ? "border-primary bg-primary-soft" : "border-border-strong"}`}>
                    <input type="radio" name="kategori" value={v} checked={form.kategori === v} onChange={() => setForm({ ...form, kategori: v })} className="h-4 w-4 accent-[#1e5bef]" />
                    {l}
                  </label>
                ))}
              </div>
              {form.kategori !== "REGULER" && <p className="text-body-md text-muted">Otomatis masuk daftar antar ke rumah oleh Agen Perlinsos.</p>}
            </fieldset>
            <Field label="Jenis paket">
              {(p) => (
                <Select {...p} value={form.item} onChange={(e) => setForm({ ...form, item: e.target.value })}>
                  {ITEMS.map((i) => <option key={i}>{i}</option>)}
                </Select>
              )}
            </Field>
            <Button type="submit" size="lg" icon="qr_code_2" disabled={busy}>
              {busy ? "Menyimpan…" : "Simpan & buat kode paket"}
            </Button>
          </form>
          <div aria-live="polite">
            {failure && <p role="alert" className="text-body-md text-danger-strong">{failure}</p>}
            {created && (
              <div className="flex flex-col gap-2 rounded-lg bg-success-soft p-4 text-on-success-soft">
                <p className="text-label-lg">Penerima ditambahkan</p>
                <p className="text-body-md">
                  Kode paket <span className="font-mono font-semibold">{created.pkg.id}</span> untuk {created.pkg.recipient_masked_name}, Kel. {created.pkg.kelurahan}.
                </p>
                <p className="text-body-md">
                  Kode cek 4 digit simulasi: <span className="font-mono font-semibold">{created.kode4}</span>. Pada data simulasi, kode ini menggantikan 4 digit terakhir NIK untuk cek status di halaman warga. Kode tidak ditampilkan lagi.
                </p>
              </div>
            )}
          </div>
        </section>

        <section aria-labelledby="daftar-penerima" className="min-w-0">
          <h2 id="daftar-penerima" className="text-headline-md">Daftar penerima ({formatAngka(list.length)})</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <Field label="Cari kode paket atau inisial">
              {(p) => <TextInput {...p} value={q} onChange={(e) => { setQ(e.target.value); setPage(0); }} placeholder="PKT-XXXX-XX" />}
            </Field>
            <Field label="Kelurahan">
              {(p) => (
                <Select {...p} value={kel} onChange={(e) => { setKel(e.target.value); setPage(0); }}>
                  <option value="">Semua kelurahan</option>
                  {KELURAHAN.map((k) => <option key={k.id} value={k.name}>{k.name}</option>)}
                </Select>
              )}
            </Field>
          </div>
          {shown.length === 0 ? (
            <div className="mt-3">
              <EmptyState title="Tidak ada penerima yang cocok" action={<Button variant="secondary" onClick={() => { setQ(""); setKel(""); }}>Hapus pencarian</Button>}>Periksa ejaan kode paket.</EmptyState>
            </div>
          ) : (
            <>
              <div className="mt-3 overflow-x-auto rounded-lg border border-border bg-surface">
                <table className="w-full min-w-[640px] text-left text-body-md">
                  <thead className="border-b border-border bg-background text-label-sm text-muted">
                    <tr>
                      <th scope="col" className="px-4 py-3">Kode paket</th>
                      <th scope="col" className="px-4 py-3">Penerima</th>
                      <th scope="col" className="px-4 py-3">Wilayah</th>
                      <th scope="col" className="px-4 py-3">Kategori</th>
                      <th scope="col" className="px-4 py-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {shown.map((p) => (
                      <tr key={p.id}>
                        <td className="px-4 py-2">
                          <PackageCode code={p.id} size="sm" /> {p.manual_entry && <Badge tone="info" className="ml-1">Baru ditambahkan</Badge>}
                        </td>
                        <td className="px-4 py-2">{p.recipient_masked_name}</td>
                        <td className="px-4 py-2">Kel. {p.kelurahan} · {p.rt_rw}</td>
                        <td className="px-4 py-2">{p.priority_reason === "LANSIA" ? "Lansia" : p.priority_reason === "DISABILITAS" ? "Disabilitas" : "Reguler"}</td>
                        <td className="px-4 py-2">{STATUS_LABEL[p.status]}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <nav aria-label="Halaman daftar penerima" className="mt-3 flex items-center justify-between gap-2">
                <Button variant="secondary" icon="chevron_left" disabled={page === 0} onClick={() => setPage((p) => p - 1)}>Sebelumnya</Button>
                <span className="text-body-md text-muted">Halaman {page + 1} dari {pages}</span>
                <Button variant="secondary" iconRight="chevron_right" disabled={page >= pages - 1} onClick={() => setPage((p) => p + 1)}>Berikutnya</Button>
              </nav>
            </>
          )}
          <p className="mt-3 text-body-md text-muted">
            Paket baru berstatus tervalidasi di gudang. Cetak QR-nya dari akun Petugas Gudang. <ButtonLink href="/dinsos" variant="ghost">Kembali ke ringkasan</ButtonLink>
          </p>
        </section>
      </div>
    </div>
  );
}
