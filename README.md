# الكراسة الصفرا | El Korrasa El Safra

منصة اجتماعية مصرية متكاملة لتنظيم المناسبات العائلية والاجتماعية وإرسال واستقبال النقوط والهدايا النقدية إلكترونيًا بالجنيه المصري (`EGP`).

## هيكل المشروع
- `backend/`: خادم Node.js + Express + TypeScript + Prisma + PostgreSQL.
- `mobile/`: تطبيق الموبايل React Native + Expo + TypeScript (جميع الشاشات الـ 22 + RTL + Deep Linking + `eas.json`).
- `web/`: تطبيق Next.js + TypeScript ويشمل:
  - `/o/[slug]`: صفحة المناسبة العامة وإرسال النقوط لمن لا يملك التطبيق.
  - `/admin`: لوحة تحكم الإدارة.
- `PROGRESS.md`: سجل الإنجاز التفصيلي للمراحل التسع.

---

## التشغيل خطوة بخطوة

### 1. الخادم الخلفي (`backend/`)
```bash
cd backend
cp .env.example .env
# عدل DATABASE_URL في .env ليشير إلى قاعدة بيانات PostgreSQL الخاصة بك
npm install
npx prisma generate
npx prisma migrate dev --name init
npx prisma db seed
npm run dev
```
لتشغيل الاختبارات:
```bash
cd backend
npm run typecheck && npm test
```

### 2. تطبيق الويب ولوحة الإدارة (`web/`)
```bash
cd web
cp .env.example .env.local
npm install
npm run dev
```
- صفحة المناسبة العامة: `http://localhost:3000/o/<shareSlug>`
- لوحة تحكم الإدارة: `http://localhost:3000/admin`

### 3. تطبيق الموبايل (`mobile/`)
```bash
cd mobile
cp .env.example .env
npm install
npm start
```
لإنشاء نسخة Android أو iOS للنشر عبر Expo EAS:
```bash
npx eas build --platform android --profile production
npx eas build --platform ios --profile production
```
