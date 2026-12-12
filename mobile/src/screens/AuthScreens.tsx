import React, { useState } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { apiRequest } from '../api/client';
import { useAuthStore, AuthUser } from '../store/authStore';
import { colors, radii, spacing, typography } from '../theme/designSystem';

export function SplashScreen({ onFinish }: { onFinish: () => void }) {
  React.useEffect(() => {
    const t = setTimeout(onFinish, 1200);
    return () => clearTimeout(t);
  }, [onFinish]);

  return (
    <View style={[styles.centerScreen, { backgroundColor: colors.primary }]}>
      <Text style={styles.splashLogo}>📒</Text>
      <Text style={styles.splashTitle}>الكراسة الصفرا</Text>
      <Text style={styles.splashSub}>مناسباتك ونقوطك في مكان واحد</Text>
    </View>
  );
}

export function OnboardingScreen({
  onGoLogin,
  onGoRegister,
}: {
  onGoLogin: () => void;
  onGoRegister: () => void;
}) {
  const slides = [
    'نظم مناسباتك العائلية والاجتماعية وشاركها بسهولة مع أهلك وأصحابك.',
    'استقبل وأرسل النقوط بالجنيه المصري بأمان كامل عبر بوابات دفع معتمدة.',
    'احتفظ بسجل كامل لكل مناسباتك ونقوطك المرسلة والمستلمة في كراستك.',
  ];
  const [step, setStep] = useState(0);

  return (
    <View style={styles.container}>
      <View style={styles.card}>
        <Text style={styles.badge}>مرحباً بك في الكراسة الصفرا</Text>
        <Text style={styles.title}>{slides[step]}</Text>
        <View style={styles.dotsRow}>
          {slides.map((_, i) => (
            <View
              key={i}
              style={[styles.dot, i === step ? styles.dotActive : undefined]}
            />
          ))}
        </View>
        {step < slides.length - 1 ? (
          <TouchableOpacity style={styles.primaryBtn} onPress={() => setStep(step + 1)}>
            <Text style={styles.primaryBtnText}>التالي</Text>
          </TouchableOpacity>
        ) : (
          <>
            <TouchableOpacity style={styles.primaryBtn} onPress={onGoRegister}>
              <Text style={styles.primaryBtnText}>إنشاء حساب جديد</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.secondaryBtn} onPress={onGoLogin}>
              <Text style={styles.secondaryBtnText}>لدي حساب بالفعل (تسجيل الدخول)</Text>
            </TouchableOpacity>
          </>
        )}
      </View>
    </View>
  );
}

