// Mengisi Firestore (paket Spark) dengan ±300 paket simulasi + akun demo per peran.
// Jalankan: npm run seed:firestore           (menambah/menimpa)
//           npm run seed:firestore -- --reset (hapus data simulasi lama dulu)
// Total tulis dicetak di akhir agar tetap jauh di bawah kuota harian Spark (20.000 tulis/hari).

import { config } from "dotenv";
config({ path: ".env.local" });

import { cert, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore, type WriteBatch } from "firebase-admin/firestore";
import { generateSeed } from "../src/lib/seed/generate";
import { DEMO_USERS, demoEmail } from "../src/lib/seed/users";

const FIRESTORE_TOTAL = 300;
const COLLECTIONS = ["packages", "handover_logs", "anomalies", "disputes", "access_logs", "proof_photos", "dispute_photos"];

function fail(msg: string): never {
  console.error(`\n${msg}\n`);
  process.exit(1);
}

const raw = process.env.FIREBASE_SERVICE_ACCOUNT_KEY ?? "";
if (!raw) fail("FIREBASE_SERVICE_ACCOUNT_KEY belum diisi di .env.local.");
const salt = process.env.LOOKUP_SALT ?? "";
if (salt.length < 16) fail("LOOKUP_SALT minimal 16 karakter acak.");
const password = process.env.NEXT_PUBLIC_DEMO_PASSWORD ?? "";
if (password.length < 8) fail("NEXT_PUBLIC_DEMO_PASSWORD minimal 8 karakter.");

const sa = JSON.parse(raw.trim().startsWith("{") ? raw : Buffer.from(raw, "base64").toString("utf8"));
const app = initializeApp({ credential: cert(sa), projectId: sa.project_id });
const db = getFirestore(app);
const auth = getAuth(app);

let writes = 0;

async function commitAll(ops: ((b: WriteBatch) => void)[]) {
  for (let i = 0; i < ops.length; i += 400) {
    const batch = db.batch();
    ops.slice(i, i + 400).forEach((op) => op(batch));
    await batch.commit();
    writes += Math.min(400, ops.length - i);
  }
}

async function main() {
  console.log(`Project: ${sa.project_id}`);

  if (process.argv.includes("--reset")) {
    for (const c of COLLECTIONS) {
      const snap = await db.collection(c).get();
      await commitAll(snap.docs.map((d) => (b: WriteBatch) => b.delete(d.ref)));
      console.log(`Hapus ${snap.size} dokumen di ${c}`);
    }
  }

  // Akun demo per peran (email @sampai.test, uid sama dengan Mode Demo)
  for (const u of DEMO_USERS) {
    const email = demoEmail(u.uid);
    try {
      await auth.getUser(u.uid);
      await auth.updateUser(u.uid, { email, password, displayName: u.name });
    } catch {
      await auth.createUser({ uid: u.uid, email, password, displayName: u.name });
    }
  }
  await commitAll(DEMO_USERS.map((u) => (b: WriteBatch) => b.set(db.collection("users").doc(u.uid), { name: u.name, role: u.role, kelurahan: u.kelurahan })));
  console.log(`${DEMO_USERS.length} akun demo siap (email: <uid dengan titik>@sampai.test)`);

  const data = await generateSeed({ total: FIRESTORE_TOTAL, now: Date.now(), salt });
  await commitAll(data.packages.map((p) => (b: WriteBatch) => b.set(db.collection("packages").doc(p.id), p)));
  await commitAll(data.logs.map((l) => (b: WriteBatch) => b.set(db.collection("handover_logs").doc(l.id), l)));
  await commitAll(data.disputes.map((d) => (b: WriteBatch) => b.set(db.collection("disputes").doc(d.id), d)));

  console.log(`Paket: ${data.packages.length}, log: ${data.logs.length}, sanggah: ${data.disputes.length}`);
  console.log(`Total tulis Firestore: ${writes} (kuota harian Spark: 20.000)`);
}

main().then(
  () => process.exit(0),
  (e) => fail(`Seed gagal: ${(e as Error).message}`),
);
