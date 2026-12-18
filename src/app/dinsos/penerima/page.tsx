"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useAppData } from "@/lib/app-context";
import { KELURAHAN, kelurahanByName } from "@/lib/seed/kelurahan";
import { locationWarnings, navigationUrl, SUMBER_LABEL } from "@/lib/domain/location";
import { STATUS_LABEL } from "@/lib/domain/status";
import { formatAngka } from "@/lib/domain/format";
import type { Package, PriorityReason, RecipientLocation } from "@/lib/domain/types";
import { PageHeader } from "@/components/dinsos/PageHeader";
import { Badge, PackageCode, SimBadge } from "@/components/ui/Badge";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Field, Select, TextArea, TextInput } from "@/components/ui/Field";
import { LocationPicker, type PickedLocation } from "@/components/location/LocationPicker";
import { Icon } from "@/components/ui/Icon";
import { EmptyState } from "@/components/ui/States";

const PAGE = 25;
const ITEMS = ["Beras 10 kg + Sembako", "Beras 10 kg", "Beras 10 kg + Paket Gizi Lansia"];
const RT_OPTIONS = Array.from({ length: 20 }, (_, i) => String(i + 1).padStart(2, "0"));
const RW_OPTIONS = Array.from({ length: 10 }, (_, i) => String(i + 1).padStart(2, "0"));

