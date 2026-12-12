import React, { useEffect, useState } from 'react';
import {
  Linking,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { apiRequest } from '../api/client';
import { colors, radii, spacing, typography } from '../theme/designSystem';

export function SendGiftScreen({
  occasionId,
  occasionTitle,
  onCheckoutReady,
  onBack,
}: {
  occasionId: string;
  occasionTitle: string;
  onCheckoutReady: (data: {
    receiptNumber: string;
    amountEgp: number;
    serviceFeeEgp: number;
    totalAmountEgp: number;
    checkoutUrl: string;
    status: string;
  }) => void;
  onBack: () => void;
}) {
  const [amountEgp, setAmountEgp] = useState('250');
  const [message, setMessage] = useState('');
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleProceed() {
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<any>('/api/v1/payments/gifts/initiate', {
        method: 'POST',
        body: JSON.stringify({
          occasionId,
          amountEgp: Number(amountEgp),
          isAnonymous,
          message: message || undefined,
          idempotencyKey: `mob-${occasionId}-${Date.now()}`,
        }),
      });
      onCheckoutReady(res);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <TouchableOpacity onPress={onBack} style={styles.backBtn}>
        <Text style={styles.backText}>← رجوع</Text>
      </TouchableOpacity>
      <View style={styles.card}>
        <Text style={styles.title}>ابعت نقوط</Text>
        <Text style={styles.subtitle}>المناسبة: {occasionTitle}</Text>
        {error && <Text style={styles.errorText}>{error}</Text>}
        <TextInput
          style={styles.input}
          placeholder="المبلغ بالجنيه المصري (مثال: 500)"
          keyboardType="numeric"
          value={amountEgp}
          onChangeText={setAmountEgp}
          textAlign="right"
        />
        <TextInput
          style={[styles.input, { minHeight: 80 }]}
          placeholder="رسالة تهنئة اختيارية"
          multiline
          value={message}
          onChangeText={setMessage}
          textAlign="right"
        />
        <View style={styles.switchRow}>
          <Switch value={isAnonymous} onValueChange={setIsAnonymous} />
          <Text style={styles.switchLabel}>إخفاء اسمي وإرسال النقوط كفاعل خير</Text>
        </View>
        <TouchableOpacity style={styles.primaryBtn} onPress={handleProceed} disabled={loading}>
          <Text style={styles.primaryBtnText}>
            {loading ? 'جاري التحويل لبوابة الدفع...' : 'مراجعة والانتقال لبوابة الدفع'}
          </Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

export function PaymentConfirmScreen({
  checkoutData,
  onViewReceipt,
  onBack,
}: {
  checkoutData: {
    receiptNumber: string;
    amountEgp: number;
    serviceFeeEgp: number;
    totalAmountEgp: number;
    checkoutUrl: string;
    status: string;
  };
  onViewReceipt: (receiptNumber: string) => void;
  onBack: () => void;
}) {
  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <TouchableOpacity onPress={onBack} style={styles.backBtn}>
        <Text style={styles.backText}>← رجوع</Text>
      </TouchableOpacity>
      <View style={styles.card}>
        <Text style={styles.title}>مراجعة وتأكيد الدفع</Text>
        <Text style={styles.rowText}>قيمة النقوط: {checkoutData.amountEgp} ج.م</Text>
        <Text style={styles.rowText}>رسوم الخدمة: {checkoutData.serviceFeeEgp} ج.م</Text>
        <Text style={styles.totalText}>الإجمالي المطلوب: {checkoutData.totalAmountEgp} ج.م</Text>
        <Text style={styles.noteText}>
          لا يتم تأكيد العملية إلا بعد استلام إشعار موثق (Webhook) من مزود الدفع.
        </Text>
        <TouchableOpacity
          style={styles.primaryBtn}
          onPress={() => Linking.openURL(checkoutData.checkoutUrl)}
        >
          <Text style={styles.primaryBtnText}>فتح صفحة الدفع الآمنة</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.secondaryBtn}
          onPress={() => onViewReceipt(checkoutData.receiptNumber)}
        >
          <Text style={styles.secondaryBtnText}>عرض حالة الإيصال الإلكتروني</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

export function ElectronicReceiptScreen({
  receiptNumber,
  onBack,
}: {
  receiptNumber: string;
  onBack: () => void;
}) {
  const [receipt, setReceipt] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiRequest(`/api/v1/payments/receipts/${receiptNumber}`)
      .then(setReceipt)
      .catch((e) => setError(e.message));
  }, [receiptNumber]);

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <TouchableOpacity onPress={onBack} style={styles.backBtn}>
        <Text style={styles.backText}>← رجوع</Text>
      </TouchableOpacity>
      <View style={styles.card}>
        <Text style={styles.title}>الإيصال الإلكتروني</Text>
        {error && <Text style={styles.errorText}>{error}</Text>}
        {receipt && (
          <>
            <Text style={styles.rowText}>رقم الإيصال: {receipt.receiptNumber}</Text>
            <Text style={styles.rowText}>المناسبة: {receipt.occasionTitle}</Text>
            <Text style={styles.rowText}>المستلم: {receipt.recipientName}</Text>
            <Text style={styles.rowText}>المرسل: {receipt.senderName}</Text>
            <Text style={styles.rowText}>المبلغ: {receipt.amountEgp} ج.م</Text>
            <Text style={styles.totalText}>حالة الدفع: {receipt.paymentStatus}</Text>
          </>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.md },
  backBtn: { alignSelf: 'flex-end', marginBottom: spacing.sm },
  backText: { ...typography.button, fontSize: 14, color: colors.info },
  card: { backgroundColor: colors.surface, borderRadius: radii.lg, padding: spacing.lg, borderWidth: 1, borderColor: colors.border },
  title: { ...typography.h2, color: colors.textPrimary, textAlign: 'right', marginBottom: spacing.xs },
  subtitle: { ...typography.body, color: colors.textSecondary, textAlign: 'right', marginBottom: spacing.md },
  input: { backgroundColor: colors.surfaceMuted, borderRadius: radii.sm, borderWidth: 1, borderColor: colors.border, padding: spacing.md, marginBottom: spacing.sm },
  switchRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginVertical: spacing.sm },
  switchLabel: { ...typography.body, color: colors.textPrimary },
  primaryBtn: { backgroundColor: colors.primary, borderRadius: radii.md, paddingVertical: 14, alignItems: 'center', marginTop: spacing.md },
  primaryBtnText: { ...typography.button, color: colors.textPrimary },
  secondaryBtn: { backgroundColor: colors.surfaceMuted, borderRadius: radii.md, paddingVertical: 12, alignItems: 'center', marginTop: spacing.sm },
  secondaryBtnText: { ...typography.caption, fontWeight: '700', color: colors.textPrimary },
  rowText: { ...typography.body, color: colors.textPrimary, textAlign: 'right', marginBottom: 6 },
  totalText: { ...typography.h3, color: colors.success, textAlign: 'right', marginVertical: spacing.sm },
  noteText: { ...typography.caption, color: colors.textSecondary, textAlign: 'right' },
  errorText: { ...typography.caption, color: colors.error, textAlign: 'right', marginBottom: spacing.sm },
});
