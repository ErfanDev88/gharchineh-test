'use client';
import { useEffect, useState } from 'react';
import { api, toman } from '../lib';

const STATUS: Record<string, string> = { pending: 'در انتظار پرداخت', paid: 'پرداخت‌شده', processing: 'در حال آماده‌سازی', shipped: 'ارسال‌شده', delivered: 'تحویل‌شده', cancelled: 'لغوشده' };

export default function Orders() {
  const [orders, setOrders] = useState<any[] | null>(null);
  const [msg, setMsg] = useState('');
  const load = () => api('/orders').then(setOrders).catch((e) => {
    if (e.status === 401) location.href = '/login';
    else setMsg(e.message);
  });
  useEffect(() => { load(); }, []);
  const pay = (id: string) => api(`/orders/${id}/mock-pay`, {}).then(load).catch((e) => setMsg(e.message));

  return (
    <div className="box">
      <h1>سفارش‌های من</h1>
      {msg && <p className="msg" role="alert">{msg}</p>}
      {orders?.length === 0 && <p>هنوز سفارشی ندارید.</p>}
      {orders?.map((o) => (
        <div className="row" key={o._id}>
          <span>{o.items.map((i: any) => `${i.name} × ${i.qty}`).join('، ')}<br />{toman(o.total)}، {STATUS[o.status]}
            {o.trackingCode && <><br />کد رهگیری: {o.trackingCode}</>}</span>
          {o.status === 'pending' && process.env.NODE_ENV === 'development' && <button onClick={() => pay(o._id)}>پرداخت آزمایشی</button>}
        </div>
      ))}
    </div>
  );
}
