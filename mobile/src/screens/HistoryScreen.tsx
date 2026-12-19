import React, { useState } from "react";
import {
  Alert,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useApp } from "../context/AppContext";
import { formatWita, ROLE_LABEL, STAGE_LABEL, STATUS_LABEL } from "../lib/domain";
import { COLORS, MONO_FONT, SPACING } from "../theme";
import {
  Badge,
  Banner,
  Card,
  EmptyBox,
  PackageCodePill,
  SecondaryButton,
  SectionTitle,
} from "../components/UI";

export function HistoryScreen() {
  const { user, serverUrl, snapshot, queue, lastSyncedAt, syncing, syncNow, flushQueue, logout } = useApp();
  const [flushing, setFlushing] = useState(false);
  const [flushMsg, setFlushMsg] = useState<string | null>(null);

  if (!user) return null;

  const myLogs = [...snapshot.logs].reverse().slice(0, 60);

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
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={syncing}
          onRefresh={() => void syncNow(false)}
          tintColor={COLORS.primary}
        />
      }
    >
      <Card style={{ gap: SPACING.sm }}>
        <Text style={styles.name}>{user.name}</Text>
        <Text style={styles.muted}>
          {ROLE_LABEL[user.role]}
          {user.kelurahan ? ` · Kel. ${user.kelurahan}` : ""}
        </Text>
        <Text style={styles.mono}>Server: {serverUrl}</Text>
        <Text style={styles.mutedSmall}>
          Sinkron terakhir: {lastSyncedAt ? formatWita(lastSyncedAt) : "Belum pernah"}
        </Text>
        <View style={styles.btnRow}>
          <SecondaryButton
            title={syncing ? "Menyinkronkan..." : "Sinkron sekarang"}
            icon="sync"
            onPress={() => void syncNow(false)}
            disabled={syncing}
            style={{ flex: 1 }}
          />
          <SecondaryButton
            title="Keluar"
            icon="logout"
            onPress={confirmLogout}
          />
        </View>
      </Card>

      {queue.length > 0 ? (
        <Card style={{ gap: SPACING.sm, borderColor: COLORS.warning }}>
          <SectionTitle
            title="Antrean offline"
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
            onPress={() => void onFlush()}
            disabled={flushing}
          />
          {flushMsg ? <Banner tone="info" text={flushMsg} /> : null}
        </Card>
      ) : null}

      <SectionTitle
        title="Riwayat serah terima Anda"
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
        <Card style={{ padding: 0 }}>
          {myLogs.map((l, idx) => (
            <View key={l.id} style={[styles.logRow, idx > 0 && styles.divider]}>
              <View style={styles.logTop}>
                <PackageCodePill code={l.package_id} />
                <Badge label={STATUS_LABEL[l.status_after]} tone={l.status_after === "DITERIMA_WARGA" ? "success" : "primary"} />
              </View>
              <Text style={styles.logRoute}>
                {STAGE_LABEL[l.from_stage]} {"->"} {STAGE_LABEL[l.to_stage]}
              </Text>
              {l.note ? <Text style={styles.mutedSmall}>{l.note}</Text> : null}
              <Text style={styles.timeText}>{formatWita(l.timestamp)}</Text>
            </View>
          ))}
        </Card>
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
  name: {
    fontSize: 18,
    fontWeight: "700",
    color: COLORS.text,
  },
  muted: {
    fontSize: 14,
    color: COLORS.textMuted,
  },
  mutedSmall: {
    fontSize: 12,
    color: COLORS.textMuted,
  },
  mono: {
    fontFamily: MONO_FONT,
    fontSize: 12,
    color: COLORS.navy,
  },
  btnRow: {
    flexDirection: "row",
    gap: SPACING.sm,
    marginTop: 4,
  },
  queueRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.sm,
  },
  logRow: {
    padding: SPACING.md,
    gap: 4,
  },
  divider: {
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  logTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: SPACING.sm,
  },
  logRoute: {
    fontSize: 14,
    fontWeight: "600",
    color: COLORS.text,
  },
  timeText: {
    fontFamily: MONO_FONT,
    fontSize: 12,
    color: COLORS.textMuted,
  },
});
