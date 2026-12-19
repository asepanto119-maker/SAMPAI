import React, { useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useIsFocused, useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { CameraView, useCameraPermissions } from "expo-camera";
import { MaterialIcons } from "@expo/vector-icons";
import { useApp } from "../context/AppContext";
import { useLiveLocation } from "../lib/useLiveLocation";
import { normalizePackageCode, planHandover } from "../lib/domain";
import type { RootStackParamList } from "../navigation";
import { COLORS, MONO_FONT, RADIUS, SPACING } from "../theme";
import {
  Badge,
  Banner,
  Card,
  PackageCodePill,
  PrimaryButton,
  PriorityBadge,
  SecondaryButton,
  StatusBadge,
} from "../components/UI";

export function ScanScreen() {
  const isFocused = useIsFocused();
  const stackNav = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { user, pkgById, handover } = useApp();
  const loc = useLiveLocation(isFocused);
  const [permission, requestPermission] = useCameraPermissions();

  const [torch, setTorch] = useState(false);
  const [manualInput, setManualInput] = useState("");
  const [scannedCode, setScannedCode] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: "success" | "warning" | "danger"; text: string } | null>(null);

  if (!user) return null;

  const pkg = scannedCode ? pkgById.get(scannedCode) : undefined;
  const plan = pkg ? planHandover(pkg, user) : null;

  const onSelectCode = (raw: string) => {
    const code = normalizePackageCode(raw);
    if (!code) {
      setFeedback({ tone: "danger", text: `Kode "${raw}" tidak sesuai format PKT-XXXX-XX.` });
      return;
    }
    setFeedback(null);
    setScannedCode(code);
    setManualInput(code);
  };

  const onConfirmHandover = async () => {
    if (!pkg || !plan || !plan.ok) return;
    setBusy(true);
    setFeedback(null);
    const res = await handover(pkg.id, loc.point);
    setBusy(false);
    if (res.ok) {
      setFeedback({
        tone: res.queued ? "warning" : "success",
        text: res.queued
          ? `Serah terima ${pkg.id} disimpan di antrean offline dan dikirim saat sinyal kembali.`
          : `${pkg.id} berhasil dicatat: ${plan.plan.route}.`,
      });
      setScannedCode(null);
      setManualInput("");
    } else {
      setFeedback({ tone: "danger", text: res.reason });
    }
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Card style={styles.cameraCard}>
        <View style={styles.cameraHeader}>
          <Text style={styles.cardTitle}>Kamera Scan QR Paket</Text>
          <Pressable
            onPress={() => setTorch((t) => !t)}
            style={styles.torchBtn}
          >
            <MaterialIcons
              name={torch ? "flash-on" : "flash-off"}
              size={20}
              color={torch ? COLORS.primary : COLORS.textMuted}
            />
            <Text style={styles.torchText}>{torch ? "Senter nyala" : "Senter"}</Text>
          </Pressable>
        </View>

        {!permission ? (
          <View style={styles.cameraPlaceholder}>
            <Text style={styles.mutedText}>Memeriksa izin kamera...</Text>
          </View>
        ) : !permission.granted ? (
          <View style={styles.cameraPlaceholder}>
            <MaterialIcons name="photo-camera" size={36} color={COLORS.textMuted} />
            <Text style={styles.mutedText}>
              Izinkan kamera untuk memindai QR paket secara langsung.
            </Text>
            <PrimaryButton
              title="Aktifkan kamera"
              icon="photo-camera"
              onPress={() => void requestPermission()}
              style={{ width: "100%", minHeight: 48 }}
            />
          </View>
        ) : isFocused && !scannedCode ? (
          <View style={styles.cameraFrame}>
            <CameraView
              style={StyleSheet.absoluteFill}
              facing="back"
              enableTorch={torch}
              barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
              onBarcodeScanned={({ data }) => {
                if (data) onSelectCode(data);
              }}
            />
            <View style={styles.scanReticle} pointerEvents="none" />
          </View>
        ) : (
          <View style={styles.cameraPaused}>
            <MaterialIcons name="qr-code-2" size={34} color={COLORS.primary} />
            <Text style={styles.pausedText}>
              {scannedCode ? `Terpindai: ${scannedCode}` : "Kamera dijeda"}
            </Text>
            <SecondaryButton
              title="Scan QR lain"
              icon="qr-code-scanner"
              onPress={() => {
                setScannedCode(null);
                setFeedback(null);
              }}
            />
          </View>
        )}

        <View style={styles.gpsLine}>
          <MaterialIcons
            name={loc.status === "siap" ? "gps-fixed" : "gps-not-fixed"}
            size={16}
            color={loc.status === "siap" ? COLORS.success : COLORS.textMuted}
          />
          <Text style={styles.gpsText}>
            {loc.status === "siap" && loc.point
              ? `GPS aktif: ${loc.point.lat.toFixed(5)}, ${loc.point.lng.toFixed(5)}${loc.point.accuracy_m ? ` (±${loc.point.accuracy_m} m)` : ""}`
              : loc.error || "Mencari sinyal GPS..."}
          </Text>
        </View>
      </Card>

      <Card style={{ gap: SPACING.sm }}>
        <Text style={styles.cardTitle}>Atau ketik kode paket</Text>
        <View style={styles.manualRow}>
          <TextInput
            value={manualInput}
            onChangeText={setManualInput}
            placeholder="PKT-7F3K-21"
            placeholderTextColor={COLORS.textMuted}
            autoCapitalize="characters"
            autoCorrect={false}
            style={styles.manualInput}
            returnKeyType="search"
            onSubmitEditing={() => onSelectCode(manualInput)}
          />
          <SecondaryButton
            title="Cek"
            icon="search"
            onPress={() => onSelectCode(manualInput)}
          />
        </View>
      </Card>

      {feedback ? <Banner tone={feedback.tone} text={feedback.text} /> : null}

      {scannedCode ? (
        pkg ? (
          <Card style={{ gap: SPACING.sm }}>
            <View style={styles.badgeRow}>
              <PackageCodePill code={pkg.id} large />
              <StatusBadge status={pkg.status} />
              {pkg.priority_reason ? <PriorityBadge reason={pkg.priority_reason} /> : null}
            </View>
            <Text style={styles.recipientName}>{pkg.recipient_masked_name}</Text>
            <Text style={styles.mutedText}>
              Kel. {pkg.kelurahan} ({pkg.rt_rw}) · {pkg.item_type}
            </Text>

            {plan && plan.ok ? (
              <>
                <View style={styles.planBox}>
                  <Badge label="Jejak berikutnya" tone="primary" icon="swap-horiz" />
                  <Text style={styles.planRoute}>{plan.plan.route}</Text>
                </View>
                <PrimaryButton
                  title={busy ? "Mencatat..." : plan.plan.action}
                  icon="check-circle"
                  onPress={onConfirmHandover}
                  loading={busy}
                />
              </>
            ) : (
              <>
                <Banner tone="warning" text={plan ? plan.reason : "Tidak ada aksi untuk paket ini."} />
                {user.role === "agen_perlinsos" &&
                pkg.current_holder_uid === user.uid &&
                (pkg.status === "DALAM_PENGANTARAN" ||
                  pkg.status === "DIJADWALKAN_ULANG" ||
                  (pkg.status === "DITERIMA_WARGA" && pkg.has_anomaly)) ? (
                  <PrimaryButton
                    title="Buka halaman Bukti Terima"
                    icon="fact-check"
                    onPress={() => stackNav.navigate("Deliver", { packageId: pkg.id })}
                  />
                ) : null}
              </>
            )}
          </Card>
        ) : (
          <Banner
            tone="danger"
            text={`Kode ${scannedCode} tidak ditemukan di data penyaluran. Tarik layar Beranda ke bawah untuk menyinkronkan data terbaru.`}
          />
        )
      ) : null}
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
    paddingBottom: 32,
  },
  cameraCard: {
    gap: SPACING.md,
  },
  cameraHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: COLORS.text,
  },
  torchBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.background,
  },
  torchText: {
    fontSize: 12,
    fontWeight: "600",
    color: COLORS.text,
  },
  cameraFrame: {
    height: 250,
    borderRadius: RADIUS.md,
    overflow: "hidden",
    backgroundColor: "#000000",
    alignItems: "center",
    justifyContent: "center",
  },
  scanReticle: {
    width: 170,
    height: 170,
    borderWidth: 3,
    borderColor: COLORS.primary,
    borderRadius: RADIUS.md,
  },
  cameraPlaceholder: {
    height: 200,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.background,
    alignItems: "center",
    justifyContent: "center",
    padding: SPACING.lg,
    gap: SPACING.md,
  },
  cameraPaused: {
    height: 160,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.background,
    alignItems: "center",
    justifyContent: "center",
    gap: SPACING.sm,
    padding: SPACING.md,
  },
  pausedText: {
    fontFamily: MONO_FONT,
    fontSize: 15,
    fontWeight: "700",
    color: COLORS.navy,
  },
  gpsLine: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  gpsText: {
    fontFamily: MONO_FONT,
    fontSize: 12,
    color: COLORS.textMuted,
    flex: 1,
  },
  manualRow: {
    flexDirection: "row",
    gap: SPACING.sm,
  },
  manualInput: {
    flex: 1,
    minHeight: 48,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.md,
    fontFamily: MONO_FONT,
    fontSize: 16,
    fontWeight: "700",
    color: COLORS.text,
    backgroundColor: COLORS.surface,
  },
  badgeRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 6,
  },
  recipientName: {
    fontSize: 17,
    fontWeight: "700",
    color: COLORS.text,
  },
  mutedText: {
    fontSize: 14,
    color: COLORS.textMuted,
    textAlign: "left",
  },
  planBox: {
    backgroundColor: COLORS.background,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    gap: 6,
    alignItems: "flex-start",
  },
  planRoute: {
    fontSize: 15,
    fontWeight: "700",
    color: COLORS.navy,
  },
});
