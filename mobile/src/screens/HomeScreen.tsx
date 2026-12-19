import React, { useMemo, useState } from "react";
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import type { BottomTabNavigationProp } from "@react-navigation/bottom-tabs";
import { MaterialIcons } from "@expo/vector-icons";
import { useApp } from "../context/AppContext";
import {
  formatDateKey,
  formatDurasi,
  formatWita,
  isDelayed,
  openMapNavigation,
  ROLE_LABEL,
  witaDateKey,
} from "../lib/domain";
import type { MainTabParamList, RootStackParamList } from "../navigation";
import type { Package, RecipientLocation } from "../types";
import { COLORS, RADIUS, SPACING } from "../theme";
import {
  Badge,
  Banner,
  Card,
  EmptyBox,
  PackageCodePill,
  PrimaryButton,
  PriorityBadge,
  SecondaryButton,
  SectionTitle,
  StatusBadge,
} from "../components/UI";

const REVERIFY_PREVIEW_LIMIT = 2;

export function HomeScreen() {
  const { user, snapshot, locById, syncing, syncError, queue, now, syncNow } = useApp();
  const stackNav = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const tabNav = useNavigation<BottomTabNavigationProp<MainTabParamList>>();
  const [showAllReverify, setShowAllReverify] = useState(false);

  const today = witaDateKey(now);

  const agenData = useMemo(() => {
    if (!user || user.role !== "agen_perlinsos") return null;
    const mine = snapshot.packages.filter((p) => p.current_holder_uid === user.uid);
    const reverify = mine
      .filter((p) => p.status === "DITERIMA_WARGA" && p.has_anomaly)
      .sort((a, b) => b.last_updated_at - a.last_updated_at);
    const active = mine
      .filter((p) => p.status === "DALAM_PENGANTARAN")
      .sort((a, b) => {
        if (a.priority_home_delivery !== b.priority_home_delivery) {
          return a.priority_home_delivery ? -1 : 1;
        }
        return a.stage_entered_at - b.stage_entered_at;
      });
    const rescheduled = mine
      .filter((p) => p.status === "DIJADWALKAN_ULANG")
      .sort((a, b) => (a.next_visit?.date ?? "").localeCompare(b.next_visit?.date ?? ""));
    const doneToday = mine.filter(
      (p) =>
        p.status === "DITERIMA_WARGA" &&
        !p.has_anomaly &&
        witaDateKey(p.delivery_proof?.timestamp ?? 0) === today,
    );
    return { reverify, active, rescheduled, doneToday };
  }, [snapshot.packages, today, user]);

  const kelurahanData = useMemo(() => {
    if (!user || user.role !== "petugas_kelurahan") return null;
    const mine = snapshot.packages.filter((p) => p.kelurahan === user.kelurahan);
    const incoming = mine
      .filter((p) => p.status === "KELUAR_GUDANG")
      .sort((a, b) => a.stage_entered_at - b.stage_entered_at);
    const atOffice = mine
      .filter((p) => p.status === "DI_KELURAHAN")
      .sort((a, b) => a.stage_entered_at - b.stage_entered_at);
    const verify = mine.filter((p) => p.needs_verification);
    return { incoming, atOffice, verify };
  }, [snapshot.packages, user]);

  const gudangData = useMemo(() => {
    if (!user || user.role !== "petugas_gudang") return null;
    const waiting = snapshot.packages.filter((p) => p.status === "TERVALIDASI");
    const outToday = snapshot.logs.filter(
      (l) => l.status_after === "KELUAR_GUDANG" && witaDateKey(l.timestamp) === today,
    );
    const byKel = new Map<string, number>();
    for (const p of waiting) byKel.set(p.kelurahan, (byKel.get(p.kelurahan) ?? 0) + 1);
    const kelList = Array.from(byKel.entries()).sort((a, b) => b[1] - a[1]);
    return { waitingCount: waiting.length, outTodayCount: outToday.length, kelList };
  }, [snapshot.logs, snapshot.packages, today, user]);

  if (!user) return null;

  const visibleReverify = agenData
    ? showAllReverify
      ? agenData.reverify
      : agenData.reverify.slice(0, REVERIFY_PREVIEW_LIMIT)
    : [];
  const hiddenReverifyCount = agenData
    ? Math.max(0, agenData.reverify.length - visibleReverify.length)
    : 0;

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
      <Card>
        <View style={styles.headerRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.greeting}>{user.name}</Text>
            <Text style={styles.roleLine}>
              {ROLE_LABEL[user.role]}
              {user.kelurahan ? ` · Kel. ${user.kelurahan}` : ""}
            </Text>
          </View>
          <Badge label={syncing ? "Sinkron..." : "Aktif"} tone={syncing ? "primary" : "success"} />
        </View>

        {agenData ? (
          <View style={styles.statGrid}>
            <StatBox value={agenData.active.length} label="Diantar" />
            <StatBox value={agenData.doneToday.length} label="Selesai hari ini" tone="success" />
            <StatBox
              value={agenData.reverify.length}
              label="Verifikasi ulang"
              tone={agenData.reverify.length > 0 ? "danger" : "default"}
            />
          </View>
        ) : null}

        {kelurahanData ? (
          <View style={styles.statGrid}>
            <StatBox value={kelurahanData.incoming.length} label="Dari gudang" />
            <StatBox value={kelurahanData.atOffice.length} label="Di kelurahan" />
            <StatBox
              value={kelurahanData.verify.length}
              label="Perlu verifikasi"
              tone={kelurahanData.verify.length > 0 ? "warning" : "default"}
            />
          </View>
        ) : null}

        {gudangData ? (
          <View style={styles.statGrid}>
            <StatBox value={gudangData.waitingCount} label="Menunggu keluar" />
            <StatBox value={gudangData.outTodayCount} label="Keluar hari ini" tone="success" />
          </View>
        ) : null}
      </Card>

      {queue.length > 0 ? (
        <Banner
          tone="warning"
          icon="cloud-off"
          text={`${queue.length} aksi tersimpan offline di HP dan akan dikirim otomatis saat sinyal stabil.`}
        />
      ) : null}

      {syncError ? <Banner tone="danger" text={syncError} /> : null}

      <View style={styles.ctaRow}>
        <PrimaryButton
          title="Scan QR paket"
          icon="qr-code-scanner"
          onPress={() => tabNav.navigate("Scan")}
          style={{ flex: 1 }}
        />
        {user.role === "agen_perlinsos" ? (
          <SecondaryButton
            title="Rute"
            icon="near-me"
            onPress={() => tabNav.navigate("Rute")}
            style={{ minHeight: 56, paddingHorizontal: 18 }}
          />
        ) : null}
      </View>

      {agenData ? (
        <>
          {agenData.reverify.length > 0 ? (
            <View style={styles.section}>
              <SectionTitle
                title="Perlu verifikasi ulang"
                count={agenData.reverify.length}
                subtitle="Foto atau lokasi ditandai meragukan. Kirim ulang bukti terima."
                right={
                  agenData.reverify.length > REVERIFY_PREVIEW_LIMIT ? (
                    <Pressable onPress={() => setShowAllReverify((v) => !v)}>
                      <Text style={styles.linkText}>
                        {showAllReverify ? "Ringkas" : "Lihat semua"}
                      </Text>
                    </Pressable>
                  ) : null
                }
              />
              {visibleReverify.map((pkg) => (
                <DeliveryCard
                  key={pkg.id}
                  pkg={pkg}
                  loc={locById.get(pkg.id)}
                  now={now}
                  reverify
                  onDeliver={() => stackNav.navigate("Deliver", { packageId: pkg.id })}
                />
              ))}
              {agenData.reverify.length > REVERIFY_PREVIEW_LIMIT ? (
                <SecondaryButton
                  title={
                    showAllReverify
                      ? "Tampilkan lebih sedikit"
                      : `Lihat ${hiddenReverifyCount} paket lainnya`
                  }
                  icon={showAllReverify ? "expand-less" : "expand-more"}
                  onPress={() => setShowAllReverify((v) => !v)}
                />
              ) : null}
            </View>
          ) : null}

          <View style={styles.section}>
            <SectionTitle
              title="Pengantaran"
              count={agenData.active.length}
              subtitle="Prioritas lansia dan disabilitas otomatis berada di atas."
            />
            {agenData.active.length === 0 ? (
              <EmptyBox
                icon="inventory-2"
                title="Belum ada paket diantar"
                body="Scan QR paket di kantor kelurahan untuk mengambil paket yang akan Anda antar."
              />
            ) : (
              agenData.active.map((pkg) => (
                <DeliveryCard
                  key={pkg.id}
                  pkg={pkg}
                  loc={locById.get(pkg.id)}
                  now={now}
                  onDeliver={() => stackNav.navigate("Deliver", { packageId: pkg.id })}
                />
              ))
            )}
          </View>

          {agenData.rescheduled.length > 0 ? (
            <View style={styles.section}>
              <SectionTitle
                title="Dijadwalkan ulang"
                count={agenData.rescheduled.length}
                subtitle="Paket yang akan dikunjungi kembali sesuai jadwal."
              />
              {agenData.rescheduled.map((pkg) => (
                <DeliveryCard
                  key={pkg.id}
                  pkg={pkg}
                  loc={locById.get(pkg.id)}
                  now={now}
                  onDeliver={() => stackNav.navigate("Deliver", { packageId: pkg.id })}
                />
              ))}
            </View>
          ) : null}
        </>
      ) : null}

      {kelurahanData ? (
        <>
          <SimplePackageList
            title="Dalam perjalanan dari gudang"
            subtitle="Scan QR saat paket tiba di kantor kelurahan."
            list={kelurahanData.incoming}
            now={now}
            empty="Tidak ada paket dalam perjalanan dari gudang."
          />
          <SimplePackageList
            title="Siap diambil Agen Perlinsos"
            subtitle="Agen memindai QR saat mengambil paket untuk diantar."
            list={kelurahanData.atOffice}
            now={now}
            empty="Semua paket sudah diambil Agen Perlinsos."
          />
        </>
      ) : null}

      {gudangData ? (
        <View style={styles.section}>
          <SectionTitle
            title="Menunggu berangkat per kelurahan"
            count={gudangData.waitingCount}
            subtitle="Scan QR paket saat dimuat ke kendaraan menuju kelurahan."
          />
          {gudangData.kelList.length === 0 ? (
            <EmptyBox
              icon="check-circle-outline"
              title="Semua paket sudah berangkat"
              body="Tidak ada paket menunggu di gudang."
            />
          ) : (
            <Card style={{ padding: 0 }}>
              {gudangData.kelList.map(([kel, count], idx) => (
                <View
                  key={kel}
                  style={[styles.kelRow, idx > 0 && styles.rowDivider]}
                >
                  <Text style={styles.kelName}>Kel. {kel}</Text>
                  <Badge label={`${count} menunggu`} tone="primary" />
                </View>
              ))}
            </Card>
          )}
        </View>
      ) : null}
    </ScrollView>
  );
}

