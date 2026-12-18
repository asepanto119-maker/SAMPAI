"use client";

/* eslint-disable @typescript-eslint/no-explicit-any */
import dynamic from "next/dynamic";
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import type { GeoPoint, Kelurahan, SumberLokasi } from "@/lib/domain/types";
import { formatKoordinat } from "@/lib/domain/format";
import {
  GPS_RAPIKAN_M, MAKASSAR_BOUNDS, SUMBER_LABEL, formatJarak, locationWarnings, round6, warningText, type LocationInput,
} from "@/lib/domain/location";
import { googleLibrary, googleUsable, useGoogleMaps } from "@/lib/google-maps";
import { Button } from "@/components/ui/Button";
import { Field, TextArea, TextInput } from "@/components/ui/Field";
import { Icon } from "@/components/ui/Icon";
import type { CenterPinMapHandle } from "./CenterPinMap";

const CenterPinMap = dynamic(() => import("./CenterPinMap").then((m) => m.CenterPinMap), {
  ssr: false,
  loading: () => <div className="flex h-[300px] items-center justify-center rounded-lg border border-border bg-primary-soft text-body-md text-muted">Memuat peta…</div>,
});

/** Lokasi terkunci dari pemilih. Patokan diisi di kolom terpisah oleh formulir. */
export type PickedLocation = Omit<LocationInput, "patokan" | "dikonfirmasi"> & {
  /** Nama kelurahan yang peringatannya sudah dikonfirmasi petugas (null bila belum/tidak perlu) */
  dikonfirmasi_untuk: string | null;
};

type Draft = { point: GeoPoint; alamat: string; sumber: SumberLokasi; akurasi: number | null; touched: boolean };

const fallbackAlamat = (p: GeoPoint) => `Lokasi dipilih: ${round6(p.lat)}, ${round6(p.lng)}`;

/**
 * Pemilih lokasi rumah penerima ala aplikasi pesan antar: pin tetap di tengah, peta yang digeser.
 * Bisa dipakai penuh tanpa menyentuh peta (GPS + kolom alamat), dan peta bisa digeser dengan keyboard.
 */
