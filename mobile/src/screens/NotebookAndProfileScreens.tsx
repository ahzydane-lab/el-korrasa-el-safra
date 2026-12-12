import React, { useEffect, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { apiRequest } from '../api/client';
import { useAuthStore } from '../store/authStore';
import { colors, radii, spacing, typography } from '../theme/designSystem';

export function NotificationsScreen({ onBack }: { onBack: () => void }) {
  const [items, setItems] = useState<any[]>([]);

  useEffect(() => {
    apiRequest<any[]>('/api/v1/notifications').then(setItems).catch(() => {});
  }, []);

  async function markRead(id: string) {
    await apiRequest(`/api/v1/notifications/${id}/read`, { method: 'PATCH' });
    setItems((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <TouchableOpacity onPress={onBack} style={styles.backBtn}>
        <Text style={styles.backText}>← رجوع</Text>
      </TouchableOpacity>
      <Text style={styles.title}>الإشعارات</Text>
      {items.map((n) => (
        <TouchableOpacity
          key={n.id}
          style={[styles.card, !n.isRead && { borderColor: colors.primary }]}
          onPress={() => markRead(n.id)}
        >
          <Text style={styles.itemTitle}>{n.title}</Text>
          <Text style={styles.itemBody}>{n.body}</Text>
        </TouchableOpacity>
      ))}
    </ScrollView>
  );
}

export function NotebookScreen({
  onOpenReceipt,
  onBack,
}: {
  onOpenReceipt: (receiptNumber: string) => void;
  onBack: () => void;
}) {
  const [tab, setTab] = useState<'stats' | 'sent' | 'received' | 'occasions'>('stats');
  const [stats, setStats] = useState<any>(null);
  const [sent, setSent] = useState<any[]>([]);
  const [received, setReceived] = useState<any[]>([]);
  const [occasions, setOccasions] = useState<any[]>([]);

  useEffect(() => {
    apiRequest('/api/v1/notebook/stats').then(setStats).catch(() => {});
    apiRequest<any[]>('/api/v1/notebook/gifts/sent').then(setSent).catch(() => {});
    apiRequest<any[]>('/api/v1/notebook/gifts/received').then(setReceived).catch(() => {});
    apiRequest<any[]>('/api/v1/notebook/occasions').then(setOccasions).catch(() => {});
  }, []);

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <TouchableOpacity onPress={onBack} style={styles.backBtn}>
        <Text style={styles.backText}>← رجوع</Text>
      </TouchableOpacity>
      <Text style={styles.title}>كراستي 📒</Text>

      <View style={styles.tabsRow}>
        {(
          [
            ['stats', 'الإحصائيات'],
            ['occasions', 'مناسباتي'],
            ['sent', 'المرسلة'],
            ['received', 'المستلمة'],
          ] as const
        ).map(([key, label]) => (
          <TouchableOpacity
            key={key}
            style={[styles.tab, tab === key && styles.tabActive]}
            onPress={() => setTab(key)}
          >
            <Text style={styles.tabText}>{label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {tab === 'stats' && stats && (
        <View style={styles.card}>
          <Text style={styles.itemTitle}>إجمالي النقوط المرسلة: {stats.totalSentEgp} ج.م</Text>
          <Text style={styles.itemTitle}>إجمالي النقوط المستلمة: {stats.totalReceivedEgp} ج.م</Text>
          <Text style={styles.itemBody}>عدد مناسباتي: {stats.totalOccasions}</Text>
          <Text style={styles.itemBody}>المناسبات القادمة: {stats.upcomingOccasions}</Text>
        </View>
      )}

      {tab === 'sent' &&
        sent.map((g) => (
          <TouchableOpacity
            key={g.id}
            style={styles.card}
            onPress={() => onOpenReceipt(g.receiptNumber)}
          >
            <Text style={styles.itemTitle}>{g.occasion?.title} — {g.amountEgp} ج.م</Text>
            <Text style={styles.itemBody}>الحالة: {g.payment?.status}</Text>
          </TouchableOpacity>
        ))}

      {tab === 'received' &&
        received.map((g) => (
          <View key={g.id} style={styles.card}>
            <Text style={styles.itemTitle}>من: {g.senderDisplayName} — {g.amountEgp} ج.م</Text>
            <Text style={styles.itemBody}>{g.occasion?.title} • {g.status}</Text>
            {g.message && <Text style={styles.itemBody}>"{g.message}"</Text>}
          </View>
        ))}

      {tab === 'occasions' &&
        occasions.map((o) => (
          <View key={o.id} style={styles.card}>
            <Text style={styles.itemTitle}>{o.title}</Text>
            <Text style={styles.itemBody}>
              {new Date(o.eventDate).toLocaleDateString('ar-EG')} • {o.venueAddress}
            </Text>
          </View>
        ))}
    </ScrollView>
  );
}

export function ProfileScreen({
  onOpenSettings,
  onBack,
}: {
  onOpenSettings: () => void;
  onBack: () => void;
}) {
  const [fullName, setFullName] = useState('');
  const [bio, setBio] = useState('');
  const [city, setCity] = useState('');
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    apiRequest<any>('/api/v1/users/me')
      .then((u) => {
        setFullName(u.profile?.fullName ?? '');
        setBio(u.profile?.bio ?? '');
        setCity(u.profile?.city ?? '');
      })
      .catch(() => {});
  }, []);

  async function handleSave() {
    await apiRequest('/api/v1/users/me', {
      method: 'PATCH',
      body: JSON.stringify({ fullName, bio, city }),
    });
    setSavedMsg('تم حفظ البيانات الشخصية');
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <TouchableOpacity onPress={onBack} style={styles.backBtn}>
        <Text style={styles.backText}>← رجوع</Text>
      </TouchableOpacity>
      <View style={styles.card}>
        <Text style={styles.title}>الملف الشخصي</Text>
        {savedMsg && <Text style={styles.successText}>{savedMsg}</Text>}
        <TextInput style={styles.input} placeholder="الاسم الكامل" value={fullName} onChangeText={setFullName} textAlign="right" />
        <TextInput style={styles.input} placeholder="النبذة الشخصية" value={bio} onChangeText={setBio} textAlign="right" />
        <TextInput style={styles.input} placeholder="المدينة" value={city} onChangeText={setCity} textAlign="right" />
        <TouchableOpacity style={styles.primaryBtn} onPress={handleSave}>
          <Text style={styles.primaryBtnText}>حفظ التعديلات</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.secondaryBtn} onPress={onOpenSettings}>
          <Text style={styles.secondaryBtnText}>الإعدادات والخصوصية والدعم</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

export function SettingsScreen({
  onOpenPrivacy,
  onOpenHelp,
  onOpenReport,
  onLoggedOut,
  onBack,
}: {
  onOpenPrivacy: () => void;
  onOpenHelp: () => void;
  onOpenReport: () => void;
  onLoggedOut: () => void;
  onBack: () => void;
}) {
  const clearSession = useAuthStore((s) => s.clearSession);
  const [pushEnabled, setPushEnabled] = useState(true);

  async function togglePush(val: boolean) {
    setPushEnabled(val);
    await apiRequest('/api/v1/notifications/settings', {
      method: 'PATCH',
      body: JSON.stringify({ pushEnabled: val }),
    }).catch(() => {});
  }

  async function handleLogout() {
    await apiRequest('/api/v1/auth/logout', { method: 'POST' }).catch(() => {});
    clearSession();
    onLoggedOut();
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <TouchableOpacity onPress={onBack} style={styles.backBtn}>
        <Text style={styles.backText}>← رجوع</Text>
      </TouchableOpacity>
      <View style={styles.card}>
        <Text style={styles.title}>الإعدادات</Text>
        <View style={styles.switchRow}>
          <Switch value={pushEnabled} onValueChange={togglePush} />
          <Text style={styles.itemBody}>تفعيل الإشعارات الفورية</Text>
        </View>
        <TouchableOpacity style={styles.secondaryBtn} onPress={onOpenPrivacy}>
          <Text style={styles.secondaryBtnText}>الخصوصية وحذف الحساب</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.secondaryBtn} onPress={onOpenHelp}>
          <Text style={styles.secondaryBtnText}>المساعدة والدعم</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.secondaryBtn} onPress={onOpenReport}>
          <Text style={styles.secondaryBtnText}>الإبلاغ عن مشكلة</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.dangerBtn} onPress={handleLogout}>
          <Text style={styles.dangerBtnText}>تسجيل الخروج</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

export function PrivacyScreen({
  onDeleted,
  onBack,
}: {
  onDeleted: () => void;
  onBack: () => void;
}) {
  const clearSession = useAuthStore((s) => s.clearSession);
  const [allowSearchByPhone, setAllowSearchByPhone] = useState(true);

  async function toggleSearch(val: boolean) {
    setAllowSearchByPhone(val);
    await apiRequest('/api/v1/users/me', {
      method: 'PATCH',
      body: JSON.stringify({ allowSearchByPhone: val }),
    }).catch(() => {});
  }

  async function deleteAccount() {
    await apiRequest('/api/v1/users/me', { method: 'DELETE' });
    clearSession();
    onDeleted();
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <TouchableOpacity onPress={onBack} style={styles.backBtn}>
        <Text style={styles.backText}>← رجوع</Text>
      </TouchableOpacity>
      <View style={styles.card}>
        <Text style={styles.title}>الخصوصية</Text>
        <View style={styles.switchRow}>
          <Switch value={allowSearchByPhone} onValueChange={toggleSearch} />
          <Text style={styles.itemBody}>السماح بالبحث عني برقم الهاتف</Text>
        </View>
        <TouchableOpacity style={styles.dangerBtn} onPress={deleteAccount}>
          <Text style={styles.dangerBtnText}>حذف الحساب نهائيًا</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

export function HelpSupportScreen({ onBack }: { onBack: () => void }) {
  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <TouchableOpacity onPress={onBack} style={styles.backBtn}>
        <Text style={styles.backText}>← رجوع</Text>
      </TouchableOpacity>
      <View style={styles.card}>
        <Text style={styles.title}>المساعدة والدعم</Text>
        <Text style={styles.itemBody}>
          • يمكنك إنشاء مناسبة جديدة وتحديد من يراها (عامة بالرابط، الأصدقاء، أو المدعوين فقط).
        </Text>
        <Text style={styles.itemBody}>
          • تتم عمليات النقوط عبر مزودي دفع مرخصين في مصر ولا يتم تأكيد الدفع إلا بإيصال إلكتروني موثق.
        </Text>
      </View>
    </ScrollView>
  );
}

export function ReportProblemScreen({ onBack }: { onBack: () => void }) {
  const [reason, setReason] = useState('');
  const [details, setDetails] = useState('');
  const [sent, setSent] = useState(false);

  async function submitReport() {
    await apiRequest('/api/v1/users/reports', {
      method: 'POST',
      body: JSON.stringify({ targetType: 'USER', reason, details }),
    });
    setSent(true);
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <TouchableOpacity onPress={onBack} style={styles.backBtn}>
        <Text style={styles.backText}>← رجوع</Text>
      </TouchableOpacity>
      <View style={styles.card}>
        <Text style={styles.title}>الإبلاغ عن مشكلة</Text>
        {sent && <Text style={styles.successText}>تم إرسال البلاغ لفريق الدعم بنجاح</Text>}
        <TextInput style={styles.input} placeholder="عنوان المشكلة" value={reason} onChangeText={setReason} textAlign="right" />
        <TextInput style={[styles.input, { minHeight: 90 }]} placeholder="التفاصيل" multiline value={details} onChangeText={setDetails} textAlign="right" />
        <TouchableOpacity style={styles.primaryBtn} onPress={submitReport}>
          <Text style={styles.primaryBtnText}>إرسال البلاغ</Text>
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
  title: { ...typography.h2, color: colors.textPrimary, textAlign: 'right', marginBottom: spacing.md },
  card: { backgroundColor: colors.surface, borderRadius: radii.lg, padding: spacing.lg, borderWidth: 1, borderColor: colors.border, marginBottom: spacing.sm },
  itemTitle: { ...typography.h3, color: colors.textPrimary, textAlign: 'right', marginBottom: 4 },
  itemBody: { ...typography.body, color: colors.textSecondary, textAlign: 'right', marginBottom: 4 },
  tabsRow: { flexDirection: 'row-reverse', gap: 6, marginBottom: spacing.md },
  tab: { flex: 1, backgroundColor: colors.surface, paddingVertical: 8, borderRadius: radii.sm, alignItems: 'center', borderWidth: 1, borderColor: colors.border },
  tabActive: { backgroundColor: colors.primary },
  tabText: { ...typography.caption, fontWeight: '700', color: colors.textPrimary },
  input: { backgroundColor: colors.surfaceMuted, borderRadius: radii.sm, borderWidth: 1, borderColor: colors.border, padding: spacing.md, marginBottom: spacing.sm },
  primaryBtn: { backgroundColor: colors.primary, borderRadius: radii.md, paddingVertical: 14, alignItems: 'center', marginTop: spacing.sm },
  primaryBtnText: { ...typography.button, color: colors.textPrimary },
  secondaryBtn: { backgroundColor: colors.surfaceMuted, borderRadius: radii.md, paddingVertical: 12, alignItems: 'center', marginTop: spacing.sm },
  secondaryBtnText: { ...typography.caption, fontWeight: '700', color: colors.textPrimary },
  dangerBtn: { backgroundColor: colors.errorBg, borderRadius: radii.md, paddingVertical: 12, alignItems: 'center', marginTop: spacing.md },
  dangerBtnText: { ...typography.button, fontSize: 14, color: colors.error },
  switchRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.sm },
  successText: { ...typography.caption, color: colors.success, textAlign: 'right', marginBottom: spacing.sm },
});