export function LoginScreen({
  onOtpSent,
  onGoRegister,
}: {
  onOtpSent: (phone: string, purpose: 'LOGIN', devCode?: string) => void;
  onGoRegister: () => void;
}) {
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleLogin() {
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<{ devCode?: string }>('/api/v1/auth/otp/request', {
        method: 'POST',
        body: JSON.stringify({ phoneNumber: phone, purpose: 'LOGIN' }),
      });
      onOtpSent(phone, 'LOGIN', res?.devCode);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <View style={styles.container}>
      <View style={styles.card}>
        <Text style={styles.title}>تسجيل الدخول</Text>
        <Text style={styles.subtitle}>أدخل رقم هاتفك المصري لاستلام رمز التحقق</Text>
        {error && <Text style={styles.errorText}>{error}</Text>}
        <TextInput
          style={styles.input}
          placeholder="01012345678"
          keyboardType="phone-pad"
          value={phone}
          onChangeText={setPhone}
          textAlign="right"
        />
        <TouchableOpacity style={styles.primaryBtn} onPress={handleLogin} disabled={loading}>
          {loading ? (
            <ActivityIndicator color={colors.textPrimary} />
          ) : (
            <Text style={styles.primaryBtnText}>إرسال رمز التحقق</Text>
          )}
        </TouchableOpacity>
        <TouchableOpacity style={styles.linkBtn} onPress={onGoRegister}>
          <Text style={styles.linkText}>مستخدم جديد؟ أنشئ حسابك الآن</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

export function RegisterScreen({
  onOtpSent,
  onGoLogin,
}: {
  onOtpSent: (
    phone: string,
    purpose: 'REGISTER',
    devCode?: string,
    extra?: { fullName: string; username?: string }
  ) => void;
  onGoLogin: () => void;
}) {
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleRegister() {
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<{ devCode?: string }>('/api/v1/auth/otp/request', {
        method: 'POST',
        body: JSON.stringify({ phoneNumber: phone, purpose: 'REGISTER' }),
      });
      onOtpSent(phone, 'REGISTER', res?.devCode, {
        fullName,
        username: username.trim() || undefined,
      });
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <View style={styles.container}>
      <View style={styles.card}>
        <Text style={styles.title}>إنشاء حساب جديد</Text>
        {error && <Text style={styles.errorText}>{error}</Text>}
        <TextInput
          style={styles.input}
          placeholder="الاسم الكامل"
          value={fullName}
          onChangeText={setFullName}
          textAlign="right"
        />
        <TextInput
          style={styles.input}
          placeholder="اسم المستخدم (إنجليزي اختياري)"
          value={username}
          onChangeText={setUsername}
          autoCapitalize="none"
          textAlign="right"
        />
        <TextInput
          style={styles.input}
          placeholder="رقم الهاتف المصري (010...)"
          keyboardType="phone-pad"
          value={phone}
          onChangeText={setPhone}
          textAlign="right"
        />
        <TouchableOpacity style={styles.primaryBtn} onPress={handleRegister} disabled={loading}>
          {loading ? (
            <ActivityIndicator color={colors.textPrimary} />
          ) : (
            <Text style={styles.primaryBtnText}>متابعة والتحقق</Text>
          )}
        </TouchableOpacity>
        <TouchableOpacity style={styles.linkBtn} onPress={onGoLogin}>
          <Text style={styles.linkText}>لديك حساب؟ سجل الدخول</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

export function OtpVerificationScreen({
  phoneNumber,
  purpose,
  devCodeHint,
  registrationExtra,
  onSuccess,
  onBack,
}: {
  phoneNumber: string;
  purpose: 'LOGIN' | 'REGISTER' | 'ACCOUNT_RECOVERY';
  devCodeHint?: string;
  registrationExtra?: { fullName: string; username?: string };
  onSuccess: () => void;
  onBack: () => void;
}) {
  const [code, setCode] = useState(devCodeHint ?? '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const setSession = useAuthStore((s) => s.setSession);

  async function handleVerify() {
    setLoading(true);
    setError(null);
    try {
      const data = await apiRequest<{
        accessToken: string;
        refreshToken: string;
        user: AuthUser;
      }>('/api/v1/auth/otp/verify', {
        method: 'POST',
        body: JSON.stringify({
          phoneNumber,
          code,
          purpose,
          ...registrationExtra,
        }),
      });
      setSession(data.accessToken, data.refreshToken, data.user);
      onSuccess();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <View style={styles.container}>
      <View style={styles.card}>
        <Text style={styles.title}>التحقق من OTP</Text>
        <Text style={styles.subtitle}>أدخل الرمز المكون من 6 أرقام المرسل إلى {phoneNumber}</Text>
        {devCodeHint && (
          <Text style={styles.hintText}>رمز التطوير التجريبي: {devCodeHint}</Text>
        )}
        {error && <Text style={styles.errorText}>{error}</Text>}
        <TextInput
          style={styles.input}
          placeholder="123456"
          keyboardType="number-pad"
          maxLength={6}
          value={code}
          onChangeText={setCode}
          textAlign="center"
        />
        <TouchableOpacity style={styles.primaryBtn} onPress={handleVerify} disabled={loading}>
          {loading ? (
            <ActivityIndicator color={colors.textPrimary} />
          ) : (
            <Text style={styles.primaryBtnText}>تأكيد الرمز</Text>
          )}
        </TouchableOpacity>
        <TouchableOpacity style={styles.linkBtn} onPress={onBack}>
          <Text style={styles.linkText}>تعديل رقم الهاتف</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  centerScreen: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: spacing.lg },
  splashLogo: { fontSize: 64, marginBottom: spacing.md },
  splashTitle: { ...typography.h1, fontSize: 32, color: colors.textPrimary },
  splashSub: { ...typography.body, color: colors.textPrimary, marginTop: spacing.xs },
  container: { flex: 1, backgroundColor: colors.background, justifyContent: 'center', padding: spacing.lg },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  badge: {
    alignSelf: 'flex-end',
    backgroundColor: colors.primarySoft,
    color: colors.warning,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radii.full,
    marginBottom: spacing.md,
    fontWeight: '700',
  },
  title: { ...typography.h2, color: colors.textPrimary, textAlign: 'right', marginBottom: spacing.sm },
  subtitle: { ...typography.body, color: colors.textSecondary, textAlign: 'right', marginBottom: spacing.md },
  dotsRow: { flexDirection: 'row', justifyContent: 'center', gap: 8, marginVertical: spacing.md },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.border },
  dotActive: { width: 22, backgroundColor: colors.primary },
  input: {
    backgroundColor: colors.surfaceMuted,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    marginBottom: spacing.sm,
    fontSize: 16,
    color: colors.textPrimary,
  },
  primaryBtn: {
    backgroundColor: colors.primary,
    borderRadius: radii.md,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: spacing.sm,
  },
  primaryBtnText: { ...typography.button, color: colors.textPrimary },
  secondaryBtn: {
    backgroundColor: colors.surfaceMuted,
    borderRadius: radii.md,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: spacing.sm,
  },
  secondaryBtnText: { ...typography.button, fontSize: 14, color: colors.textPrimary },
  linkBtn: { marginTop: spacing.md, alignItems: 'center' },
  linkText: { ...typography.caption, color: colors.info, fontWeight: '600' },
  errorText: { ...typography.caption, color: colors.error, textAlign: 'right', marginBottom: spacing.sm },
  hintText: { ...typography.caption, color: colors.success, textAlign: 'right', marginBottom: spacing.sm },
});