export function LocationPicker({
  kelurahan,
  value,
  onChange,
  patokan,
  error,
}: {
  kelurahan: Kelurahan;
  value: PickedLocation | null;
  onChange(v: PickedLocation | null): void;
  patokan: string;
  error?: string | null;
}) {
  const mapRef = useRef<CenterPinMapHandle>(null);
  const [draft, setDraft] = useState<Draft>(() =>
    value
      ? { point: { lat: value.lat, lng: value.lng }, alamat: value.alamat_teks, sumber: value.sumber_lokasi, akurasi: value.akurasi_meter, touched: true }
      : { point: kelurahan.office, alamat: fallbackAlamat(kelurahan.office), sumber: "geser_peta", akurasi: null, touched: false },
  );
  const [gps, setGps] = useState<{ state: "idle" | "mencari" | "gagal"; msg: string | null }>({ state: "idle", msg: null });
  const [announce, setAnnounce] = useState("");
  const [confirming, setConfirming] = useState(false);
  const geocodeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const geocodeSeq = useRef(0);
  const locked = value !== null;
  const google = useGoogleMaps();
  // Fokus keyboard dipindah ke bagian yang baru muncul agar tidak jatuh ke awal halaman.
  const summaryRef = useRef<HTMLElement>(null);
  const confirmRef = useRef<HTMLDivElement>(null);
  const gpsBtnRef = useRef<HTMLButtonElement>(null);
  const focusNext = useRef<"summary" | "confirm" | "gps" | null>(null);
  useEffect(() => {
    const target = focusNext.current;
    focusNext.current = null;
    if (target === "summary") summaryRef.current?.focus();
    else if (target === "confirm") confirmRef.current?.focus();
    else if (target === "gps") gpsBtnRef.current?.focus();
  }, [locked, confirming]);
  const ids = { bantuan: useId() };

  // Kelurahan diganti sebelum lokasi dikunci: peta pindah ke pusat kelurahan baru.
  const prevKel = useRef(kelurahan.name);
  useEffect(() => {
    if (prevKel.current === kelurahan.name) return;
    prevKel.current = kelurahan.name;
    if (!locked && !draft.touched) {
      mapRef.current?.setView(kelurahan.office, 16);
      setDraft({ point: kelurahan.office, alamat: fallbackAlamat(kelurahan.office), sumber: "geser_peta", akurasi: null, touched: false });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kelurahan.name]);

  /** Reverse geocoding hanya saat peta berhenti (jeda 600 ms) agar hemat kuota */
  const resolveAddress = useCallback((p: GeoPoint) => {
    if (geocodeTimer.current) clearTimeout(geocodeTimer.current);
    const seq = ++geocodeSeq.current;
    if (!googleUsable()) {
      const text = fallbackAlamat(p);
      setDraft((d) => ({ ...d, alamat: text }));
      setAnnounce(`Pin dipindah. ${text}.`);
      return;
    }
    geocodeTimer.current = setTimeout(async () => {
      let text = fallbackAlamat(p);
      try {
        const { Geocoder } = await googleLibrary("geocoding");
        const r = await new Geocoder().geocode({ location: p, language: "id" });
        text = r.results?.[0]?.formatted_address ?? text;
      } catch {
        /* tetap memakai teks koordinat */
      }
      if (seq !== geocodeSeq.current) return;
      setDraft((d) => ({ ...d, alamat: text }));
      setAnnounce(`Pin dipindah. Alamat: ${text}.`);
    }, 600);
  }, []);

  useEffect(() => () => {
    if (geocodeTimer.current) clearTimeout(geocodeTimer.current);
  }, []);

  const onIdle = useCallback(
    (p: GeoPoint, byUser: boolean) => {
      if (locked) return;
      setConfirming(false);
      setDraft((d) => ({
        ...d,
        point: p,
        touched: true,
        // Geseran petugas mengganti sumber; perpindahan dari GPS/pencarian mempertahankannya.
        sumber: byUser ? "geser_peta" : d.sumber,
        akurasi: byUser ? null : d.akurasi,
      }));
      resolveAddress(p);
    },
    [locked, resolveAddress],
  );

  const moveTo = (p: GeoPoint, sumber: SumberLokasi, akurasi: number | null, zoom = 18) => {
    setDraft((d) => ({ ...d, point: p, sumber, akurasi, touched: true }));
    setConfirming(false);
    mapRef.current?.setView(p, zoom);
    resolveAddress(p);
  };

  const useMyLocation = () => {
    if (!window.isSecureContext || !("geolocation" in navigator)) {
      setGps({ state: "gagal", msg: "GPS hanya bisa dipakai lewat alamat aman (https). Geser peta atau ketik alamat." });
      return;
    }
    setGps({ state: "mencari", msg: null });
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const acc = Math.round(pos.coords.accuracy);
        moveTo({ lat: pos.coords.latitude, lng: pos.coords.longitude }, "gps", acc);
        setGps({ state: "idle", msg: null });
        setAnnounce(`Lokasi GPS ditemukan, akurasi sekitar ${formatJarak(acc)}.${acc > GPS_RAPIKAN_M ? " Rapikan posisi pin." : ""}`);
      },
      (err) =>
        setGps({
          state: "gagal",
          msg: err.code === err.PERMISSION_DENIED ? "Izin lokasi ditolak. Izinkan lokasi di pengaturan peramban, atau geser peta." : "GPS belum mendapat sinyal. Coba lagi di tempat terbuka, atau geser peta.",
        }),
      { enableHighAccuracy: true, timeout: 12_000, maximumAge: 0 },
    );
  };

  const warnings = useMemo(() => locationWarnings(locked && value ? value : draft.point, kelurahan), [locked, value, draft.point, kelurahan]);
  const needsConfirm = warnings.length > 0 && value?.dikonfirmasi_untuk !== kelurahan.name;

  const commit = (confirmed: boolean) => {
    const p = draft.point;
    const v: PickedLocation = {
      lat: round6(p.lat),
      lng: round6(p.lng),
      alamat_teks: draft.alamat.trim() || fallbackAlamat(p),
      sumber_lokasi: draft.sumber,
      akurasi_meter: draft.sumber === "gps" ? draft.akurasi : null,
      dikonfirmasi_untuk: confirmed ? kelurahan.name : null,
    };
    focusNext.current = "summary";
    onChange(v);
    setConfirming(false);
    setAnnounce("Lokasi rumah disimpan dan pin dikunci.");
  };

  const save = () => {
    if (warnings.length && !confirming) {
      focusNext.current = "confirm";
      setConfirming(true);
      setAnnounce(`Perlu konfirmasi. ${warnings.map(warningText).join(" ")}`);
      return;
    }
    commit(warnings.length > 0);
  };

  const unlock = () => {
    focusNext.current = "gps";
    onChange(null);
    setAnnounce("Pin dibuka. Geser peta untuk merapikan lokasi.");
  };

  const accuracyCircle = useMemo(
    () => (!locked && draft.sumber === "gps" && draft.akurasi ? { center: draft.point, radius: draft.akurasi } : null),
    [locked, draft.sumber, draft.akurasi, draft.point],
  );

  return (
    <fieldset className="flex flex-col gap-3" aria-describedby={ids.bantuan}>
      <legend className="text-label-lg">Lokasi rumah penerima</legend>
      <p id={ids.bantuan} className="text-body-md text-muted">
        Geser peta sampai pin merah tepat di atas rumah. Bisa juga memakai GPS{google ? ", mencari alamat," : ""} atau tombol panah saat peta aktif (+ dan − untuk memperbesar).
      </p>

      {!locked && (
        <div className="flex flex-col gap-2">
          {google && <PlaceSearch onPick={(p, text) => { moveTo(p, "pencarian", null); setDraft((d) => ({ ...d, alamat: text })); }} />}
          <Button ref={gpsBtnRef} type="button" variant="secondary" icon="my_location" onClick={useMyLocation} disabled={gps.state === "mencari"}>
            {gps.state === "mencari" ? "Mencari lokasi…" : "Gunakan lokasi saya"}
          </Button>
          {gps.msg && <p role="alert" className="text-body-md text-danger-strong">{gps.msg}</p>}
        </div>
      )}

      <CenterPinMap
        ref={mapRef}
        initial={draft.point}
        onIdle={onIdle}
        locked={locked}
        accuracy={accuracyCircle}
        label={locked ? "Peta lokasi rumah (terkunci)" : "Peta pemilih lokasi rumah. Geser peta agar pin di tengah berada di atas rumah."}
        className="h-[300px] sm:h-[340px]"
      />

      {!locked && draft.sumber === "gps" && draft.akurasi !== null && (
        <p className={`flex items-start gap-2 rounded-md p-3 text-body-md ${draft.akurasi > GPS_RAPIKAN_M ? "bg-warning-soft text-on-warning-soft" : "bg-success-soft text-on-success-soft"}`}>
          <Icon name="my_location" size={18} className="mt-0.5 shrink-0" />
          {draft.akurasi > GPS_RAPIKAN_M
            ? `Akurasi GPS sekitar ${formatJarak(draft.akurasi)} (lebih dari ${GPS_RAPIKAN_M} m). Geser peta sedikit agar pin tepat di atas rumah.`
            : `Akurasi GPS sekitar ${formatJarak(draft.akurasi)}.`}
        </p>
      )}

      <div aria-live="polite" className="sr-only">{announce}</div>

      {!locked ? (
        <>
          <Field label="Alamat" hint={google ? "Terisi otomatis dari peta. Boleh diperbaiki." : "Tulis nama jalan dan nomor rumah bila diketahui."}>
            {(p) => (
              <TextArea
                {...p}
                rows={2}
                value={draft.alamat}
                onChange={(e) => setDraft((d) => ({ ...d, alamat: e.target.value, touched: true }))}
                maxLength={200}
              />
            )}
          </Field>
          {confirming && warnings.length > 0 && (
            <div ref={confirmRef} tabIndex={-1} role="alert" className="flex flex-col gap-3 rounded-lg border border-warning bg-warning-soft p-4 text-on-warning-soft">
              <p className="flex items-start gap-2 text-body-lg">
                <Icon name="warning" size={20} className="mt-0.5 shrink-0" />
                <span>{warnings.map(warningText).join(" ")} Pastikan pin sudah benar.</span>
              </p>
              <div className="grid gap-2 sm:grid-cols-2">
                <Button type="button" variant="secondary" icon="edit_location" onClick={() => { focusNext.current = "gps"; setConfirming(false); }}>Rapikan pin</Button>
                <Button type="button" icon="check" onClick={() => commit(true)}>Ya, lokasi ini benar</Button>
              </div>
            </div>
          )}
          {!confirming && (
            <Button type="button" icon="pin_drop" onClick={save}>
              Simpan lokasi
            </Button>
          )}
        </>
      ) : (
        value && (
          <section ref={summaryRef} tabIndex={-1} aria-label="Ringkasan lokasi rumah" className="flex flex-col gap-2 rounded-lg border border-success bg-success-soft p-4 text-on-success-soft">
            <p className="flex items-center gap-2 text-label-lg">
              <Icon name="check_circle" size={20} /> Lokasi tersimpan
            </p>
            <dl className="grid gap-1.5 text-body-md">
              <div><dt className="inline font-semibold">Alamat: </dt><dd className="inline">{value.alamat_teks}</dd></div>
              <div><dt className="inline font-semibold">Patokan: </dt><dd className="inline">{patokan.trim() || "belum diisi"}</dd></div>
              <div><dt className="inline font-semibold">Koordinat: </dt><dd className="inline font-mono">{formatKoordinat(value.lat, value.lng)}</dd></div>
              <div>
                <dt className="inline font-semibold">Sumber: </dt>
                <dd className="inline">{SUMBER_LABEL[value.sumber_lokasi]}{value.akurasi_meter !== null ? ` (akurasi ±${formatJarak(value.akurasi_meter)})` : ""}</dd>
              </div>
            </dl>
            {needsConfirm && (
              <div className="flex flex-col gap-2 rounded-md bg-warning-soft p-3 text-on-warning-soft">
                <p className="text-body-md">{warnings.map(warningText).join(" ")}</p>
                <Button type="button" variant="secondary" icon="check" onClick={() => onChange({ ...value, dikonfirmasi_untuk: kelurahan.name })}>
                  Ya, lokasi ini benar
                </Button>
              </div>
            )}
            <Button type="button" variant="secondary" icon="edit_location" onClick={unlock}>
              Ubah lokasi
            </Button>
          </section>
        )
      )}
      {error && <p role="alert" className="text-body-md text-danger-strong">{error}</p>}
    </fieldset>
  );
}