export default function PenerimaPage() {
  const { snapshot, addRecipient, locById, logAccess } = useAppData();
  const [form, setForm] = useState({ nama: "", kelurahan: "Mangasa", rt: "", rw: "", kategori: "REGULER", item: ITEMS[0], patokan: "" });
  const [lokasi, setLokasi] = useState<PickedLocation | null>(null);
  const [pickerKey, setPickerKey] = useState(0);
  const [viewLoc, setViewLoc] = useState<{ pkg: Package; loc: RecipientLocation } | null>(null);
  const kelObj = kelurahanByName(form.kelurahan) ?? KELURAHAN[0];
  const viewRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!viewLoc || !viewRef.current) return;
    viewRef.current.scrollIntoView({ block: "nearest", behavior: "smooth" });
    viewRef.current.focus({ preventScroll: true });
  }, [viewLoc]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [created, setCreated] = useState<{ pkg: Package; kode4: string; location: RecipientLocation } | null>(null);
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
    if (!/^\d{1,3}$/.test(form.rt)) err.rt = "Pilih RT.";
    if (!/^\d{1,3}$/.test(form.rw)) err.rw = "Pilih RW.";
    if (!lokasi) err.lokasi = "Lokasi rumah wajib dipilih. Geser peta atau pakai GPS, lalu tekan Simpan lokasi.";
    else if (locationWarnings(lokasi, kelObj).length && lokasi.dikonfirmasi_untuk !== kelObj.name) err.lokasi = "Lokasi perlu dikonfirmasi untuk kelurahan yang dipilih (lihat ringkasan lokasi).";
    setErrors(err);
    if (Object.keys(err).length || !lokasi) return;
    setBusy(true);
    setFailure(null);
    const r = await addRecipient({
      nama: form.nama,
      rt: form.rt,
      rw: form.rw,
      kelurahan: form.kelurahan,
      item_type: form.item,
      priority: form.kategori === "REGULER" ? null : (form.kategori as PriorityReason),
      lokasi: {
        lat: lokasi.lat,
        lng: lokasi.lng,
        alamat_teks: lokasi.alamat_teks,
        patokan: form.patokan,
        sumber_lokasi: lokasi.sumber_lokasi,
        akurasi_meter: lokasi.akurasi_meter,
        dikonfirmasi: lokasi.dikonfirmasi_untuk === kelObj.name,
      },
    });
    setBusy(false);
    if (r.ok && r.pkg) {
      setCreated({ pkg: r.pkg, kode4: r.kode4, location: r.location });
      setForm((f) => ({ ...f, nama: "", rt: "", rw: "", patokan: "" }));
      setLokasi(null);
      setPickerKey((k) => k + 1);
    } else if (!r.ok) setFailure(r.reason);
  };

  return (
    <div>
      <PageHeader
        title="Penerima simulasi"
        desc={<span className="inline-flex flex-wrap items-center gap-2">Menambah penerima ke data simulasi DTSEN untuk demo. Bukan modul penetapan kelayakan. <SimBadge /></span>}
      />
      <div className="grid gap-6 xl:grid-cols-[460px_1fr]">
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
            <LocationPicker key={pickerKey} kelurahan={kelObj} value={lokasi} onChange={setLokasi} patokan={form.patokan} error={errors.lokasi} />
            <Field label="Patokan / catatan untuk petugas antar" hint="Contoh: Lorong 3, rumah pagar hijau sebelah masjid. Jangan menulis NIK atau nomor HP.">
              {(p) => <TextArea {...p} rows={2} maxLength={200} value={form.patokan} onChange={(e) => setForm({ ...form, patokan: e.target.value })} />}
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
                {(p) => (
                  <Select {...p} value={form.rt} onChange={(e) => setForm({ ...form, rt: e.target.value })}>
                    <option value="">Pilih RT</option>
                    {RT_OPTIONS.map((v) => <option key={v} value={v}>RT {v}</option>)}
                  </Select>
                )}
              </Field>
              <Field label="RW" error={errors.rw}>
                {(p) => (
                  <Select {...p} value={form.rw} onChange={(e) => setForm({ ...form, rw: e.target.value })}>
                    <option value="">Pilih RW</option>
                    {RW_OPTIONS.map((v) => <option key={v} value={v}>RW {v}</option>)}
                  </Select>
                )}
              </Field>
            </div>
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
                  Lokasi rumah: {created.location.alamat_teks} ({SUMBER_LABEL[created.location.sumber_lokasi].toLowerCase()}).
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
          {viewLoc && (
            <section ref={viewRef} tabIndex={-1} aria-label={`Lokasi rumah ${viewLoc.pkg.recipient_masked_name}`} className="mt-3 scroll-mt-20 flex flex-col gap-2 rounded-lg border border-border bg-surface p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-title-md">Lokasi rumah {viewLoc.pkg.recipient_masked_name} · <PackageCode code={viewLoc.pkg.id} size="sm" /></h3>
                <Button variant="ghost" icon="close" onClick={() => setViewLoc(null)}>Tutup</Button>
              </div>
              <dl className="grid gap-1 text-body-md">
                <div><dt className="inline font-semibold">Alamat: </dt><dd className="inline">{viewLoc.loc.alamat_teks}</dd></div>
                <div><dt className="inline font-semibold">Patokan: </dt><dd className="inline">{viewLoc.loc.patokan || "belum diisi"}</dd></div>
                <div><dt className="inline font-semibold">RT/RW: </dt><dd className="inline">RT {viewLoc.loc.rt} / RW {viewLoc.loc.rw}</dd></div>
                <div><dt className="inline font-semibold">Sumber: </dt><dd className="inline">{SUMBER_LABEL[viewLoc.loc.sumber_lokasi]}{viewLoc.loc.akurasi_meter !== null ? ` (±${viewLoc.loc.akurasi_meter} m)` : ""} · diperbarui oleh {viewLoc.loc.diperbarui_oleh}</dd></div>
              </dl>
              <p className="flex items-center gap-2 text-body-md text-muted"><Icon name="lock" size={16} /> Data pribadi. Pembukaan ini tercatat di log akses.</p>
              <a href={navigationUrl(viewLoc.loc)} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-12 items-center gap-2 self-start rounded-md border border-border-strong px-4 text-label-lg hover:bg-primary-soft">
                <Icon name="directions" size={20} /> Buka di Google Maps (tab baru)
              </a>
            </section>
          )}
          {shown.length === 0 ? (
            <div className="mt-3">
              <EmptyState title="Tidak ada penerima yang cocok" action={<Button variant="secondary" onClick={() => { setQ(""); setKel(""); }}>Hapus pencarian</Button>}>Periksa ejaan kode paket.</EmptyState>
            </div>
          ) : (
            <>
              <div className="mt-3 overflow-x-auto rounded-lg border border-border bg-surface">
                <table className="w-full min-w-[760px] text-left text-body-md">
                  <thead className="border-b border-border bg-background text-label-sm text-muted">
                    <tr>
                      <th scope="col" className="px-4 py-3">Kode paket</th>
                      <th scope="col" className="px-4 py-3">Penerima</th>
                      <th scope="col" className="px-4 py-3">Wilayah</th>
                      <th scope="col" className="px-4 py-3">Kategori</th>
                      <th scope="col" className="px-4 py-3">Status</th>
                      <th scope="col" className="px-4 py-3">Lokasi rumah</th>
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
                        <td className="px-4 py-2">
                          {(() => {
                            const loc = locById.get(p.id);
                            if (!loc) return <span className="text-muted">Belum ada</span>;
                            return (
                              <div className="flex flex-wrap items-center gap-2">
                                {loc.lokasi_diverifikasi ? <Badge tone="success" icon="verified">Terverifikasi</Badge> : <Badge tone="neutral">Belum diverifikasi</Badge>}
                                <Button
                                  variant="ghost"
                                  icon="location_on"
                                  aria-label={`Lihat lokasi rumah ${p.recipient_masked_name}, paket ${p.id}`}
                                  onClick={() => {
                                    setViewLoc({ pkg: p, loc });
                                    logAccess("LIHAT_LOKASI_PENERIMA", `Lokasi ${p.id}`);
                                  }}
                                >
                                  Lihat
                                </Button>
                              </div>
                            );
                          })()}
                        </td>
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
