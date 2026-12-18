import { config } from "dotenv";
import { GoogleGenAI } from "@google/genai";
config({ path: ".env.local", quiet: true });
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY ?? "" });
const names = [];
for await (const m of await ai.models.list({ config: { pageSize: 100 } })) {
  if ((m.supportedActions ?? []).includes("generateContent") && /flash|pro/.test(m.name ?? "")) names.push(m.name.replace("models/", ""));
}
console.log(names.join("\n"));
for (const model of ["gemini-3.5-flash-lite", "gemini-3.5-flash", "gemini-3-flash-preview"]) {
  try {
    const r = await ai.models.generateContent({ model, contents: "Jawab satu kata: halo" });
    console.log("OK", model, "->", (r.text ?? "").trim().slice(0, 30));
  } catch (e) {
    console.log("GAGAL", model, "->", String(e?.message ?? e).slice(0, 160));
  }
}
