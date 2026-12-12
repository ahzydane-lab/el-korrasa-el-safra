import React from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  Share,
} from 'react-native';
import { colors, radii, shadows, spacing, typography } from '../theme/designSystem';

export interface OccasionCardItem {
  id: string;
  title: string;
  honoreeNames: string;
  eventDate: string;
  startTime: string;
  venueAddress: string;
  countdownDays: number;
  shareUrl: string;
}

interface Props {
  userName: string;
  occasions: OccasionCardItem[];
  onCreateOccasion: () => void;
  onOpenNotebook: () => void;
  onOpenFriends: () => void;
  onOpenOccasion: (id: string) => void;
  onSendGift: (id: string) => void;
}

export function HomeScreen({
  userName,
  occasions,
  onCreateOccasion,
  onOpenNotebook,
  onOpenFriends,
  onOpenOccasion,
  onSendGift,
}: Props) {
  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <Text style={styles.greeting}>أهلاً بك يا {userName} 👋</Text>
        <Text style={styles.subGreeting}>كراستك الصفرا جاهزة لكل مناسباتك السعيدة</Text>
      </View>

      <TouchableOpacity style={styles.primaryCta} onPress={onCreateOccasion}>
        <Text style={styles.primaryCtaText}>+ إنشاء مناسبة جديدة</Text>
      </TouchableOpacity>

      <View style={styles.shortcutsRow}>
        <TouchableOpacity style={styles.shortcutCard} onPress={onOpenNotebook}>
          <Text style={styles.shortcutTitle}>📒 كراستي</Text>
          <Text style={styles.shortcutSub}>النقوط والإحصائيات</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.shortcutCard} onPress={onOpenFriends}>
          <Text style={styles.shortcutTitle}>👥 الأصدقاء</Text>
          <Text style={styles.shortcutSub}>المجموعات والدعوات</Text>
        </TouchableOpacity>
      </View>

      <Text style={styles.sectionTitle}>المناسبات القادمة</Text>

      {occasions.map((item) => (
        <View key={item.id} style={styles.card}>
          <View style={styles.cardTop}>
            <Text style={styles.countdownBadge}>
              متبقي {Math.max(0, item.countdownDays)} يوم
            </Text>
            <Text style={styles.cardTitle}>{item.title}</Text>
          </View>
          <Text style={styles.cardMeta}>صاحب المناسبة: {item.honoreeNames}</Text>
          <Text style={styles.cardMeta}>
            📅 {new Date(item.eventDate).toLocaleDateString('ar-EG')} — {item.startTime}
          </Text>
          <Text style={styles.cardMeta}>📍 {item.venueAddress}</Text>

          <View style={styles.actionsRow}>
            <TouchableOpacity
              style={styles.giftBtn}
              onPress={() => onSendGift(item.id)}
            >
              <Text style={styles.giftBtnText}>ابعت نقوط</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.detailsBtn}
              onPress={() => onOpenOccasion(item.id)}
            >
              <Text style={styles.detailsBtnText}>التفاصيل</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.detailsBtn}
              onPress={() => Share.share({ message: `${item.title}\n${item.shareUrl}` })}
            >
              <Text style={styles.detailsBtnText}>مشاركة</Text>
            </TouchableOpacity>
          </View>
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.md, paddingBottom: spacing.xxl },
  header: { alignItems: 'flex-end', marginBottom: spacing.md },
  greeting: { ...typography.h1, color: colors.textPrimary },
  subGreeting: { ...typography.body, color: colors.textSecondary, marginTop: spacing.xs },
  primaryCta: {
    backgroundColor: colors.primary,
    borderRadius: radii.md,
    paddingVertical: spacing.md,
    alignItems: 'center',
    marginBottom: spacing.md,
    ...shadows.card,
  },
  primaryCtaText: { ...typography.button, color: colors.textPrimary },
  shortcutsRow: { flexDirection: 'row-reverse', gap: spacing.sm, marginBottom: spacing.lg },
  shortcutCard: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'flex-end',
  },
  shortcutTitle: { ...typography.h3, color: colors.textPrimary },
  shortcutSub: { ...typography.caption, color: colors.textSecondary, marginTop: spacing.xs },
  sectionTitle: {
    ...typography.h2,
    color: colors.textPrimary,
    textAlign: 'right',
    marginBottom: spacing.sm,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.md,
    alignItems: 'flex-end',
    ...shadows.card,
  },
  cardTop: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.xs,
  },
  countdownBadge: {
    backgroundColor: colors.primarySoft,
    color: colors.warning,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radii.full,
    fontSize: 12,
    fontWeight: '700',
  },
  cardTitle: { ...typography.h3, color: colors.textPrimary },
  cardMeta: { ...typography.caption, color: colors.textSecondary, marginTop: 4 },
  actionsRow: {
    width: '100%',
    flexDirection: 'row-reverse',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  giftBtn: {
    flex: 1,
    backgroundColor: colors.primary,
    borderRadius: radii.sm,
    paddingVertical: 10,
    alignItems: 'center',
  },
  giftBtnText: { ...typography.button, fontSize: 14, color: colors.textPrimary },
  detailsBtn: {
    backgroundColor: colors.surfaceMuted,
    borderRadius: radii.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    alignItems: 'center',
  },
  detailsBtnText: { ...typography.caption, fontWeight: '600', color: colors.textPrimary },
});
