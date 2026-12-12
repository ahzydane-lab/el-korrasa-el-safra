import React, { useEffect, useState } from 'react';
import {
  Linking,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { apiRequest } from '../api/client';
import { colors, radii, spacing, typography } from '../theme/designSystem';

export function OccasionDetailsScreen({
  occasionIdOrSlug,
  isSlug = false,
  onSendGift,
  onEdit,
  onBack,
}: {
  occasionIdOrSlug: string;
  isSlug?: boolean;
  onSendGift: (occasionId: string, occasionTitle: string) => void;
  onEdit: (occasionId: string) => void;
  onBack: () => void;
}) {
  const [occasion, setOccasion] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [rsvpMsg, setRsvpMsg] = useState<string | null>(null);

  useEffect(() => {
    const endpoint = isSlug
      ? `/api/v1/occasions/share/${occasionIdOrSlug}`
      : `/api/v1/occasions/share/${occasionIdOrSlug}`;
    apiRequest(endpoint)
      .then(setOccasion)
      .catch((e) => setError(e.message));
  }, [occasionIdOrSlug, isSlug]);

  async function handleRsvp(status: 'GOING' | 'MAYBE' | 'DECLINED') {
    if (!occasion) return;
    try {
      await apiRequest(`/api/v1/occasions/${occasion.id}/rsvp`, {
        method: 'POST',
        body: JSON.stringify({ status }),
      });
      setRsvpMsg('تم تحديث حالة حضورك بنجاح');
    } catch (e: any) {
      setRsvpMsg(e.message);
    }
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <TouchableOpacity onPress={onBack} style={styles.backBtn}>
        <Text style={styles.backText}>← رجوع</Text>
      </TouchableOpacity>
      {error && <Text style={styles.errorText}>{error}</Text>}
      {occasion && (
        <View style={styles.card}>
          <Text style={styles.title}>{occasion.title}</Text>
          <Text style={styles.meta}>أصحاب المناسبة: {occasion.honoreeNames}</Text>
          <Text style={styles.meta}>
            📅 {new Date(occasion.eventDate).toLocaleDateString('ar-EG')} — {occasion.startTime}
          </Text>
          <Text style={styles.meta}>📍 {occasion.venueAddress}</Text>
          <Text style={styles.countdown}>⏳ متبقي {Math.max(0, occasion.countdownDays)} يوم</Text>
          {occasion.description && <Text style={styles.desc}>{occasion.description}</Text>}

          {occasion.mapsUrl && (
            <TouchableOpacity
              style={styles.secondaryBtn}
              onPress={() => Linking.openURL(occasion.mapsUrl)}
            >
              <Text style={styles.secondaryBtnText}>فتح الموقع على الخريطة</Text>
            </TouchableOpacity>
          )}

          {occasion.acceptsGifts && (
            <TouchableOpacity
              style={styles.primaryBtn}
              onPress={() => onSendGift(occasion.id, occasion.title)}
            >
              <Text style={styles.primaryBtnText}>ابعت نقوط 🎁</Text>
            </TouchableOpacity>
          )}

          <View style={styles.row}>
            <TouchableOpacity
              style={styles.smallBtn}
              onPress={() =>
                Share.share({
                  message: `أدعوك لمناسبة "${occasion.title}" على الكراسة الصفرا:\n${occasion.shareUrl}`,
                })
              }
            >
              <Text style={styles.smallBtnText}>مشاركة الرابط</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.smallBtn} onPress={() => onEdit(occasion.id)}>
              <Text style={styles.smallBtnText}>تعديل المناسبة</Text>
            </TouchableOpacity>
          </View>

          <Text style={styles.sectionLabel}>تأكيد الحضور (RSVP)</Text>
          {rsvpMsg && <Text style={styles.infoText}>{rsvpMsg}</Text>}
          <View style={styles.row}>
            <TouchableOpacity style={styles.smallBtn} onPress={() => handleRsvp('GOING')}>
              <Text style={styles.smallBtnText}>سأحضر</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.smallBtn} onPress={() => handleRsvp('MAYBE')}>
              <Text style={styles.smallBtnText}>ربما</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.smallBtn} onPress={() => handleRsvp('DECLINED')}>
              <Text style={styles.smallBtnText}>أعتذر</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}
    </ScrollView>
  );
}

