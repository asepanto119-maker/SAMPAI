"use client";

import Link from "next/link";
import { Suspense, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useApp } from "@/lib/app-context";
import { toolResponse, type ChatResponse, type ChatTurn, type ToolCall, type ToolResult } from "@/lib/chat";
import { DEMO_PACKAGE_ID } from "@/lib/seed/generate";
import { SpeakButton } from "@/components/SpeakButton";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { LoadingState } from "@/components/ui/States";

interface Bubble {
  id: number;
  who: "warga" | "asisten";
  text: string;
  source?: "gemini" | "aturan";
  links?: { href: string; label: string }[];
}

export default function AsistenPage() {
  return (
    <Suspense fallback={<LoadingState what="asisten" />}>
      <Asisten />
    </Suspense>
  );
}

function Asisten() {
  const { publicLookup } = useApp();
  const params = useSearchParams();
  const initialCode = params.get("kode");
  const [bubbles, setBubbles] = useState<Bubble[]>([
    { id: 0, who: "asisten", text: `Tabe, saya Asisten SAMPAI. Kirim kode paket Anda (contoh ${DEMO_PACKAGE_ID}) untuk cek posisi bansos, atau tanya cara mengajukan sanggah.` },
  ]);
  const [history, setHistory] = useState<ChatTurn[]>([]);
  const [input, setInput] = useState(initialCode ? `Paket saya ${initialCode} sudah sampai mana?` : "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const nextId = useRef(1);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [bubbles, busy]);

  const runTool = async (c: ToolCall): Promise<ToolResult> => {
    try {
      const results =
        c.name === "cek_status_paket"
          ? await publicLookup({ code: c.args.kode_paket ?? "" })
          : await publicLookup({ last4: (c.args.empat_digit ?? "").replace(/\D/g, "").slice(0, 4), kelurahan: c.args.kelurahan ?? "" });
      return { name: c.name, response: toolResponse(results) };
    } catch (e) {
      return { name: c.name, response: { ditemukan: false, galat: (e as Error).message } };
    }
  };

  const send = async (text: string) => {
    const t = text.trim();
    if (!t || busy) return;
    setInput("");
    setError(null);
    setBubbles((b) => [...b, { id: nextId.current++, who: "warga", text: t }]);
    let h: ChatTurn[] = [...history, { role: "user", text: t }];
    setBusy(true);
    try {
      let codes: string[] = [];
      for (let step = 0; step < 3; step++) {
        const res = await fetch("/api/ai/chat", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ history: h }) });
        if (!res.ok) throw new Error(res.status === 429 ? "Terlalu banyak pertanyaan dalam waktu singkat. Tunggu sebentar." : "Asisten sedang tidak bisa dihubungi.");
        const r = (await res.json()) as ChatResponse;
        if (r.type === "calls") {
          const results = await Promise.all(r.calls.map(runTool));
          codes = results.flatMap((x) => ((x.response.paket as { kode: string }[] | undefined) ?? []).map((p) => p.kode));
          h = [...h, { role: "model_calls", calls: r.calls, raw: r.raw }, { role: "tool", results }];
          continue;
        }
        h = [...h, { role: "model", text: r.text, raw: r.raw }];
        const links = codes.length
          ? [
              { href: `/warga?kode=${codes[0]}`, label: "Lihat perjalanan paket" },
              { href: `/warga/sanggah?kode=${codes[0]}`, label: "Ajukan sanggah" },
            ]
          : /sanggah/i.test(r.text)
            ? [{ href: "/warga/sanggah", label: "Buka formulir sanggah" }]
            : undefined;
        setBubbles((b) => [...b, { id: nextId.current++, who: "asisten", text: r.text, source: r.source, links }]);
        break;
      }
      setHistory(h);
    } catch (e) {
      setError((e as Error).message);
    }
    setBusy(false);
  };

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-display-sm text-navy">Tanya asisten</h1>
        <p className="mt-1 text-body-md text-muted">Asisten hanya membaca paket yang kodenya Anda kirim. Jangan menulis NIK lengkap atau nomor HP.</p>
      </div>

      <div role="log" aria-live="polite" aria-label="Percakapan dengan asisten" className="flex min-h-[320px] flex-col gap-3 rounded-xl border border-border bg-surface p-4">
        {bubbles.map((b) => (
          <div key={b.id} className={`flex flex-col gap-1 ${b.who === "warga" ? "items-end" : "items-start"}`}>
            <p className="text-label-sm text-muted">{b.who === "warga" ? "Anda" : `Asisten${b.source ? (b.source === "gemini" ? " · Gemini" : " · mode tanpa Gemini") : ""}`}</p>
            <div className={`max-w-[85%] rounded-xl px-4 py-3 text-body-lg ${b.who === "warga" ? "rounded-br-sm bg-navy text-on-navy" : "rounded-bl-sm bg-background text-on-surface"}`}>{b.text}</div>
            {b.who === "asisten" && b.id !== 0 && (
              <div className="flex flex-wrap gap-2">
                <SpeakButton text={b.text} />
                {b.links?.map((l) => (
                  <Link key={l.href} href={l.href} className="inline-flex min-h-12 items-center gap-1 rounded-md px-3 text-label-lg text-primary-strong hover:bg-primary-soft">
                    {l.label}
                  </Link>
                ))}
              </div>
            )}
          </div>
        ))}
        {busy && (
          <p role="status" className="text-body-md text-muted">
            Asisten sedang mengecek…
          </p>
        )}
        <div ref={endRef} />
      </div>

      {error && <p role="alert" className="text-body-md text-danger-strong">{error}</p>}

      <div className="flex flex-wrap gap-2" aria-label="Pertanyaan cepat">
        {[`Cek paket ${DEMO_PACKAGE_ID}`, "Bagaimana kalau saya tidak di rumah?", "Paket saya belum sampai"].map((q) => (
          <button key={q} type="button" disabled={busy} onClick={() => send(q)} className="min-h-12 rounded-full border border-border-strong bg-surface px-4 text-label-lg hover:bg-primary-soft disabled:opacity-60">
            {q}
          </button>
        ))}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void send(input);
        }}
        className="flex items-end gap-2"
      >
        <div className="flex-1">
          <label htmlFor="pesan" className="sr-only">
            Tulis pertanyaan
          </label>
          <input
            id="pesan"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            maxLength={500}
            autoComplete="off"
            placeholder="Tulis pertanyaan atau kode paket"
            className="min-h-14 w-full rounded-md border border-border-strong bg-surface px-4 text-body-lg placeholder:text-[#6b7590] hover:border-primary"
          />
        </div>
        <Button type="submit" size="lg" disabled={busy || !input.trim()} aria-label="Kirim pertanyaan">
          <Icon name="send" size={22} />
        </Button>
      </form>
    </div>
  );
}
