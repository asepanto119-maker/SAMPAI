// Gemini API (Google AI Studio) sisi server. Kunci tidak pernah dikirim ke peramban.

import { GoogleGenAI, type GenerateContentParameters, type GenerateContentResponse } from "@google/genai";

const KEY = process.env.GEMINI_API_KEY ?? "";
let client: GoogleGenAI | null = null;

export function hasGemini(): boolean {
  return KEY.length > 0;
}

function ai(): GoogleGenAI {
  if (!client) client = new GoogleGenAI({ apiKey: KEY });
  return client;
}

/**
 * Model bisa diatur lewat GEMINI_MODEL; bila tidak tersedia (404), coba model cadangan.
 * Per Des 2026, model 2.5 tidak lagi tersedia untuk akun baru AI Studio.
 */
const MODELS = [...new Set([process.env.GEMINI_MODEL || "gemini-3.5-flash-lite", "gemini-3.5-flash-lite", "gemini-3.1-flash-lite"])];
const TIMEOUT_MS = 20_000;

export async function generate(params: Omit<GenerateContentParameters, "model">): Promise<GenerateContentResponse> {
  let lastErr: unknown = null;
  for (const model of MODELS) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        return await ai().models.generateContent({ ...params, model, config: { ...params.config, abortSignal: AbortSignal.timeout(TIMEOUT_MS) } });
      } catch (e) {
        lastErr = e;
        const msg = String((e as Error)?.message ?? e);
        // Gangguan sementara (kuota per menit, server sibuk, batas waktu): coba sekali lagi
        if (attempt === 0 && /429|RESOURCE_EXHAUSTED|500|502|503|UNAVAILABLE|overloaded|timeout|aborted/i.test(msg)) {
          await new Promise((r) => setTimeout(r, 1_500));
          continue;
        }
        if (/not found|404|no longer available|not supported|unsupported/i.test(msg)) break; // coba model berikutnya
        throw e;
      }
    }
  }
  throw lastErr;
}

/** Ambil JSON dari jawaban model (dengan responseMimeType application/json) */
export function parseJson<T>(text: string | undefined): T | null {
  if (!text) return null;
  try {
    return JSON.parse(text) as T;
  } catch {
    const m = text.match(/\{[\s\S]*\}/);
    if (!m) return null;
    try {
      return JSON.parse(m[0]) as T;
    } catch {
      return null;
    }
  }
}

/** Buang em dash dari teks model agar konsisten dengan aturan bahasa UI */
export function tidy(text: string): string {
  return text.replace(/\s*\u2014\s*/g, ", ").replace(/\s+/g, " ").trim();
}
