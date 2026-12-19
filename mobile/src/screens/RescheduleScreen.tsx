import React, { useMemo, useState } from "react";
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useNavigation, useRoute, type RouteProp } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import * as ImagePicker from "expo-image-picker";
import { MaterialIcons } from "@expo/vector-icons";
import { useApp } from "../context/AppContext";
import { useLiveLocation } from "../lib/useLiveLocation";
import { canReschedule, formatDateKey, MAX_RESCHEDULE, witaDateKey } from "../lib/domain";
import type { RootStackParamList } from "../navigation";
import type { VisitSession } from "../types";
import { COLORS, RADIUS, SPACING } from "../theme";
import {
  Banner,
  Card,
  EmptyBox,
  PackageCodePill,
  PrimaryButton,
  PriorityBadge,
  SecondaryButton,
} from "../components/UI";

const REASONS = [
  "Rumah kosong",
  "Penerima sedang ke luar kota",
  "Penerima sedang dirawat di rumah sakit",
  "Rumah tidak ditemukan di alamat",
];

const SESSIONS: { value: VisitSession; label: string }[] = [
  { value: "PAGI", label: "Pagi (08.00 sampai 11.00 WITA)" },
  { value: "SIANG", label: "Siang (11.00 sampai 14.00 WITA)" },
  { value: "SORE", label: "Sore (14.00 sampai 17.00 WITA)" },
];

