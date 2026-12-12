import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export const DEFAULT_OCCASION_TYPES = [
  { slug: 'wedding', nameAr: 'الأفراح والزواج', nameEn: 'Wedding', icon: 'heart', colorHex: '#F5C518', sortOrder: 1 },
  { slug: 'engagement', nameAr: 'الخطوبة', nameEn: 'Engagement', icon: 'ring', colorHex: '#E8A838', sortOrder: 2 },
  { slug: 'katb-ketab', nameAr: 'كتب الكتاب', nameEn: 'Katb Ketab', icon: 'book', colorHex: '#D9A700', sortOrder: 3 },
  { slug: 'sebou', nameAr: 'السبوع واستقبال المولود', nameEn: 'Newborn Sebou', icon: 'baby', colorHex: '#64B5F6', sortOrder: 4 },
  { slug: 'aqiqah', nameAr: 'العقيقة', nameEn: 'Aqiqah', icon: 'gift', colorHex: '#4DB6AC', sortOrder: 5 },
  { slug: 'birthday', nameAr: 'أعياد الميلاد', nameEn: 'Birthday', icon: 'cake', colorHex: '#FF8A65', sortOrder: 6 },
  { slug: 'graduation', nameAr: 'التخرج والنجاح', nameEn: 'Graduation', icon: 'award', colorHex: '#9575CD', sortOrder: 7 },
  { slug: 'business-opening', nameAr: 'افتتاح مشروع أو محل', nameEn: 'Business Opening', icon: 'store', colorHex: '#81C784', sortOrder: 8 },
  { slug: 'family-gathering', nameAr: 'المناسبات العائلية', nameEn: 'Family Gathering', icon: 'users', colorHex: '#FFB74D', sortOrder: 9 },
  { slug: 'other', nameAr: 'مناسبات أخرى', nameEn: 'Other', icon: 'sparkles', colorHex: '#90A4AE', sortOrder: 10 },
];

async function main() {
  for (const t of DEFAULT_OCCASION_TYPES) {
    await prisma.occasionType.upsert({
      where: { slug: t.slug },
      update: { nameAr: t.nameAr, nameEn: t.nameEn, sortOrder: t.sortOrder },
      create: t,
    });
  }

  const roles = [
    { name: 'SUPER_ADMIN', description: 'صلاحيات كاملة للنظام', permissions: ['*'] },
    {
      name: 'FINANCE_ADMIN',
      description: 'إدارة المدفوعات والتسويات والاسترداد',
      permissions: ['payments:read', 'payments:refund', 'reports:finance', 'settings:fees'],
    },
    {
      name: 'MODERATOR',
      description: 'مراجعة البلاغات والمحتوى والمستخدمين',
      permissions: ['users:read', 'users:suspend', 'occasions:moderate', 'reports:resolve'],
    },
    {
      name: 'SUPPORT',
      description: 'دعم المستخدمين والاطلاع على الحالات',
      permissions: ['users:read', 'occasions:read', 'payments:read', 'reports:read'],
    },
  ];

  for (const r of roles) {
    await prisma.adminRole.upsert({
      where: { name: r.name },
      update: { permissions: r.permissions, description: r.description },
      create: r,
    });
  }

  await prisma.systemSetting.upsert({
    where: { key: 'service_fee_policy' },
    update: {},
    create: {
      key: 'service_fee_policy',
      value: { percent: 2.5, fixedEgp: 3.0, minAmountEgp: 20, maxAmountEgp: 50000 },
      description: 'سياسة رسوم الخدمة والحد الأدنى والأقصى للنقوط بالجنيه المصري',
    },
  });

  console.log('✅ Seeded default Egyptian occasion types, admin roles, and system settings.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