export function CreateOccasionScreen({
  onCreated,
  onBack,
}: {
  onCreated: () => void;
  onBack: () => void;
}) {
  const [types, setTypes] = useState<Array<{ id: string; nameAr: string }>>([]);
  const [occasionTypeId, setOccasionTypeId] = useState('');
  const [title, setTitle] = useState('');
  const [honoreeNames, setHonoreeNames] = useState('');
  const [eventDate, setEventDate] = useState('2027-05-01');
  const [startTime, setStartTime] = useState('20:00');
  const [venueAddress, setVenueAddress] = useState('');
  const [privacyLevel, setPrivacyLevel] = useState<'PUBLIC_LINK' | 'FRIENDS_ONLY' | 'INVITED_ONLY'>('FRIENDS_ONLY');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiRequest<Array<{ id: string; nameAr: string }>>('/api/v1/occasions/types')
      .then((list) => {
        setTypes(list);
        if (list[0]) setOccasionTypeId(list[0].id);
      })
      .catch(() => {});
  }, []);

  async function handleSubmit() {
    setError(null);
    try {
      await apiRequest('/api/v1/occasions', {
        method: 'POST',
        body: JSON.stringify({
          occasionTypeId,
          title,
          honoreeNames,
          eventDate,
          startTime,
          venueAddress,
          privacyLevel,
        }),
      });
      onCreated();
    } catch (e: any) {
      setError(e.message);
    }
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <TouchableOpacity onPress={onBack} style={styles.backBtn}>
        <Text style={styles.backText}>← رجوع</Text>
      </TouchableOpacity>
      <View style={styles.card}>
        <Text style={styles.title}>إنشاء مناسبة جديدة</Text>
        {error && <Text style={styles.errorText}>{error}</Text>}

        <Text style={styles.sectionLabel}>نوع المناسبة</Text>
        <View style={styles.chipsWrap}>
          {types.map((t) => (
            <TouchableOpacity
              key={t.id}
              style={[styles.chip, occasionTypeId === t.id && styles.chipActive]}
              onPress={() => setOccasionTypeId(t.id)}
            >
              <Text style={styles.chipText}>{t.nameAr}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <TextInput style={styles.input} placeholder="اسم المناسبة" value={title} onChangeText={setTitle} textAlign="right" />
        <TextInput style={styles.input} placeholder="اسم صاحب أو أصحاب المناسبة" value={honoreeNames} onChangeText={setHonoreeNames} textAlign="right" />
        <TextInput style={styles.input} placeholder="التاريخ (YYYY-MM-DD)" value={eventDate} onChangeText={setEventDate} textAlign="right" />
        <TextInput style={styles.input} placeholder="وقت البداية (HH:mm)" value={startTime} onChangeText={setStartTime} textAlign="right" />
        <TextInput style={styles.input} placeholder="عنوان المكان" value={venueAddress} onChangeText={setVenueAddress} textAlign="right" />

        <Text style={styles.sectionLabel}>الخصوصية</Text>
        <View style={styles.row}>
          {(
            [
              ['PUBLIC_LINK', 'عامة بالرابط'],
              ['FRIENDS_ONLY', 'للأصدقاء'],
              ['INVITED_ONLY', 'للمدعوين فقط'],
            ] as const
          ).map(([val, label]) => (
            <TouchableOpacity
              key={val}
              style={[styles.chip, privacyLevel === val && styles.chipActive]}
              onPress={() => setPrivacyLevel(val)}
            >
              <Text style={styles.chipText}>{label}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <TouchableOpacity style={styles.primaryBtn} onPress={handleSubmit}>
          <Text style={styles.primaryBtnText}>حفظ ونشر المناسبة</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

export function EditOccasionScreen({
  occasionId,
  onSaved,
  onBack,
}: {
  occasionId: string;
  onSaved: () => void;
  onBack: () => void;
}) {
  const [title, setTitle] = useState('');
  const [venueAddress, setVenueAddress] = useState('');
  const [error, setError] = useState<string | null>(null);

  async function handleSave() {
    try {
      await apiRequest(`/api/v1/occasions/${occasionId}`, {
        method: 'PATCH',
        body: JSON.stringify({
          ...(title ? { title } : {}),
          ...(venueAddress ? { venueAddress } : {}),
        }),
      });
      onSaved();
    } catch (e: any) {
      setError(e.message);
    }
  }

  async function handleCancelOccasion() {
    try {
      await apiRequest(`/api/v1/occasions/${occasionId}/cancel`, {
        method: 'POST',
        body: JSON.stringify({ reason: 'تم الإلغاء من قبل المنشئ' }),
      });
      onSaved();
    } catch (e: any) {
      setError(e.message);
    }
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <TouchableOpacity onPress={onBack} style={styles.backBtn}>
        <Text style={styles.backText}>← رجوع</Text>
      </TouchableOpacity>
      <View style={styles.card}>
        <Text style={styles.title}>تعديل أو إلغاء المناسبة</Text>
        {error && <Text style={styles.errorText}>{error}</Text>}
        <TextInput style={styles.input} placeholder="عنوان جديد للمناسبة" value={title} onChangeText={setTitle} textAlign="right" />
        <TextInput style={styles.input} placeholder="عنوان جديد للمكان" value={venueAddress} onChangeText={setVenueAddress} textAlign="right" />
        <TouchableOpacity style={styles.primaryBtn} onPress={handleSave}>
          <Text style={styles.primaryBtnText}>حفظ التعديلات</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.dangerBtn} onPress={handleCancelOccasion}>
          <Text style={styles.dangerBtnText}>إلغاء المناسبة</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.md, paddingBottom: spacing.xxl },
  backBtn: { alignSelf: 'flex-end', marginBottom: spacing.sm },
  backText: { ...typography.button, fontSize: 14, color: colors.info },
  card: { backgroundColor: colors.surface, borderRadius: radii.lg, padding: spacing.lg, borderWidth: 1, borderColor: colors.border },
  title: { ...typography.h2, color: colors.textPrimary, textAlign: 'right', marginBottom: spacing.sm },
  meta: { ...typography.body, color: colors.textSecondary, textAlign: 'right', marginBottom: 4 },
  countdown: { ...typography.button, fontSize: 14, color: colors.warning, textAlign: 'right', marginVertical: spacing.sm },
  desc: { ...typography.body, color: colors.textPrimary, textAlign: 'right', marginBottom: spacing.md },
  sectionLabel: { ...typography.h3, color: colors.textPrimary, textAlign: 'right', marginTop: spacing.md, marginBottom: spacing.xs },
  input: { backgroundColor: colors.surfaceMuted, borderRadius: radii.sm, borderWidth: 1, borderColor: colors.border, padding: spacing.md, marginBottom: spacing.sm, textAlign: 'right' },
  primaryBtn: { backgroundColor: colors.primary, borderRadius: radii.md, paddingVertical: 14, alignItems: 'center', marginTop: spacing.md },
  primaryBtnText: { ...typography.button, color: colors.textPrimary },
  secondaryBtn: { backgroundColor: colors.surfaceMuted, borderRadius: radii.md, paddingVertical: 12, alignItems: 'center', marginTop: spacing.sm },
  secondaryBtnText: { ...typography.caption, fontWeight: '700', color: colors.textPrimary },
  dangerBtn: { backgroundColor: colors.errorBg, borderRadius: radii.md, paddingVertical: 12, alignItems: 'center', marginTop: spacing.sm },
  dangerBtnText: { ...typography.button, fontSize: 14, color: colors.error },
  row: { flexDirection: 'row-reverse', gap: spacing.sm, marginTop: spacing.sm, flexWrap: 'wrap' },
  smallBtn: { flex: 1, backgroundColor: colors.surfaceMuted, borderRadius: radii.sm, paddingVertical: 10, alignItems: 'center', minWidth: 90 },
  smallBtnText: { ...typography.caption, fontWeight: '600', color: colors.textPrimary },
  chipsWrap: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 6, marginBottom: spacing.sm },
  chip: { backgroundColor: colors.surfaceMuted, paddingHorizontal: 10, paddingVertical: 6, borderRadius: radii.full },
  chipActive: { backgroundColor: colors.primary },
  chipText: { ...typography.caption, color: colors.textPrimary, fontWeight: '600' },
  errorText: { ...typography.caption, color: colors.error, textAlign: 'right', marginBottom: spacing.sm },
  infoText: { ...typography.caption, color: colors.success, textAlign: 'right', marginBottom: spacing.xs },
});
