import type { Metadata } from 'next';
import React from 'react';

export const metadata: Metadata = {
  title: 'الكراسة الصفرا | El Korrasa El Safra',
  description: 'منصة مصرية لتنظيم المناسبات وإرسال واستقبال النقوط إلكترونيًا',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ar" dir="rtl">
      <body
        style={{
          margin: 0,
          backgroundColor: '#FFFDF5',
          color: '#1E1E1E',
          fontFamily: 'system-ui, -apple-system, Segoe UI, Tahoma, sans-serif',
        }}
      >
        {children}
      </body>
    </html>
  );
}
