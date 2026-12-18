"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useApp } from "@/lib/app-context";
import { STATUS_LABEL, STATUS_WARGA } from "@/lib/domain/status";
import { formatDateKey, formatWaktuLengkap } from "@/lib/domain/format";
import { normalizePackageCode } from "@/lib/domain/codes";
import { DISPUTE_CATEGORY_LABEL } from "@/lib/domain/mutations";
import { publicTrail } from "@/lib/trail";
import { useSederhana } from "@/lib/use-sederhana";
import { KELURAHAN } from "@/lib/seed/kelurahan";
import { DEMO_LAST4, DEMO_PACKAGE_ID } from "@/lib/seed/generate";
import type { DisputeStatus, PublicStatus } from "@/lib/domain/types";
import { CustodyTrail } from "@/components/CustodyTrail";
import { SpeakButton } from "@/components/SpeakButton";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Field, Select, TextInput } from "@/components/ui/Field";
import { Icon } from "@/components/ui/Icon";
import { Badge, SimBadge, StatusBadge } from "@/components/ui/Badge";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/States";

export default function CekStatusPage() {
  return (
    <Suspense fallback={<LoadingState what="halaman" />}>
      <CekStatus />
    </Suspense>
  );
}

type State = { kind: "idle" } | { kind: "loading" } | { kind: "error"; text: string } | { kind: "done"; results: PublicStatus[] };

function CekStatus() {
  const { publicLookup, mode, source } = useApp();
  const params = useSearchParams();
  const initialKode = params.get("kode") ?? "";
  const [tab, setTab] = useState<"kode" | "digit">("kode");
  const [code, setCode] = useState(initialKode);
  const [last4, setLast4] = useState("");
  const [kel, setKel] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [state, setState] = useState<State>({ kind: "idle" });
  const [sederhana] = useSederhana();

  const run = useCallback(async (q: { code: string } | { last4: string; kelurahan: string }) => {
    setState({ kind: "loading" });
    try {
      setState({ kind: "done", results: await publicLookup(q) });
    } catch (e) {
      setState({ kind: "error", text: (e as Error).message });
    }
  }, [publicLookup]);

  useEffect(() => {
    if (!source) return;
    const c = normalizePackageCode(initialKode);
    if (!c) return;
    let active = true;
    setTab("kode");
    setCode(c);
    setErr(null);
    setState({ kind: "loading" });
    void publicLookup({ code: c })
      .then((results) => {
        if (active) setState({ kind: "done", results });
      })
      .catch((e) => {
        if (active) setState({ kind: "error", text: (e as Error).message });
      });
    return () => {
      active = false;
    };
  }, [initialKode, source, publicLookup]);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-display-sm text-navy">Cek status bansos Anda</h1>
        <p className="mt-1 flex flex-wrap items-center gap-2 text-body-lg text-muted">
          Tanpa membuka NIK. <SimBadge />
        </p>
      </div>

      <section aria-label="Formulir cek status" className="rounded-xl border border-border bg-surface p-5">
        <div role="tablist" aria-label="Cara mengecek" className="mb-4 grid grid-cols-2 gap-2">
          {([["kode", "Pakai kode paket"], ["digit", "Pakai 4 digit NIK"]] as const).map(([v, l]) => (
            <button key={v} id={`tab-${v}`} role="tab" type="button" aria-selected={tab === v} aria-controls={`panel-${v}`} onClick={() => { setTab(v); setErr(null); }}
              className={`min-h-12 rounded-md border text-label-lg ${tab === v ? "border-navy bg-navy text-on-navy" : "border-border-strong hover:bg-primary-soft"}`}>
              {l}
            </button>
          ))}
        </div>

        {tab === "kode" ? (
          <div id="panel-kode" role="tabpanel" aria-labelledby="tab-kode">
          <form
            className="flex flex-col gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              const c = normalizePackageCode(code);
              if (!c) return setErr("Kode paket terdiri dari PKT, 4 huruf/angka, dan 2 huruf/angka. Contoh: PKT-7F3K-21.");
              setErr(null);
              void run({ code: c });
            }}
          >
            <Field label="Kode paket" hint={`Tertera pada stiker QR atau kartu paket. Data simulasi: coba ${DEMO_PACKAGE_ID}.`} error={err}>
              {(p) => <TextInput {...p} value={code} onChange={(e) => setCode(e.target.value)} placeholder="PKT-XXXX-XX" autoCapitalize="characters" autoComplete="off" className="font-mono uppercase text-mono-lg" />}
            </Field>
            <Button type="submit" size="lg" icon="search" disabled={state.kind === "loading"}>Cek status</Button>
          </form>
          </div>
        ) : (
          <div id="panel-digit" role="tabpanel" aria-labelledby="tab-digit">
          <form
            className="flex flex-col gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              if (!/^\d{4}$/.test(last4)) return setErr("Isi tepat 4 angka terakhir NIK.");
              if (!kel) return setErr("Pilih kelurahan tempat tinggal.");
              setErr(null);
              void run({ last4, kelurahan: kel });
            }}
          >
            <Field label="4 digit terakhir NIK" hint={`Hanya 4 angka terakhir yang dipakai, tidak disimpan. Data simulasi: coba ${DEMO_LAST4} dengan Kel. Mangasa.`} error={err}>
              {(p) => <TextInput {...p} value={last4} onChange={(e) => setLast4(e.target.value.replace(/\D/g, "").slice(0, 4))} inputMode="numeric" autoComplete="off" placeholder="0000" className="font-mono text-mono-lg tracking-[0.3em]" />}
            </Field>
            <Field label="Kelurahan">
              {(p) => (
                <Select {...p} value={kel} onChange={(e) => setKel(e.target.value)}>
                  <option value="">Pilih kelurahan</option>
                  {KELURAHAN.map((k) => <option key={k.id} value={k.name}>Kel. {k.name}, Kec. {k.kecamatan}</option>)}
                </Select>
              )}
            </Field>
            <Button type="submit" size="lg" icon="search" disabled={state.kind === "loading"}>Cek status</Button>
          </form>
          </div>
        )}
        <p className="mt-3 flex items-center gap-2 text-body-md text-muted">
          <Icon name="shield" size={18} /> NIK lengkap dan alamat tidak pernah ditampilkan (UU PDP).
        </p>
      </section>

      <div aria-live="polite">
        {state.kind === "loading" && <LoadingState what="status paket" />}
        {state.kind === "error" && (
          <ErrorState title="Status belum bisa dicek" action={<Button variant="secondary" onClick={() => setState({ kind: "idle" })}>Coba lagi</Button>}>
            {state.text} {mode === "server" ? "Bila berulang, hubungi kantor kelurahan." : ""}
          </ErrorState>
        )}
        {state.kind === "done" && state.results.length === 0 && (
          <EmptyState icon="search" title="Paket tidak ditemukan">
            Periksa lagi kode paket atau 4 digit dan kelurahan. Bila Anda terdaftar sebagai penerima tetapi tidak menemukan paket, tanyakan ke kantor kelurahan atau gunakan asisten.
          </EmptyState>
        )}
        {state.kind === "done" && state.results.map((s) => <Result key={s.id} s={s} simple={sederhana} />)}
      </div>
    </div>
  );
}