/** Pencarian alamat/tempat (Places Autocomplete), dibatasi ke Kota Makassar, memakai session token. */
function PlaceSearch({ onPick }: { onPick(p: GeoPoint, text: string): void }) {
  const [q, setQ] = useState("");
  const [items, setItems] = useState<{ id: string; text: string; pp: any }[]>([]);
  const [active, setActive] = useState(-1);
  const [open, setOpen] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const token = useRef<any>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const listId = useId();
  const inputId = useId();

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const search = (text: string) => {
    setQ(text);
    setActive(-1);
    if (timer.current) clearTimeout(timer.current);
    if (text.trim().length < 3) {
      setItems([]);
      setOpen(false);
      return;
    }
    timer.current = setTimeout(async () => {
      try {
        const { AutocompleteSuggestion, AutocompleteSessionToken } = await googleLibrary("places");
        token.current ??= new AutocompleteSessionToken();
        const { suggestions } = await AutocompleteSuggestion.fetchAutocompleteSuggestions({
          input: text,
          sessionToken: token.current,
          locationRestriction: MAKASSAR_BOUNDS,
          language: "id",
          region: "id",
        });
        const list = (suggestions ?? [])
          .map((s: any) => s.placePrediction)
          .filter(Boolean)
          .slice(0, 5)
          .map((pp: any) => ({ id: pp.placeId, text: pp.text.toString(), pp }));
        setItems(list);
        setOpen(true);
        setMsg(list.length ? null : "Tidak ada hasil di Kota Makassar.");
      } catch {
        setMsg("Pencarian alamat tidak tersedia. Geser peta atau pakai GPS.");
      }
    }, 300);
  };

  const pick = async (i: number) => {
    const it = items[i];
    if (!it) return;
    setOpen(false);
    try {
      const place = it.pp.toPlace();
      await place.fetchFields({ fields: ["location", "formattedAddress"] });
      token.current = null; // sesi selesai setelah satu tempat dipilih
      setQ(it.text);
      onPick({ lat: place.location.lat(), lng: place.location.lng() }, place.formattedAddress ?? it.text);
    } catch {
      setMsg("Lokasi tempat itu tidak bisa dimuat. Coba hasil lain.");
    }
  };

  return (
    <div className="relative">
      <label htmlFor={inputId} className="text-label-lg">Cari alamat atau tempat</label>
      <TextInput
        id={inputId}
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
        value={q}
        placeholder="Mis. Masjid Nurul Huda Mangasa"
        autoComplete="off"
        onChange={(e) => search(e.target.value)}
        onKeyDown={(e) => {
          if (!open || !items.length) return;
          if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => (a + 1) % items.length); }
          else if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => (a <= 0 ? items.length - 1 : a - 1)); }
          else if (e.key === "Enter" && active >= 0) { e.preventDefault(); void pick(active); }
          else if (e.key === "Escape") setOpen(false);
        }}
        className="mt-1"
      />
      {open && items.length > 0 && (
        <ul id={listId} role="listbox" aria-label="Hasil pencarian alamat" className="absolute inset-x-0 z-[600] mt-1 overflow-hidden rounded-md border border-border bg-surface shadow-lg">
          {items.map((it, i) => (
            <li
              key={it.id}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              onMouseDown={(e) => { e.preventDefault(); void pick(i); }}
              className={`flex min-h-12 cursor-pointer items-center gap-2 px-3 text-body-md ${i === active ? "bg-primary-soft" : "hover:bg-primary-soft"}`}
            >
              <Icon name="location_on" size={18} className="shrink-0 text-primary" /> {it.text}
            </li>
          ))}
        </ul>
      )}
      {msg && <p className="mt-1 text-body-md text-muted" role="status">{msg}</p>}
    </div>
  );
}
