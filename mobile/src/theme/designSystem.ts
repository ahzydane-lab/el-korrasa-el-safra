// نظام التصميم الموحد — الكراسة الصفرا (El Korrasa El Safra Design System)

export const colors = {
  // الألوان الأساسية للهوية
  primary: '#F5C518',        // الأصفر الرئيسي (الكراسة الصفرا)
  primaryDark: '#D9A700',    // أصفر داكن للضغط والتباين
  primarySoft: '#FFF6CC',    // أصفر فاتح للخلفيات التمييزية
  background: '#FFFDF5',     // الكريمي الدافئ للخلفيات
  surface: '#FFFFFF',        // الأبيض للمساحات الداخلية والبطاقات
  surfaceMuted: '#F7F4EA',   // كريمي رمادي خفيف للحقول

  // النصوص
  textPrimary: '#1E1E1E',    // أسود ناعم للعناوين والنصوص الأساسية
  textSecondary: '#5C5A52',  // رمادي دافئ للنصوص الفرعية
  textMuted: '#8E8B80',      // رمادي هادئ للتواريخ والتسميات

  // الحدود والفواصل
  border: '#EAE4D3',

  // ألوان الحالات الهادئة
  success: '#2E7D5B',
  successBg: '#EBF7F1',
  warning: '#B87A14',
  warningBg: '#FFF5E0',
  error: '#C64646',
  errorBg: '#FDECEC',
  info: '#2F6F9F',
  infoBg: '#ECF5FC',
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 40,
} as const;

export const radii = {
  sm: 8,
  md: 14,
  lg: 20,
  xl: 28,
  full: 999,
} as const;

export const typography = {
  h1: { fontSize: 26, fontWeight: '700' as const, lineHeight: 36 },
  h2: { fontSize: 20, fontWeight: '700' as const, lineHeight: 28 },
  h3: { fontSize: 17, fontWeight: '600' as const, lineHeight: 24 },
  body: { fontSize: 15, fontWeight: '400' as const, lineHeight: 22 },
  caption: { fontSize: 13, fontWeight: '400' as const, lineHeight: 18 },
  button: { fontSize: 16, fontWeight: '700' as const, lineHeight: 22 },
} as const;

export const shadows = {
  card: {
    shadowColor: '#1E1E1E',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
} as const;