const DISPUTE_STATUS_UI: Record<DisputeStatus, { label: string; tone: "info" | "warning" | "success"; icon: "report" | "schedule" | "check_circle" }> = {
  BARU: { label: "Baru diterima", tone: "info", icon: "report" },
  DIPROSES: { label: "Sedang diproses", tone: "warning", icon: "schedule" },
  SELESAI: { label: "Selesai", tone: "success", icon: "check_circle" },
};

function Result({ s, simple }: { s: PublicStatus; simple: boolean }) {
  const last = s.timeline[s.timeline.length - 1];
  const done = s.status === "DITERIMA_WARGA";
  const latestDispute = s.disputes[0];
  const disputeSpeech = latestDispute
    ? ` Laporan sanggah ${latestDispute.id.split("").join(" ")} berstatus ${DISPUTE_STATUS_UI[latestDispute.status].label}.${
        latestDispute.response_note ? ` Tanggapan Dinas Sosial: ${latestDispute.response_note}` : ""
      }`
    : "";
  const speech = `Paket ${s.id.split("").join(" ")}. Status: ${STATUS_LABEL[s.status]}. ${STATUS_WARGA[s.status]}${
    s.next_visit ? ` Kunjungan berikutnya ${formatDateKey(s.next_visit.date)}, sesi ${s.next_visit.session.toLowerCase()}.` : ""
  }${disputeSpeech}`;

  return (
    <article aria-labelledby={`hasil-${s.id}`} className="mb-4 flex flex-col gap-4 rounded-xl border border-border bg-surface p-5">
      <div className={`flex items-start gap-3 rounded-lg p-4 ${done ? "bg-success-soft text-on-success-soft" : s.status === "DIJADWALKAN_ULANG" ? "bg-warning-soft text-on-warning-soft" : "bg-primary-soft text-on-primary-soft"}`}>
        <Icon name={done ? "check_circle" : s.status === "DIJADWALKAN_ULANG" ? "event_repeat" : "local_shipping"} size={simple ? 40 : 28} />
        <div>
          <h2 id={`hasil-${s.id}`} className={simple ? "text-display-sm" : "text-headline-md"}>
            {done ? "Bantuan sudah tiba" : STATUS_LABEL[s.status]}
          </h2>
          <p className="text-body-lg">{STATUS_WARGA[s.status]}</p>
          {s.next_visit && (
            <p className="mt-1 text-body-lg font-semibold">
              Kunjungan berikutnya: {formatDateKey(s.next_visit.date)}, sesi {s.next_visit.session.toLowerCase()}.
            </p>
          )}
          {last && <p className="mt-1 font-mono text-mono-sm">Pembaruan terakhir {formatWaktuLengkap(last.timestamp)}</p>}
        </div>
      </div>

      <dl className="grid grid-cols-2 gap-3 text-body-lg">
        <div>
          <dt className="text-label-sm text-muted">Kode paket</dt>
          <dd className="font-mono text-mono-md">{s.id}</dd>
        </div>
        <div>
          <dt className="text-label-sm text-muted">Penerima</dt>
          <dd>{s.recipient_masked_name.replace(")", `, Kel. ${s.kelurahan})`)}</dd>
        </div>
        {!simple && (
          <>
            <div>
              <dt className="text-label-sm text-muted">Isi paket</dt>
              <dd>{s.item_type}</dd>
            </div>
            <div>
              <dt className="text-label-sm text-muted">Layanan</dt>
              <dd>{s.priority_home_delivery ? "Diantar ke rumah (prioritas)" : "Diantar petugas"}</dd>
            </div>
          </>
        )}
      </dl>

      {s.priority_home_delivery && (
        <p className="flex items-center gap-2 text-body-lg">
          <Icon name="home" size={20} className="text-primary" /> Tidak perlu antre di kelurahan. Petugas mengantar langsung ke rumah.
        </p>
      )}
      {s.disputes.length > 0 && (
        <section aria-label="Tindak lanjut sanggah" className="flex flex-col gap-3 rounded-lg border border-border bg-background p-4">
          <h3 className="flex items-center gap-2 text-title-md text-navy">
            <Icon name="report" size={20} className="text-primary" />
            Tindak lanjut sanggah ({s.disputes.length})
          </h3>
          <ul className="flex flex-col gap-2.5">
            {s.disputes.map((d) => {
              const ui = DISPUTE_STATUS_UI[d.status];
              return (
                <li key={d.id} className="flex flex-col gap-2 rounded-md border border-border bg-surface p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-mono-md text-navy">{d.id}</span>
                    <Badge tone={ui.tone} icon={ui.icon}>{ui.label}</Badge>
                  </div>
                  <p className="text-body-md text-muted">
                    {DISPUTE_CATEGORY_LABEL[d.category]} · Diperbarui {formatWaktuLengkap(d.updated_at)}
                  </p>
                  {d.response_note ? (
                    <div className={`rounded-md p-3 ${d.status === "SELESAI" ? "bg-success-soft text-on-success-soft" : "bg-primary-soft text-on-primary-soft"}`}>
                      <p className="text-label-sm">Tanggapan Dinas Sosial</p>
                      <p className="mt-0.5 text-body-lg">{d.response_note}</p>
                    </div>
                  ) : (
                    <p className="text-body-md text-muted">Laporan sedang diperiksa Dinas Sosial Kota Makassar.</p>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        <SpeakButton text={speech} label="Bacakan status" className={simple ? "min-h-14 text-title-md" : ""} />
        <ButtonLink href={`/warga/sanggah?kode=${s.id}`} variant="secondary" icon="report" size={simple ? "lg" : "md"}>
          {done ? "Belum terima? Ajukan sanggah" : "Ada kendala? Ajukan sanggah"}
        </ButtonLink>
        {!simple && (
          <ButtonLink href={`/warga/asisten?kode=${s.id}`} variant="ghost" icon="chat">
            Tanya asisten
          </ButtonLink>
        )}
      </div>

      {simple ? (
        <details className="rounded-lg border border-border p-3">
          <summary className="min-h-12 content-center text-label-lg">Lihat perjalanan paket</summary>
          <div className="mt-3">
            <CustodyTrail steps={publicTrail(s)} label="Perjalanan paket" />
          </div>
        </details>
      ) : (
        <div>
          <h3 className="mb-3 flex items-center gap-2 text-title-md">
            Perjalanan paket <StatusBadge status={s.status} />
          </h3>
          <CustodyTrail steps={publicTrail(s)} label="Perjalanan paket" />
        </div>
      )}
    </article>
  );
}
