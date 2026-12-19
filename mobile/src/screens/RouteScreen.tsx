import React, { useEffect, useMemo, useState } from "react";
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useIsFocused, useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { MaterialIcons } from "@expo/vector-icons";
import { useApp } from "../context/AppContext";
import { useLiveLocation } from "../lib/useLiveLocation";
import {
  distanceM,
  formatJarak,
  nearestNeighborOrder,
  openMapNavigation,
  RADIUS_ANTAR_M,
  routeLengthM,
  witaDateKey,
} from "../lib/domain";
import { getRouteOrder, saveRouteOrder } from "../lib/storage";
import type { RootStackParamList } from "../navigation";
import type { Package, RecipientLocation } from "../types";
import { COLORS, MONO_FONT, RADIUS, SPACING } from "../theme";
import {
  Badge,
  Banner,
  Card,
  EmptyBox,
  PackageCodePill,
  PrimaryButton,
  PriorityBadge,
  SecondaryButton,
} from "../components/UI";

interface StopItem {
  pkg: Package;
  loc: RecipientLocation;
  done: boolean;
}

export function RouteScreen() {
  const isFocused = useIsFocused();
  const stackNav = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { user, snapshot, locById, now, syncing, syncNow } = useApp();
  const gps = useLiveLocation(isFocused);
  const [order, setOrder] = useState<string[] | null>(null);

  const today = witaDateKey(now);

  const { stops, withoutLoc } = useMemo(() => {
    if (!user || user.role !== "agen_perlinsos") return { stops: [] as StopItem[], withoutLoc: 0 };
    const held = snapshot.packages.filter((p) => p.current_holder_uid === user.uid);
    const list: StopItem[] = [];
    let missing = 0;
    for (const p of held) {
      const reverify = p.status === "DITERIMA_WARGA" && p.has_anomaly;
      const due =
        reverify ||
        p.status === "DALAM_PENGANTARAN" ||
        (p.status === "DIJADWALKAN_ULANG" && !!p.next_visit && p.next_visit.date <= today);
      const done =
        !reverify &&
        p.status === "DITERIMA_WARGA" &&
        witaDateKey(p.delivery_proof?.timestamp ?? 0) === today;
      if (!due && !done) continue;
      const loc = locById.get(p.id);
      if (!loc) {
        missing++;
        continue;
      }
      list.push({ pkg: p, loc, done });
    }
    return { stops: list, withoutLoc: missing };
  }, [locById, snapshot.packages, today, user]);

  useEffect(() => {
    if (!user || stops.length === 0) return;
    let cancelled = false;

    const initOrder = async () => {
      const saved = await getRouteOrder(user.uid, today);
      if (cancelled) return;
      const ids = new Set(stops.map((s) => s.pkg.id));
      const base = saved ? saved.filter((id) => ids.has(id)) : [];
      const fresh = stops.filter((s) => !base.includes(s.pkg.id));
      if (base.length > 0) {
        const startPt =
          stops.find((s) => s.pkg.id === base[base.length - 1])?.loc ??
          gps.point ??
          stops[0].loc;
        const freshOrdered = nearestNeighborOrder(
          startPt,
          fresh.map((s) => ({ id: s.pkg.id, lat: s.loc.lat, lng: s.loc.lng })),
        );
        setOrder([...base, ...freshOrdered]);
      } else {
        const origin = gps.point ?? stops[0].loc;
        const doneIds = stops.filter((s) => s.done).map((s) => s.pkg.id);
        const pendingIds = nearestNeighborOrder(
          origin,
          stops.filter((s) => !s.done).map((s) => ({ id: s.pkg.id, lat: s.loc.lat, lng: s.loc.lng })),
        );
        setOrder([...pendingIds, ...doneIds]);
      }
    };

    void initOrder();
    return () => {
      cancelled = true;
    };
  }, [gps.point?.lat, gps.point?.lng, stops, today, user]);

  useEffect(() => {
    if (user && order && order.length > 0) {
      void saveRouteOrder(user.uid, today, order);
    }
  }, [order, today, user]);

  if (!user) return null;

  if (user.role !== "agen_perlinsos") {
    return (
      <View style={[styles.screen, { padding: SPACING.lg }]}>
        <EmptyBox
          icon="alt-route"
          title="Rute khusus Agen Perlinsos"
          body="Daftar titik rumah penerima hanya ditampilkan untuk Agen Perlinsos yang sedang mengantar paket."
        />
      </View>
    );
  }

  const byId = new Map(stops.map((s) => [s.pkg.id, s]));
  const ordered = (order ?? stops.map((s) => s.pkg.id))
    .map((id) => byId.get(id))
    .filter((s): s is StopItem => Boolean(s));
  const pending = ordered.filter((s) => !s.done);
  const totalRemainingM = routeLengthM(
    gps.point,
    pending.map((s) => s.loc),
  );

  const reSortNearest = () => {
    if (!stops.length) return;
    const origin = gps.point ?? stops[0].loc;
    const doneIds = stops.filter((s) => s.done).map((s) => s.pkg.id);
    const pendingIds = nearestNeighborOrder(
      origin,
      stops.filter((s) => !s.done).map((s) => ({ id: s.pkg.id, lat: s.loc.lat, lng: s.loc.lng })),
    );
    setOrder([...pendingIds, ...doneIds]);
  };

  const move = (id: string, dir: -1 | 1) => {
    const ids = ordered.map((s) => s.pkg.id);
    const i = ids.indexOf(id);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j], ids[i]];
    setOrder(ids);
  };

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={syncing}
          onRefresh={() => {
            void gps.refresh();
            void syncNow(false);
          }}
          tintColor={COLORS.primary}
        />
      }
    >
      <Card style={{ gap: SPACING.sm }}>
        <View style={styles.summaryTop}>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>Rute antar hari ini</Text>
            <Text style={styles.sub}>
              {pending.length} tujuan tersisa · {ordered.length - pending.length} selesai
              {gps.point && pending.length > 0 ? ` · estimasi ${formatJarak(totalRemainingM)}` : ""}
            </Text>
          </View>
          <Badge
            label={gps.status === "siap" ? "GPS Real-time" : "Mencari GPS"}
            tone={gps.status === "siap" ? "success" : "warning"}
            icon={gps.status === "siap" ? "gps-fixed" : "gps-not-fixed"}
          />
        </View>

        {gps.point ? (
          <Text style={styles.coords}>
            Posisi Anda: {gps.point.lat.toFixed(5)}, {gps.point.lng.toFixed(5)}
            {gps.point.accuracy_m ? ` (±${gps.point.accuracy_m} m)` : ""}
          </Text>
        ) : gps.error ? (
          <Banner tone="warning" text={gps.error} />
        ) : null}

        <View style={styles.topBtns}>
          <SecondaryButton
            title="Urutkan terdekat"
            icon="near-me"
            onPress={reSortNearest}
            disabled={!stops.length}
            style={{ flex: 1 }}
          />
          <SecondaryButton
            title="Perbarui GPS"
            icon="my-location"
            onPress={() => void gps.refresh()}
          />
        </View>
      </Card>

      {withoutLoc > 0 ? (
        <Banner
          tone="info"
          text={`${withoutLoc} paket belum memiliki titik rumah di database.`}
        />
      ) : null}

      {ordered.length === 0 ? (
        <EmptyBox
          icon="map"
          title="Belum ada rute hari ini"
          body="Ambil paket di kantor kelurahan lewat menu Scan QR agar titik antaran muncul di sini."
        />
      ) : (
        ordered.map((item, idx) => {
          const dist = gps.point ? Math.round(distanceM(gps.point, item.loc)) : null;
          const withinRange = dist !== null && dist <= RADIUS_ANTAR_M;
          return (
            <Card
              key={item.pkg.id}
              style={[
                styles.stopCard,
                item.done && { opacity: 0.72 },
                withinRange && !item.done && { borderColor: COLORS.success, borderWidth: 2 },
              ]}
            >
              <View style={styles.stopHeader}>
                <View style={[styles.numBadge, item.done && { backgroundColor: COLORS.success }]}>
                  <Text style={styles.numText}>{idx + 1}</Text>
                </View>
                <View style={{ flex: 1, gap: 4 }}>
                  <View style={styles.badgeRow}>
                    <PackageCodePill code={item.pkg.id} />
                    {item.pkg.priority_reason ? (
                      <PriorityBadge reason={item.pkg.priority_reason} />
                    ) : null}
                    {item.done ? (
                      <Badge label="Selesai" tone="success" icon="check-circle" />
                    ) : dist !== null ? (
                      <Badge
                        label={withinRange ? `${formatJarak(dist)} · Siap antar` : formatJarak(dist)}
                        tone={withinRange ? "success" : "primary"}
                        icon="place"
                      />
                    ) : null}
                  </View>
                  <Text style={styles.name}>{item.pkg.recipient_masked_name}</Text>
                </View>

                <View style={styles.reorderCol}>
                  <Pressable
                    onPress={() => move(item.pkg.id, -1)}
                    disabled={idx === 0}
                    style={[styles.arrowBtn, idx === 0 && { opacity: 0.3 }]}
                  >
                    <MaterialIcons name="keyboard-arrow-up" size={22} color={COLORS.navy} />
                  </Pressable>
                  <Pressable
                    onPress={() => move(item.pkg.id, 1)}
                    disabled={idx === ordered.length - 1}
                    style={[styles.arrowBtn, idx === ordered.length - 1 && { opacity: 0.3 }]}
                  >
                    <MaterialIcons name="keyboard-arrow-down" size={22} color={COLORS.navy} />
                  </Pressable>
                </View>
              </View>

              <Text style={styles.address}>{item.loc.patokan || item.loc.alamat_teks}</Text>
              {item.loc.patokan && item.loc.alamat_teks ? (
                <Text style={styles.sub}>{item.loc.alamat_teks}</Text>
              ) : null}

              {!item.done ? (
                <View style={styles.actionRow}>
                  <SecondaryButton
                    title="Navigasi Maps"
                    icon="directions"
                    onPress={() =>
                      void openMapNavigation(
                        item.loc.lat,
                        item.loc.lng,
                        `${item.pkg.id} ${item.pkg.recipient_masked_name}`,
                      )
                    }
                    style={{ flex: 1 }}
                  />
                  <PrimaryButton
                    title="Bukti terima"
                    icon="fact-check"
                    onPress={() => stackNav.navigate("Deliver", { packageId: item.pkg.id })}
                    style={{ flex: 1, minHeight: 48 }}
                  />
                </View>
              ) : null}
            </Card>
          );
        })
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
    paddingBottom: 32,
  },
  summaryTop: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: SPACING.sm,
  },
  title: {
    fontSize: 18,
    fontWeight: "700",
    color: COLORS.text,
  },
  sub: {
    fontSize: 13,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  coords: {
    fontFamily: MONO_FONT,
    fontSize: 12,
    color: COLORS.textMuted,
  },
  topBtns: {
    flexDirection: "row",
    gap: SPACING.sm,
    marginTop: 4,
  },
  stopCard: {
    gap: SPACING.sm,
  },
  stopHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: SPACING.sm,
  },
  numBadge: {
    width: 30,
    height: 30,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.navy,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 2,
  },
  numText: {
    color: COLORS.onNavy,
    fontSize: 14,
    fontWeight: "800",
  },
  badgeRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    alignItems: "center",
  },
  name: {
    fontSize: 16,
    fontWeight: "700",
    color: COLORS.text,
  },
  address: {
    fontSize: 14,
    fontWeight: "600",
    color: COLORS.text,
  },
  reorderCol: {
    gap: 4,
  },
  arrowBtn: {
    width: 34,
    height: 30,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.background,
    alignItems: "center",
    justifyContent: "center",
  },
  actionRow: {
    flexDirection: "row",
    gap: SPACING.sm,
    marginTop: 4,
  },
});