function StatBox({
  value,
  label,
  tone = "default",
}: {
  value: number;
  label: string;
  tone?: "default" | "success" | "warning" | "danger";
}) {
  const color =
    tone === "success"
      ? COLORS.onSuccessSoft
      : tone === "warning"
        ? COLORS.onWarningSoft
        : tone === "danger"
          ? COLORS.dangerStrong
          : COLORS.navy;
  return (
    <View style={styles.statBox}>
      <Text style={[styles.statVal, { color }]}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

function DeliveryCard({
  pkg,
  loc,
  now,
  reverify = false,
  onDeliver,
}: {
  pkg: Package;
  loc?: RecipientLocation;
  now: number;
  reverify?: boolean;
  onDeliver: () => void;
}) {
  const delayed = isDelayed(pkg, now);
  return (
    <Card style={[styles.pkgCard, reverify && { borderColor: COLORS.danger }]}>
      <View style={styles.badgeRow}>
        <PackageCodePill code={pkg.id} />
        <StatusBadge status={pkg.status} />
        {pkg.priority_reason ? <PriorityBadge reason={pkg.priority_reason} /> : null}
        {delayed ? (
          <Badge label={`Terlambat ${formatDurasi(now - pkg.stage_entered_at)}`} tone="danger" icon="schedule" />
        ) : null}
      </View>

      <Text style={styles.recipientName}>
        {pkg.recipient_masked_name.replace(/\(RT (\d+)\)/, `(${pkg.rt_rw})`)}
      </Text>
      <Text style={styles.metaText}>
        Kel. {pkg.kelurahan} · {pkg.item_type}
      </Text>

      {loc ? (
        <View style={styles.hintBox}>
          <MaterialIcons name="place" size={16} color={COLORS.primary} style={{ marginTop: 2 }} />
          <View style={{ flex: 1 }}>
            <Text style={styles.hintMain}>{loc.patokan || loc.alamat_teks}</Text>
            {loc.patokan && loc.alamat_teks ? (
              <Text style={styles.hintSub}>{loc.alamat_teks}</Text>
            ) : null}
          </View>
        </View>
      ) : null}

      {pkg.next_visit && pkg.status === "DIJADWALKAN_ULANG" ? (
        <Text style={styles.visitNote}>
          Jadwal berikutnya: {formatDateKey(pkg.next_visit.date)}, sesi {pkg.next_visit.session.toLowerCase()} ({pkg.next_visit.reason}).
        </Text>
      ) : null}

      {reverify && pkg.delivery_proof?.ai_note ? (
        <Text style={styles.reverifyNote}>Catatan pemeriksaan: {pkg.delivery_proof.ai_note}</Text>
      ) : null}

      <View style={styles.cardActions}>
        {loc ? (
          <SecondaryButton
            title="Peta"
            icon="directions"
            onPress={() => void openMapNavigation(loc.lat, loc.lng, pkg.recipient_masked_name)}
          />
        ) : null}
        <PrimaryButton
          title={reverify ? "Verifikasi ulang" : "Bukti terima"}
          icon={reverify ? "photo-camera" : "fact-check"}
          tone={reverify ? "danger" : "primary"}
          onPress={onDeliver}
          style={{ flex: 1, minHeight: 48 }}
        />
      </View>
    </Card>
  );
}

function SimplePackageList({
  title,
  subtitle,
  list,
  now,
  empty,
}: {
  title: string;
  subtitle: string;
  list: Package[];
  now: number;
  empty: string;
}) {
  return (
    <View style={styles.section}>
      <SectionTitle title={title} count={list.length} subtitle={subtitle} />
      {list.length === 0 ? (
        <EmptyBox icon="inventory-2" title="Tidak ada paket" body={empty} />
      ) : (
        <Card style={{ padding: 0 }}>
          {list.slice(0, 30).map((p, idx) => (
            <View key={p.id} style={[styles.simpleRow, idx > 0 && styles.rowDivider]}>
              <View style={styles.badgeRow}>
                <PackageCodePill code={p.id} />
                {p.priority_reason ? <PriorityBadge reason={p.priority_reason} /> : null}
                {isDelayed(p, now) ? (
                  <Badge label={`Terlambat ${formatDurasi(now - p.stage_entered_at)}`} tone="danger" />
                ) : null}
              </View>
              <Text style={styles.metaText}>
                {p.recipient_masked_name} · {formatWita(p.stage_entered_at)}
              </Text>
            </View>
          ))}
          {list.length > 30 ? (
            <Text style={styles.moreText}>dan {list.length - 30} paket lainnya</Text>
          ) : null}
        </Card>
      )}
    </View>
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
  headerRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: SPACING.sm,
  },
  greeting: {
    fontSize: 18,
    fontWeight: "700",
    color: COLORS.text,
  },
  roleLine: {
    fontSize: 13,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  statGrid: {
    flexDirection: "row",
    gap: SPACING.md,
    marginTop: SPACING.md,
    paddingTop: SPACING.md,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  statBox: {
    flex: 1,
  },
  statVal: {
    fontSize: 24,
    fontWeight: "800",
  },
  statLabel: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  ctaRow: {
    flexDirection: "row",
    gap: SPACING.sm,
  },
  section: {
    gap: SPACING.sm,
    marginTop: SPACING.xs,
  },
  linkText: {
    fontSize: 14,
    fontWeight: "700",
    color: COLORS.primary,
  },
  pkgCard: {
    gap: SPACING.sm,
  },
  badgeRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 6,
  },
  recipientName: {
    fontSize: 16,
    fontWeight: "700",
    color: COLORS.text,
  },
  metaText: {
    fontSize: 13,
    color: COLORS.textMuted,
  },
  hintBox: {
    flexDirection: "row",
    gap: 6,
    backgroundColor: COLORS.background,
    borderRadius: RADIUS.sm,
    padding: SPACING.sm,
  },
  hintMain: {
    fontSize: 13,
    fontWeight: "600",
    color: COLORS.text,
  },
  hintSub: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  visitNote: {
    fontSize: 13,
    color: COLORS.onWarningSoft,
    backgroundColor: COLORS.warningSoft,
    padding: SPACING.sm,
    borderRadius: RADIUS.sm,
  },
  reverifyNote: {
    fontSize: 13,
    color: COLORS.onDangerSoft,
    backgroundColor: COLORS.dangerSoft,
    padding: SPACING.sm,
    borderRadius: RADIUS.sm,
  },
  cardActions: {
    flexDirection: "row",
    gap: SPACING.sm,
    marginTop: 4,
  },
  kelRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: SPACING.md,
  },
  kelName: {
    fontSize: 15,
    fontWeight: "600",
    color: COLORS.text,
  },
  simpleRow: {
    padding: SPACING.md,
    gap: 4,
  },
  rowDivider: {
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  moreText: {
    padding: SPACING.md,
    fontSize: 13,
    color: COLORS.textMuted,
    textAlign: "center",
  },
});
