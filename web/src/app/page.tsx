import React from 'react';

export default function HomePage() {
  return (
    <main
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '24px',
      }}
    >
      <section
        style={{
          maxWidth: '560px',
          width: '100%',
          backgroundColor: '#FFFFFF',
          border: '1px solid #EAE4D3',
          borderRadius: '20px',
          padding: '32px',
          boxShadow: '0 4px 16px rgba(30,30,30,0.06)',
        }}
      >
        <span
          style={{
            display: 'inline-block',
            backgroundColor: '#F5C518',
            color: '#1E1E1E',
            fontWeight: 700,
            padding: '6px 14px',
            borderRadius: '999px',
            fontSize: '14px',
            marginBottom: '16px',
          }}
        >
          الكراسة الصفرا | El Korrasa El Safra
        </span>
        <h1 style={{ fontSize: '28px', margin: '0 0 12px 0' }}>
          منصة المناسبات والنقوط الإلكترونية في مصر
        </h1>
        <p style={{ color: '#5C5A52', lineHeight: 1.7, margin: 0 }}>
          واجهة الويب جاهزة لاستضافة صفحات المناسبات العامة ولوحة تحكم الإدارة.
        </p>
      </section>
    </main>
  );
}
