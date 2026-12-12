import React, { useEffect, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { apiRequest } from '../api/client';
import { colors, radii, spacing, typography } from '../theme/designSystem';

export function FriendsScreen({
  onOpenRequests,
  onOpenGroups,
  onBack,
}: {
  onOpenRequests: () => void;
  onOpenGroups: () => void;
  onBack: () => void;
}) {
  const [query, setQuery] = useState('');
  const [friends, setFriends] = useState<any[]>([]);
  const [results, setResults] = useState<any[]>([]);

  useEffect(() => {
    apiRequest<any[]>('/api/v1/social/friends').then(setFriends).catch(() => {});
  }, []);

  async function handleSearch() {
    if (query.trim().length < 2) return;
    const data = await apiRequest<any[]>(`/api/v1/users/search?q=${encodeURIComponent(query)}`);
    setResults(data);
  }

  async function handleAddFriend(receiverId: string) {
    await apiRequest('/api/v1/social/friends/request', {
      method: 'POST',
      body: JSON.stringify({ receiverId }),
    });
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <TouchableOpacity onPress={onBack} style={styles.backBtn}>
        <Text style={styles.backText}>← رجوع</Text>
      </TouchableOpacity>
      <View style={styles.row}>
        <TouchableOpacity style={styles.tabBtn} onPress={onOpenRequests}>
          <Text style={styles.tabText}>طلبات الصداقة</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.tabBtn} onPress={onOpenGroups}>
          <Text style={styles.tabText}>المجموعات</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.card}>
        <Text style={styles.title}>البحث عن أصدقاء</Text>
        <TextInput
          style={styles.input}
          placeholder="ابحث بالاسم أو رقم الهاتف"
          value={query}
          onChangeText={setQuery}
          textAlign="right"
        />
        <TouchableOpacity style={styles.primaryBtn} onPress={handleSearch}>
          <Text style={styles.primaryBtnText}>بحث</Text>
        </TouchableOpacity>

        {results.map((u) => (
          <View key={u.id} style={styles.itemRow}>
            <TouchableOpacity style={styles.smallBtn} onPress={() => handleAddFriend(u.id)}>
              <Text style={styles.smallBtnText}>إضافة</Text>
            </TouchableOpacity>
            <Text style={styles.itemText}>{u.fullName}</Text>
          </View>
        ))}
      </View>

      <View style={styles.card}>
        <Text style={styles.title}>قائمة الأصدقاء ({friends.length})</Text>
        {friends.map((f) => (
          <Text key={f.id} style={styles.itemText}>
            • {f.fullName}
          </Text>
        ))}
      </View>
    </ScrollView>
  );
}

export function FriendRequestsScreen({ onBack }: { onBack: () => void }) {
  const [incoming, setIncoming] = useState<any[]>([]);

  useEffect(() => {
    apiRequest<{ incoming: any[] }>('/api/v1/social/friends/requests')
      .then((d) => setIncoming(d.incoming))
      .catch(() => {});
  }, []);

  async function respond(id: string, action: 'ACCEPTED' | 'REJECTED') {
    await apiRequest(`/api/v1/social/friends/requests/${id}/respond`, {
      method: 'POST',
      body: JSON.stringify({ action }),
    });
    setIncoming((prev) => prev.filter((r) => r.id !== id));
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <TouchableOpacity onPress={onBack} style={styles.backBtn}>
        <Text style={styles.backText}>← رجوع</Text>
      </TouchableOpacity>
      <View style={styles.card}>
        <Text style={styles.title}>طلبات الصداقة الواردة</Text>
        {incoming.map((r) => (
          <View key={r.id} style={styles.itemRow}>
            <View style={styles.row}>
              <TouchableOpacity style={styles.smallBtn} onPress={() => respond(r.id, 'ACCEPTED')}>
                <Text style={styles.smallBtnText}>قبول</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.smallBtn} onPress={() => respond(r.id, 'REJECTED')}>
                <Text style={styles.smallBtnText}>رفض</Text>
              </TouchableOpacity>
            </View>
            <Text style={styles.itemText}>{r.sender?.profile?.fullName}</Text>
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

export function GroupsScreen({ onBack }: { onBack: () => void }) {
  const [groups, setGroups] = useState<any[]>([]);
  const [name, setName] = useState('');

  useEffect(() => {
    apiRequest<any[]>('/api/v1/social/groups').then(setGroups).catch(() => {});
  }, []);

  async function createGroup() {
    if (!name.trim()) return;
    const g = await apiRequest('/api/v1/social/groups', {
      method: 'POST',
      body: JSON.stringify({ name }),
    });
    setGroups((prev) => [g, ...prev]);
    setName('');
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <TouchableOpacity onPress={onBack} style={styles.backBtn}>
        <Text style={styles.backText}>← رجوع</Text>
      </TouchableOpacity>
      <View style={styles.card}>
        <Text style={styles.title}>المجموعات (العائلة / الأصدقاء)</Text>
        <TextInput
          style={styles.input}
          placeholder="اسم المجموعة الجديدة"
          value={name}
          onChangeText={setName}
          textAlign="right"
        />
        <TouchableOpacity style={styles.primaryBtn} onPress={createGroup}>
          <Text style={styles.primaryBtnText}>إنشاء مجموعة</Text>
        </TouchableOpacity>
        {groups.map((g) => (
          <Text key={g.id} style={styles.itemText}>
            • {g.name} ({g.members?.length ?? 1} أعضاء)
          </Text>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.md },
  backBtn: { alignSelf: 'flex-end', marginBottom: spacing.sm },
  backText: { ...typography.button, fontSize: 14, color: colors.info },
  card: { backgroundColor: colors.surface, borderRadius: radii.lg, padding: spacing.lg, borderWidth: 1, borderColor: colors.border, marginBottom: spacing.md },
  title: { ...typography.h2, color: colors.textPrimary, textAlign: 'right', marginBottom: spacing.sm },
  input: { backgroundColor: colors.surfaceMuted, borderRadius: radii.sm, borderWidth: 1, borderColor: colors.border, padding: spacing.md, marginBottom: spacing.sm },
  primaryBtn: { backgroundColor: colors.primary, borderRadius: radii.md, paddingVertical: 12, alignItems: 'center', marginBottom: spacing.md },
  primaryBtnText: { ...typography.button, color: colors.textPrimary },
  row: { flexDirection: 'row-reverse', gap: spacing.sm, marginBottom: spacing.md },
  tabBtn: { flex: 1, backgroundColor: colors.surface, borderRadius: radii.md, padding: 12, alignItems: 'center', borderWidth: 1, borderColor: colors.border },
  tabText: { ...typography.caption, fontWeight: '700', color: colors.textPrimary },
  itemRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.border },
  itemText: { ...typography.body, color: colors.textPrimary, textAlign: 'right', marginTop: 4 },
  smallBtn: { backgroundColor: colors.primarySoft, paddingHorizontal: 12, paddingVertical: 6, borderRadius: radii.sm },
  smallBtnText: { ...typography.caption, fontWeight: '700', color: colors.textPrimary },
});
