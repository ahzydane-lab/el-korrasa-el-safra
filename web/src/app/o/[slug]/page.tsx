'use client';

import React, { useEffect, useState } from 'react';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

interface OccasionPublic {
  id: string;
  title: string;
  honoreeNames: string;
  description?: string;
  eventDate: string;
  startTime: string;
  venueAddress: string;
  mapsUrl?: string;
  countdownDays: number;
  acceptsGifts: boolean;
  occasionType?: { nameAr: string };
  creator?: { profile?: { fullName: string } };
}

export default function PublicOccasionPage({ params }: { params: { slug: string } }) {
  const [occasion, setOccasion] = useState<OccasionPublic | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [amountEgp, setAmountEgp] = useState('200');
  const [senderName, setSenderName] = useState('');
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [message, setMessage] = useState('');
  const [checkoutInfo, setCheckoutInfo] = useState<{
    receiptNumber: string;
    totalAmountEgp: number;
    checkoutUrl: string;
  } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetch(`${API_BASE}/api/v1/occasions/share/${params.slug}`)
      .then((r) => r.json())
      .then((res) => {
        if (res.success) setOccasion(res.data);
        else setError(res.error?.message || 'تعذر تحميل المناسبة');
      })
      .catch(() => setError('تعذر الاتصال بالخادم'));
  }, [params.slug]);

  async function handleSendGift(e: React.FormEvent) {
    e.preventDefault();
    if (!occasion) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch(`${API_BASE}/api/v1/payments/gifts/initiate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          occasionId: occasion.id,
          amountEgp: Number(amountEgp),
          senderDisplayName: isAnonymous ? undefined : senderName || 'ضيف كريم',
          isAnonymous,
          message: message || undefined,
          idempotencyKey: `web-${occasion.id}-${Date.now()}-${Math.random().toString(36).slice(2)}`,
        }),
      });
      const data = await res.json();
      if (!data.success) {
        setError(data.error?.message || 'تعذر بدء عملية الدفع');
      } else {
        setCheckoutInfo(data.data);
      }
    } catch {
      setError('حدث خطأ أثناء الاتصال ببوابة الدفع');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main style={{ maxWidth: '640px', margin: '0 auto', padding: '24px' }}>
      <div
        style={{
          backgroundColor: '#FFFFFF',
          border: '1px solid #EAE4D3',
          borderRadius: '20px',
          padding: '28px',
          boxShadow: '0 4px 16px rgba(30,30,30,0.06)',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
          <span style={{ backgroundColor: '#F5C518', padding: '6px 14px', borderRadius: '999px', fontWeight: 700, fontSize: '13px' }}>
            الكراسة الصفرا
          </span>
          <a href={`korrasasafra://occasion/${params.slug}`} style={{ color: '#2F6F9F', fontSize: '14px', fontWeight: 600 }}>
            فتح في التطبيق
          </a>
        </div>

        {error && (
          <div style={{ backgroundColor: '#FDECEC', color: '#C64646', padding: '12px', borderRadius: '12px', marginBottom: '16px' }}>
            {error}
          </div>
        )}

        {occasion && (
          <>
            <h1 style={{ margin: '0 0 8px 0', fontSize: '26px' }}>{occasion.title}</h1>
            <p style={{ color: '#5C5A52', margin: '0 0 16px 0' }}>
              {occasion.occasionType?.nameAr} • لأصحاب المناسبة: <strong>{occasion.honoreeNames}</strong>
            </p>

            <div style={{ backgroundColor: '#FFFDF5', border: '1px solid #EAE4D3', borderRadius: '14px', padding: '16px', marginBottom: '20px' }}>
              <div>📅 التاريخ: {new Date(occasion.eventDate).toLocaleDateString('ar-EG')} — الساعة {occasion.startTime}</div>
              <div style={{ marginTop: '6px' }}>📍 المكان: {occasion.venueAddress}</div>
              <div style={{ marginTop: '6px', color: '#B87A14', fontWeight: 600 }}>
                ⏳ متبقي {Math.max(0, occasion.countdownDays)} يوم
              </div>
              {occasion.mapsUrl && (
                <a href={occasion.mapsUrl} target="_blank" rel="noreferrer" style={{ display: 'inline-block', marginTop: '8px', color: '#2F6F9F' }}>
                  عرض الموقع على الخريطة
                </a>
              )}
            </div>

            {occasion.acceptsGifts && !checkoutInfo && (
              <form onSubmit={handleSendGift} style={{ display: 'grid', gap: '12px' }}>
                <h2 style={{ fontSize: '18px', margin: '4px 0' }}>ابعت نقوط إلكترونيًا</h2>
                <label>
                  المبلغ بالجنيه المصري (EGP)
                  <input
                    type="number"
                    min={20}
                    max={50000}
                    required
                    value={amountEgp}
                    onChange={(e) => setAmountEgp(e.target.value)}
                    style={{ width: '100%', padding: '10px', borderRadius: '10px', border: '1px solid #EAE4D3', marginTop: '4px' }}
                  />
                </label>

                <label style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <input type="checkbox" checked={isAnonymous} onChange={(e) => setIsAnonymous(e.target.checked)} />
                  إخفاء اسمي (إرسال كفاعل خير)
                </label>

                {!isAnonymous && (
                  <label>
                    اسم المرسل
                    <input
                      type="text"
                      required
                      placeholder="مثال: أحمد علي"
                      value={senderName}
                      onChange={(e) => setSenderName(e.target.value)}
                      style={{ width: '100%', padding: '10px', borderRadius: '10px', border: '1px solid #EAE4D3', marginTop: '4px' }}
                    />
                  </label>
                )}

                <label>
                  رسالة تهنئة اختيارية
                  <textarea
                    rows={3}
                    placeholder="ألف مبروك وربنا يتمم على خير"
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    style={{ width: '100%', padding: '10px', borderRadius: '10px', border: '1px solid #EAE4D3', marginTop: '4px' }}
                  />
                </label>

                <button
                  type="submit"
                  disabled={submitting}
                  style={{
                    backgroundColor: '#F5C518',
                    color: '#1E1E1E',
                    border: 'none',
                    borderRadius: '12px',
                    padding: '14px',
                    fontWeight: 700,
                    fontSize: '16px',
                    cursor: 'pointer',
                  }}
                >
                  {submitting ? 'جاري التجهيز...' : 'الانتقال لبوابة الدفع'}
                </button>
              </form>
            )}

            {checkoutInfo && (
              <div style={{ backgroundColor: '#EBF7F1', borderRadius: '14px', padding: '16px', marginTop: '12px' }}>
                <strong>تم تجهيز طلب النقوط</strong>
                <p>رقم الإيصال المبدئي: {checkoutInfo.receiptNumber}</p>
                <p>الإجمالي شامل رسوم الخدمة: {checkoutInfo.totalAmountEgp} ج.م</p>
                <a
                  href={checkoutInfo.checkoutUrl}
                  style={{
                    display: 'inline-block',
                    backgroundColor: '#2E7D5B',
                    color: '#FFFFFF',
                    padding: '10px 18px',
                    borderRadius: '10px',
                    textDecoration: 'none',
                    fontWeight: 700,
                  }}
                >
                  إتمام الدفع الآن
                </a>
              </div>
            )}
          </>
        )}
      </div>
    </main>
  );
}
