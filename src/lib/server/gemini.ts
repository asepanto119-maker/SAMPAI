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

/** Model bisa diatur lewat GEMINI_MODEL; bila tidak tersedia, coba model cadangan. */
const MODELS = [...new Set([process.env.GEMINI_MODEL || "gemini-flash-latest", "gemini-2.5-flash"])];

export async function generate(params: Omit<GenerateContentParameters, "model">): Promise<GenerateContentResponse> {
  let lastErr: unknown = null;
  for (const model of MODELS) {
    try {
      return await ai().models.generateContent({ ...params, model });
    } catch (e) {
      lastErr = e;
      const msg = String((e as Error)?.message ?? e);
      if (!/not found|404|not supported|unsupported/i.test(msg)) throw e;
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
