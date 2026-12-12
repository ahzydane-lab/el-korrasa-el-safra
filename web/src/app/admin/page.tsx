'use client';

import React, { useState } from 'react';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

interface DashboardStats {
  totalUsers: number;
  activeUsers: number;
  totalOccasions: number;
  totalPayments: number;
  successfulCount: number;
  failedCount: number;
  totalVolumeEgp: number;
}

export default function AdminDashboardPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [token, setToken] = useState<string | null>(null);
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      const res = await fetch(`${API_BASE}/api/v1/admin/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!data.success) {
        setError(data.error?.message || 'فشل تسجيل الدخول');
        return;
      }
      setToken(data.data.token);

      const dashRes = await fetch(`${API_BASE}/api/v1/admin/dashboard`, {
        headers: { Authorization: `Bearer ${data.data.token}` },
      });
      const dashData = await dashRes.json();
      if (dashData.success) setStats(dashData.data);
    } catch {
      setError('تعذر الاتصال بالخادم');
    }
  }

  return (
    <main style={{ maxWidth: '960px', margin: '0 auto', padding: '24px' }}>
      <h1 style={{ fontSize: '26px', marginBottom: '20px' }}>لوحة تحكم الإدارة — الكراسة الصفرا</h1>

      {!token ? (
        <form
          onSubmit={handleLogin}
          style={{
            maxWidth: '420px',
            backgroundColor: '#FFFFFF',
            padding: '24px',
            borderRadius: '16px',
            border: '1px solid #EAE4D3',
            display: 'grid',
            gap: '12px',
          }}
        >
          <h2 style={{ margin: 0, fontSize: '18px' }}>تسجيل دخول المشرفين</h2>
          {error && <div style={{ color: '#C64646' }}>{error}</div>}
          <input
            type="email"
            required
            placeholder="البريد الإلكتروني للمشرف"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            style={{ padding: '10px', borderRadius: '10px', border: '1px solid #EAE4D3' }}
          />
          <input
            type="password"
            required
            placeholder="كلمة المرور"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            style={{ padding: '10px', borderRadius: '10px', border: '1px solid #EAE4D3' }}
          />
          <button
            type="submit"
            style={{
              backgroundColor: '#F5C518',
              color: '#1E1E1E',
              border: 'none',
              borderRadius: '10px',
              padding: '12px',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            دخول لوحة الإدارة
          </button>
        </form>
      ) : (
        <section style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '16px' }}>
          <div style={{ backgroundColor: '#FFFFFF', padding: '20px', borderRadius: '16px', border: '1px solid #EAE4D3' }}>
            <div style={{ color: '#5C5A52', fontSize: '14px' }}>إجمالي المستخدمين</div>
            <strong style={{ fontSize: '24px' }}>{stats?.totalUsers ?? 0}</strong>
          </div>
          <div style={{ backgroundColor: '#FFFFFF', padding: '20px', borderRadius: '16px', border: '1px solid #EAE4D3' }}>
            <div style={{ color: '#5C5A52', fontSize: '14px' }}>المناسبات</div>
            <strong style={{ fontSize: '24px' }}>{stats?.totalOccasions ?? 0}</strong>
          </div>
          <div style={{ backgroundColor: '#FFFFFF', padding: '20px', borderRadius: '16px', border: '1px solid #EAE4D3' }}>
            <div style={{ color: '#5C5A52', fontSize: '14px' }}>العمليات الناجحة</div>
            <strong style={{ fontSize: '24px', color: '#2E7D5B' }}>{stats?.successfulCount ?? 0}</strong>
          </div>
          <div style={{ backgroundColor: '#FFFFFF', padding: '20px', borderRadius: '16px', border: '1px solid #EAE4D3' }}>
            <div style={{ color: '#5C5A52', fontSize: '14px' }}>إجمالي المبالغ (EGP)</div>
            <strong style={{ fontSize: '24px' }}>{stats?.totalVolumeEgp ?? 0} ج.م</strong>
          </div>
        </section>
      )}
    </main>
  );
}
