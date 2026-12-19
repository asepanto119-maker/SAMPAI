import React, { useMemo, useState } from "react";
import {
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useNavigation } from "@react-navigation/native";
import type { BottomTabNavigationProp } from "@react-navigation/bottom-tabs";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { MaterialIcons } from "@expo/vector-icons";
import { useApp } from "../context/AppContext";
import { formatWita, ROLE_LABEL, STAGE_LABEL, STATUS_LABEL, witaDateKey } from "../lib/domain";
import type { MainTabParamList } from "../navigation";
import { COLORS, MONO_FONT, RADIUS, SHADOWS, SPACING } from "../theme";
import { FLOATING_BAR_CLEARANCE } from "../components/FloatingTabBar";
import {
  Badge,
  Banner,
  Card,
  EmptyBox,
  HeroBackdrop,
  IconSquare,
  PackageCodePill,
  ProgressBar,
  SecondaryButton,
  SectionTitle,
} from "../components/UI";

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "P";
  if (parts.length === 1) return parts[0].slice(0, 1).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export function HistoryScreen() {
  const insets = useSafeAreaInsets();
  const tabNav = useNavigation<BottomTabNavigationProp<MainTabParamList>>();
  const {
    user,
    serverUrl,
    snapshot,
    queue,
    lastSyncedAt,
    syncing,
    now,
    syncNow,
    flushQueue,
    logout,
  } = useApp();
  const [flushing, setFlushing] = useState(false);
  const [flushMsg, setFlushMsg] = useState<string | null>(null);

  const today = witaDateKey(now);

  const stats = useMemo(() => {
    if (!user) return { doneToday: 0, totalTarget: 0, totalLogs: 0 };
    const totalLogs = snapshot.logs.length;
    if (user.role === "agen_perlinsos") {
      const mine = snapshot.packages.filter((p) => p.current_holder_uid === user.uid);
      const doneToday = mine.filter(
        (p) =>
          p.status === "DITERIMA_WARGA" &&
          !p.has_anomaly &&
          witaDateKey(p.delivery_proof?.timestamp ?? 0) === today,
      ).length;
      const active = mine.filter(
        (p) =>
          p.status === "DALAM_PENGANTARAN" ||
          p.status === "DIJADWALKAN_ULANG" ||
          (p.status === "DITERIMA_WARGA" && p.has_anomaly),
      ).length;
      return { doneToday, totalTarget: doneToday + active, totalLogs };
    }
    const todayLogs = snapshot.logs.filter((l) => witaDateKey(l.timestamp) === today).length;
    return { doneToday: todayLogs, totalTarget: Math.max(todayLogs, 1), totalLogs };
  }, [snapshot.logs, snapshot.packages, today, user]);

  if (!user) return null;

  const myLogs = [...snapshot.logs].reverse().slice(0, 60);
  const hostLabel = serverUrl.replace(/^https?:\/\//, "");

  const onFlush = async () => {
    setFlushing(true);
    setFlushMsg(null);
    const res = await flushQueue();
    setFlushing(false);
    setFlushMsg(
      res.sent > 0
        ? `${res.sent} aksi berhasil dikirim ke server.${res.failed ? ` ${res.failed} belum terkirim.` : ""}`
        : "Belum ada aksi yang berhasil dikirim. Pastikan koneksi stabil.",
    );
  };

  const confirmLogout = () => {
    Alert.alert("Keluar akun", "Yakin ingin keluar dari akun petugas ini?", [
      { text: "Batal", style: "cancel" },
      { text: "Keluar", style: "destructive", onPress: () => void logout() },
    ]);
  };

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 12) + FLOATING_BAR_CLEARANCE }}
      refreshControl={
        <RefreshControl
          refreshing={syncing}
          onRefresh={() => void syncNow(false)}
          tintColor={COLORS.onNavy}
          colors={[COLORS.primary]}
        />
      }
    >
      {/* Hero Profil Melengkung (mengikuti pola Explorer Profile pada referensi) */}
      <HeroBackdrop topInset={insets.top} bottomPadding={26}>
        <View style={styles.heroTopBar}>
          <Text style={styles.heroPageTitle}>Profil Petugas</Text>
          <Pressable
            onPress={() => tabNav.navigate("Scan")}
            style={({ pressed }) => [styles.heroWhitePill, pressed && { opacity: 0.9 }]}
          >
            <MaterialIcons name="qr-code-scanner" size={17} color={COLORS.primary} />
            <Text style={styles.heroWhitePillText}>Scan QR</Text>
          </Pressable>
        </View>

        <View style={styles.profileIdentityRow}>
          <View style={styles.bigAvatar}>
            <Text style={styles.bigAvatarText}>{getInitials(user.name)}</Text>
          </View>
          <View style={{ flex: 1, gap: 6 }}>
            <Text style={styles.profileName} numberOfLines={2}>
              {user.name}
            </Text>
            <View style={styles.rolePill}>
              <Text style={styles.rolePillText} numberOfLines={1}>
                {ROLE_LABEL[user.role]}
                {user.kelurahan ? ` · Kel. ${user.kelurahan}` : ""}
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.heroProgressWrap}>
          <View style={styles.heroProgressLabels}>
            <Text style={styles.heroProgressTitle}>Capaian Hari Ini</Text>
            <Text style={styles.heroProgressMono}>
              {stats.doneToday} / {stats.totalTarget} PAKET
            </Text>
          </View>
          <ProgressBar
            ratio={stats.totalTarget > 0 ? stats.doneToday / stats.totalTarget : 0}
            trackColor="rgba(255,255,255,0.22)"
            fillColor={COLORS.warning}
            height={10}
            showDot
          />
        </View>
      </HeroBackdrop>

      <View style={styles.body}>
        {/* 2 Kartu KPI Berdampingan */}
        <View style={styles.kpiRow}>
          <Card style={styles.kpiCard}>
            <IconSquare
              icon="fact-check"
              bg={COLORS.warningSoft}
              color={COLORS.onWarningSoft}
              size={44}
            />
            <Text style={styles.kpiVal}>{stats.totalLogs} Catatan</Text>
            <Text style={styles.kpiSub}>Total Serah Terima</Text>
          </Card>

          <Card style={styles.kpiCard}>
            <IconSquare
              icon="check-circle"
              bg={COLORS.primarySoft}
              color={COLORS.primary}
              size={44}
            />
            <Text style={styles.kpiVal}>
              {stats.doneToday}/{stats.totalTarget} Selesai
            </Text>
            <Text style={styles.kpiSub}>Progres Hari Ini</Text>
          </Card>
        </View>

        {/* Deretan Kartu Status & Aksi Cepat (mengikuti pola Earned Badges referensi) */}
        <View style={styles.section}>
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionTitle}>Status & Aksi Cepat</Text>
            <Text style={styles.sectionRight}>
              {lastSyncedAt ? formatWita(lastSyncedAt).split(", ")[1] : "Belum sinkron"}
            </Text>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.tileRow}
            style={{ marginHorizontal: -SPACING.lg }}
          >
            <Pressable
              onPress={() => void syncNow(false)}
              disabled={syncing}
              style={({ pressed }) => [
                styles.quickTile,
                SHADOWS.card,
                pressed && { opacity: 0.9 },
              ]}
            >
              <IconSquare
                icon="sync"
                bg={COLORS.primaryTint}
                color={COLORS.primary}
                size={48}
              />
              <Text style={styles.tileTitle} numberOfLines={1}>
                {syncing ? "Sinkron..." : "Sinkronkan"}
              </Text>
              <Text style={styles.tileSub} numberOfLines={1}>
                {hostLabel}
              </Text>
            </Pressable>

            <Pressable
              onPress={() => (queue.length > 0 ? void onFlush() : void syncNow(false))}
              style={({ pressed }) => [
                styles.quickTile,
                SHADOWS.card,
                pressed && { opacity: 0.9 },
              ]}
            >
              <IconSquare
                icon={queue.length > 0 ? "cloud-upload" : "cloud-done"}
                bg={queue.length > 0 ? COLORS.warningSoft : COLORS.successSoft}
                color={queue.length > 0 ? COLORS.onWarningSoft : COLORS.success}
                size={48}
              />
              <Text style={styles.tileTitle} numberOfLines={1}>
                {queue.length > 0 ? `${queue.length} Antrean` : "Tersinkron"}
              </Text>
              <Text style={styles.tileSub} numberOfLines={1}>
                {queue.length > 0 ? "Ketuk kirim" : "Online siap"}
              </Text>
            </Pressable>

            <Pressable
              onPress={confirmLogout}
              style={({ pressed }) => [
                styles.quickTile,
                SHADOWS.card,
                pressed && { opacity: 0.9 },
              ]}
            >
              <IconSquare
                icon="logout"
                bg={COLORS.dangerSoft}
                color={COLORS.dangerStrong}
                size={48}
              />
              <Text style={styles.tileTitle} numberOfLines={1}>
                Keluar Akun
              </Text>
              <Text style={styles.tileSub} numberOfLines={1}>
                Ganti petugas
              </Text>
            </Pressable>
          </ScrollView>
        </View>

        {queue.length > 0 ? (
          <Card style={{ gap: SPACING.sm, borderColor: COLORS.warning }}>
            <SectionTitle
              title="Antrean Offline"
              count={queue.length}
              subtitle="Tersimpan di HP dan dikirim saat sinyal tersedia."
            />
            {queue.map((q) => (
              <View key={q.id} style={styles.queueRow}>
                <PackageCodePill code={q.action.package_id} />
                <Text style={styles.muted}>
                  {q.action.kind.toUpperCase()} · {formatWita(q.created_at)}
                </Text>
              </View>
            ))}
            <SecondaryButton
              title={flushing ? "Mengirim antrean..." : "Kirim antrean sekarang"}
              icon="cloud-upload"
              compact
              onPress={() => void onFlush()}
              disabled={flushing}
            />
            {flushMsg ? <Banner tone="info" text={flushMsg} /> : null}
          </Card>
        ) : null}

        {/* Riwayat Serah Terima */}
        <View style={styles.section}>
          <SectionTitle
            title="Riwayat Serah Terima"
            count={snapshot.logs.length}
            subtitle="Menampilkan hingga 60 catatan terbaru."
          />

          {myLogs.length === 0 ? (
            <EmptyBox
              icon="history"
              title="Belum ada riwayat"
              body="Setiap pindaian QR, bukti terima, dan jadwal ulang yang Anda catat akan muncul di sini."
            />
          ) : (
            <View style={{ gap: SPACING.sm }}>
              {myLogs.map((l) => {
                const isDone = l.status_after === "DITERIMA_WARGA";
                return (
                  <Card key={l.id} style={styles.logCard}>
                    <View style={styles.logTop}>
                      <PackageCodePill code={l.package_id} />
                      <Badge
                        label={STATUS_LABEL[l.status_after]}
                        tone={isDone ? "success" : "primary"}
                      />
                    </View>
                    <Text style={styles.logRoute}>
                      {STAGE_LABEL[l.from_stage]} {"->"} {STAGE_LABEL[l.to_stage]}
                    </Text>
                    {l.note ? <Text style={styles.mutedSmall}>{l.note}</Text> : null}
                    <Text style={styles.timeText}>{formatWita(l.timestamp)}</Text>
                  </Card>
                );
              })}
            </View>
          )}
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  heroTopBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: SPACING.sm,
  },
  heroPageTitle: {
    fontSize: 21,
    fontWeight: "800",
    color: COLORS.onNavy,
    letterSpacing: -0.2,
  },
  heroWhitePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: COLORS.surface,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: RADIUS.full,
  },
  heroWhitePillText: {
    fontSize: 13,
    fontWeight: "800",
    color: COLORS.navy,
  },
  profileIdentityRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.md,
    marginTop: SPACING.lg,
  },
  bigAvatar: {
    width: 66,
    height: 66,
    borderRadius: 33,
    backgroundColor: COLORS.primarySoft,
    borderWidth: 3,
    borderColor: "rgba(255,255,255,0.45)",
    alignItems: "center",
    justifyContent: "center",
  },
  bigAvatarText: {
    fontSize: 22,
    fontWeight: "800",
    color: COLORS.navy,
  },
  profileName: {
    fontSize: 22,
    fontWeight: "800",
    color: COLORS.onNavy,
    letterSpacing: -0.3,
  },
  rolePill: {
    alignSelf: "flex-start",
    backgroundColor: "rgba(255,255,255,0.18)",
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: RADIUS.full,
  },
  rolePillText: {
    color: COLORS.onNavy,
    fontSize: 12,
    fontWeight: "700",
  },
  heroProgressWrap: {
    marginTop: SPACING.xl,
    gap: 8,
  },
  heroProgressLabels: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  heroProgressTitle: {
    fontSize: 13,
    fontWeight: "600",
    color: COLORS.onNavyMuted,
  },
  heroProgressMono: {
    fontFamily: MONO_FONT,
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.onNavy,
  },
  body: {
    padding: SPACING.lg,
    gap: SPACING.lg,
  },
  kpiRow: {
    flexDirection: "row",
    gap: SPACING.md,
  },
  kpiCard: {
    flex: 1,
    borderRadius: RADIUS.xl,
    padding: SPACING.lg,
    gap: 10,
  },
  kpiVal: {
    fontSize: 19,
    fontWeight: "800",
    color: COLORS.navy,
    marginTop: 4,
  },
  kpiSub: {
    fontSize: 13,
    color: COLORS.textMuted,
    fontWeight: "500",
  },
  section: {
    gap: SPACING.md,
  },
  sectionHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  sectionTitle: {
    fontSize: 19,
    fontWeight: "800",
    color: COLORS.navy,
  },
  sectionRight: {
    fontSize: 13,
    fontWeight: "600",
    color: COLORS.textMuted,
  },
  tileRow: {
    paddingHorizontal: SPACING.lg,
    paddingVertical: 4,
    gap: SPACING.md,
  },
  quickTile: {
    width: 126,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.md,
    alignItems: "center",
    gap: 8,
  },
  tileTitle: {
    fontSize: 13,
    fontWeight: "800",
    color: COLORS.navy,
    textAlign: "center",
  },
  tileSub: {
    fontSize: 11,
    color: COLORS.textMuted,
    textAlign: "center",
  },
  queueRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.sm,
  },
  logCard: {
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
    gap: 6,
  },
  logTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: SPACING.sm,
  },
  logRoute: {
    fontSize: 14,
    fontWeight: "700",
    color: COLORS.navy,
  },
  muted: {
    fontSize: 13,
    color: COLORS.textMuted,
  },
  mutedSmall: {
    fontSize: 12,
    color: COLORS.textMuted,
  },
  timeText: {
    fontFamily: MONO_FONT,
    fontSize: 11,
    color: COLORS.textMuted,
  },
});
