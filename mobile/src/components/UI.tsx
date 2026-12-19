import React from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { MaterialIcons } from "@expo/vector-icons";
import { COLORS, MONO_FONT, RADIUS, SPACING } from "../theme";
import { STATUS_LABEL } from "../lib/domain";
import type { PackageStatus, PriorityReason } from "../types";

export type IconName = React.ComponentProps<typeof MaterialIcons>["name"];

export function Card({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function PrimaryButton({
  title,
  icon,
  onPress,
  disabled,
  loading,
  tone = "primary",
  style,
}: {
  title: string;
  icon?: IconName;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
  tone?: "primary" | "danger";
  style?: StyleProp<ViewStyle>;
}) {
  const bg = tone === "danger" ? COLORS.dangerStrong : COLORS.primary;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        styles.primaryBtn,
        { backgroundColor: bg },
        (disabled || loading) && styles.btnDisabled,
        pressed && !disabled && !loading && { opacity: 0.9 },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={COLORS.onPrimary} />
      ) : (
        <>
          {icon ? <MaterialIcons name={icon} size={22} color={COLORS.onPrimary} /> : null}
          <Text style={styles.primaryBtnText}>{title}</Text>
        </>
      )}
    </Pressable>
  );
}

export function SecondaryButton({
  title,
  icon,
  onPress,
  disabled,
  style,
}: {
  title: string;
  icon?: IconName;
  onPress: () => void;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.secondaryBtn,
        disabled && styles.btnDisabled,
        pressed && !disabled && { backgroundColor: COLORS.primarySoft },
        style,
      ]}
    >
      {icon ? <MaterialIcons name={icon} size={20} color={COLORS.navy} /> : null}
      <Text style={styles.secondaryBtnText}>{title}</Text>
    </Pressable>
  );
}

export function Badge({
  label,
  tone = "neutral",
  icon,
}: {
  label: string;
  tone?: "neutral" | "primary" | "success" | "warning" | "danger";
  icon?: IconName;
}) {
  const palette = {
    neutral: { bg: COLORS.background, fg: COLORS.textMuted },
    primary: { bg: COLORS.primarySoft, fg: COLORS.onPrimarySoft },
    success: { bg: COLORS.successSoft, fg: COLORS.onSuccessSoft },
    warning: { bg: COLORS.warningSoft, fg: COLORS.onWarningSoft },
    danger: { bg: COLORS.dangerSoft, fg: COLORS.onDangerSoft },
  }[tone];

  return (
    <View style={[styles.badge, { backgroundColor: palette.bg }]}>
      {icon ? <MaterialIcons name={icon} size={14} color={palette.fg} /> : null}
      <Text style={[styles.badgeText, { color: palette.fg }]}>{label}</Text>
    </View>
  );
}

export function PackageCodePill({ code, large = false }: { code: string; large?: boolean }) {
  return (
    <View style={[styles.codePill, large && styles.codePillLg]}>
      <Text style={[styles.codeText, large && styles.codeTextLg]}>{code}</Text>
    </View>
  );
}

export function StatusBadge({ status }: { status: PackageStatus }) {
  const tone =
    status === "DITERIMA_WARGA"
      ? "success"
      : status === "DIJADWALKAN_ULANG"
        ? "warning"
        : status === "DALAM_PENGANTARAN"
          ? "primary"
          : "neutral";
  return <Badge label={STATUS_LABEL[status]} tone={tone} />;
}

export function PriorityBadge({ reason }: { reason: PriorityReason }) {
  return (
    <Badge
      label={reason === "LANSIA" ? "Prioritas Lansia" : "Prioritas Disabilitas"}
      tone="warning"
      icon="accessible"
    />
  );
}

export function Banner({
  text,
  tone = "info",
  icon,
}: {
  text: string;
  tone?: "info" | "success" | "warning" | "danger";
  icon?: IconName;
}) {
  const palette = {
    info: { bg: COLORS.primarySoft, fg: COLORS.onPrimarySoft, border: COLORS.primary },
    success: { bg: COLORS.successSoft, fg: COLORS.onSuccessSoft, border: COLORS.success },
    warning: { bg: COLORS.warningSoft, fg: COLORS.onWarningSoft, border: COLORS.warning },
    danger: { bg: COLORS.dangerSoft, fg: COLORS.onDangerSoft, border: COLORS.danger },
  }[tone];
  const defaultIcon: IconName =
    tone === "success" ? "check-circle" : tone === "danger" ? "error-outline" : tone === "warning" ? "warning-amber" : "info-outline";

  return (
    <View style={[styles.banner, { backgroundColor: palette.bg, borderColor: palette.border }]}>
      <MaterialIcons name={icon ?? defaultIcon} size={20} color={palette.fg} style={{ marginTop: 1 }} />
      <Text style={[styles.bannerText, { color: palette.fg }]}>{text}</Text>
    </View>
  );
}

export function EmptyBox({
  icon,
  title,
  body,
}: {
  icon: IconName;
  title: string;
  body: string;
}) {
  return (
    <Card style={styles.emptyBox}>
      <MaterialIcons name={icon} size={32} color={COLORS.textMuted} />
      <Text style={styles.emptyTitle}>{title}</Text>
      <Text style={styles.emptyBody}>{body}</Text>
    </Card>
  );
}

export function SectionTitle({
  title,
  count,
  subtitle,
  right,
}: {
  title: string;
  count?: number;
  subtitle?: string;
  right?: React.ReactNode;
}) {
  return (
    <View style={styles.sectionHeader}>
      <View style={{ flex: 1 }}>
        <Text style={styles.sectionTitle}>
          {title}
          {typeof count === "number" ? <Text style={styles.sectionCount}> ({count})</Text> : null}
        </Text>
        {subtitle ? <Text style={styles.sectionSubtitle}>{subtitle}</Text> : null}
      </View>
      {right}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.lg,
  },
  primaryBtn: {
    minHeight: 56,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.lg,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: SPACING.sm,
  },
  primaryBtnText: {
    color: COLORS.onPrimary,
    fontSize: 16,
    fontWeight: "700",
  },
  secondaryBtn: {
    minHeight: 48,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surface,
    paddingHorizontal: SPACING.md,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: SPACING.sm,
  },
  secondaryBtnText: {
    color: COLORS.navy,
    fontSize: 14,
    fontWeight: "600",
  },
  btnDisabled: {
    opacity: 0.45,
  },
  badge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: RADIUS.sm,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: "600",
  },
  codePill: {
    backgroundColor: COLORS.primarySoft,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADIUS.sm,
  },
  codePillLg: {
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  codeText: {
    fontFamily: MONO_FONT,
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.navy,
  },
  codeTextLg: {
    fontSize: 17,
  },
  banner: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: SPACING.sm,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    padding: SPACING.md,
  },
  bannerText: {
    flex: 1,
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "500",
  },
  emptyBox: {
    alignItems: "center",
    paddingVertical: SPACING.xl,
    gap: SPACING.sm,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: COLORS.text,
    textAlign: "center",
  },
  emptyBody: {
    fontSize: 14,
    color: COLORS.textMuted,
    textAlign: "center",
    lineHeight: 20,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    gap: SPACING.sm,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: "700",
    color: COLORS.text,
  },
  sectionCount: {
    color: COLORS.textMuted,
    fontWeight: "600",
  },
  sectionSubtitle: {
    fontSize: 13,
    color: COLORS.textMuted,
    marginTop: 2,
  },
});