export function RescheduleScreen() {
  const route = useRoute<RouteProp<RootStackParamList, "Reschedule">>();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { user, pkgById, now, reschedule } = useApp();
  const gps = useLiveLocation(true);

  const pkg = pkgById.get(route.params.packageId);
  const dates = useMemo(
    () => Array.from({ length: 7 }, (_, i) => witaDateKey(now + (i + 1) * 86_400_000)),
    [now],
  );

  const [reason, setReason] = useState(REASONS[0]);
  const [date, setDate] = useState(dates[0]);
  const [session, setSession] = useState<VisitSession>("PAGI");
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [photoDataUrl, setPhotoDataUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<{ queued: boolean; attempt: number } | null>(null);

  if (!user || !pkg) {
    return (
      <View style={[styles.screen, { padding: SPACING.lg }]}>
        <EmptyBox
          icon="search-off"
          title="Paket tidak ditemukan"
          body={`Kode ${route.params.packageId} tidak tersedia.`}
        />
      </View>
    );
  }

  const allowed = canReschedule(pkg, user);

  const takePhoto = async (fromCamera: boolean) => {
    setError(null);
    try {
      if (fromCamera) {
        const perm = await ImagePicker.requestCameraPermissionsAsync();
        if (!perm.granted) {
          setError("Izin kamera diperlukan untuk memotret depan rumah.");
          return;
        }
      }
      const res = fromCamera
        ? await ImagePicker.launchCameraAsync({ mediaTypes: ["images"], quality: 0.42, base64: true })
        : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 0.42, base64: true });
      if (res.canceled || !res.assets?.[0]?.base64) return;
      const dataUrl = `data:image/jpeg;base64,${res.assets[0].base64}`;
      if (dataUrl.length > 880_000) {
        setError("Ukuran foto terlalu besar (>650 KB). Ambil ulang.");
        return;
      }
      setPhotoUri(res.assets[0].uri);
      setPhotoDataUrl(dataUrl);
    } catch {
      setError("Kamera gagal dibuka.");
    }
  };

  const onSubmit = async () => {
    if (!photoDataUrl) {
      setError("Ambil foto depan rumah sebagai bukti kunjungan.");
      return;
    }
    setBusy(true);
    setError(null);
    const attempt = pkg.reschedule_count + 1;
    const res = await reschedule(pkg.id, {
      reason,
      date,
      session,
      point: gps.point,
      photo_data_url: photoDataUrl,
    });
    setBusy(false);
    if (res.ok) setDone({ queued: res.queued, attempt });
    else setError(res.reason);
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Card style={{ gap: 6 }}>
        <View style={styles.rowWrap}>
          <PackageCodePill code={pkg.id} large />
          {pkg.priority_reason ? <PriorityBadge reason={pkg.priority_reason} /> : null}
        </View>
        <Text style={styles.title}>{pkg.recipient_masked_name}</Text>
        <Text style={styles.muted}>
          Jadwal ulang ke-{pkg.reschedule_count + 1} dari maksimal {MAX_RESCHEDULE}.
        </Text>
      </Card>

      {done ? (
        <Card style={{ gap: SPACING.md }}>
          <Banner
            tone={done.queued ? "warning" : "success"}
            text={
              done.queued
                ? `Jadwal ulang ke-${done.attempt} disimpan offline dan akan dikirim saat sinyal kembali.`
                : `Jadwal ulang ke-${done.attempt} tersimpan. Kunjungan berikutnya: ${formatDateKey(date)}, sesi ${session.toLowerCase()}.`
            }
          />
          <PrimaryButton
            title="Kembali ke beranda"
            icon="home"
            onPress={() => navigation.popToTop()}
          />
        </Card>
      ) : !allowed.ok ? (
        <Banner tone="danger" text={allowed.reason} />
      ) : (
        <>
          <Card style={{ gap: SPACING.sm }}>
            <Text style={styles.label}>Alasan jadwal ulang</Text>
            {REASONS.map((r) => (
              <Pressable
                key={r}
                onPress={() => setReason(r)}
                style={[styles.choice, reason === r && styles.choiceActive]}
              >
                <MaterialIcons
                  name={reason === r ? "radio-button-checked" : "radio-button-unchecked"}
                  size={20}
                  color={reason === r ? COLORS.primary : COLORS.textMuted}
                />
                <Text style={styles.choiceText}>{r}</Text>
              </Pressable>
            ))}
          </Card>

          <Card style={{ gap: SPACING.sm }}>
            <Text style={styles.label}>Foto depan rumah</Text>
            {photoUri ? <Image source={{ uri: photoUri }} style={styles.preview} /> : null}
            <View style={styles.rowBtns}>
              <SecondaryButton
                title={photoUri ? "Foto ulang" : "Ambil foto kamera"}
                icon="photo-camera"
                onPress={() => void takePhoto(true)}
                style={{ flex: 1 }}
              />
              <SecondaryButton
                title="Galeri"
                icon="photo-library"
                onPress={() => void takePhoto(false)}
              />
            </View>
          </Card>

          <Card style={{ gap: SPACING.sm }}>
            <Text style={styles.label}>Tanggal kunjungan berikutnya</Text>
            <View style={styles.dateGrid}>
              {dates.map((d) => (
                <Pressable
                  key={d}
                  onPress={() => setDate(d)}
                  style={[styles.dateChip, date === d && styles.dateChipActive]}
                >
                  <Text style={[styles.dateChipText, date === d && { color: COLORS.onPrimary }]}>
                    {formatDateKey(d)}
                  </Text>
                </Pressable>
              ))}
            </View>

            <Text style={[styles.label, { marginTop: SPACING.sm }]}>Sesi kunjungan</Text>
            {SESSIONS.map((s) => (
              <Pressable
                key={s.value}
                onPress={() => setSession(s.value)}
                style={[styles.choice, session === s.value && styles.choiceActive]}
              >
                <MaterialIcons
                  name={session === s.value ? "radio-button-checked" : "radio-button-unchecked"}
                  size={20}
                  color={session === s.value ? COLORS.primary : COLORS.textMuted}
                />
                <Text style={styles.choiceText}>{s.label}</Text>
              </Pressable>
            ))}
          </Card>

          {error ? <Banner tone="danger" text={error} /> : null}

          <PrimaryButton
            title={busy ? "Menyimpan..." : "Simpan jadwal ulang"}
            icon="event-repeat"
            onPress={onSubmit}
            loading={busy}
          />
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  content: {
    padding: SPACING.lg,
    gap: SPACING.md,
    paddingBottom: 36,
  },
  rowWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  title: {
    fontSize: 17,
    fontWeight: "700",
    color: COLORS.text,
  },
  muted: {
    fontSize: 13,
    color: COLORS.textMuted,
  },
  label: {
    fontSize: 15,
    fontWeight: "700",
    color: COLORS.text,
  },
  choice: {
    minHeight: 46,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: SPACING.md,
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.sm,
  },
  choiceActive: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primarySoft,
  },
  choiceText: {
    fontSize: 14,
    color: COLORS.text,
    flex: 1,
  },
  preview: {
    width: "100%",
    height: 190,
    borderRadius: RADIUS.md,
  },
  rowBtns: {
    flexDirection: "row",
    gap: SPACING.sm,
  },
  dateGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  dateChip: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surface,
  },
  dateChipActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  dateChipText: {
    fontSize: 13,
    fontWeight: "600",
    color: COLORS.text,
  },
});
