'use client';
import { useEffect, useState } from 'react';
import { api } from '../lib';

export default function Profile() {
  const [me, setMe] = useState<any>(null);
  useEffect(() => { api('/auth/me').then(setMe).catch(() => (location.href = '/login')); }, []);
  if (!me) return <p>در حال بارگذاری...</p>;
  return (
    <div className="box">
      <h1>حساب من</h1>
      <p>نام کاربری: {me.username}<br />موبایل: {me.phone}</p>
      <a href="/orders">سفارش‌های من</a>
      <button onClick={() => api('/auth/logout', {}).then(() => (location.href = '/'))}>خروج</button>
    </div>
  );
}
