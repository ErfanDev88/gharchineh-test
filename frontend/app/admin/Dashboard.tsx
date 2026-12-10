import { toman } from '../lib';

export default function Dashboard({ s }: { s: any }) {
  if (!s) return <p>در حال بارگذاری...</p>;
  const days = Array.from({ length: 30 }, (_, i) => new Date(Date.now() - (29 - i) * 864e5).toLocaleDateString('en-CA', { timeZone: 'Asia/Tehran' }));
  const map = new Map<string, any>(s.daily.map((d: any) => [d._id, d]));
  const max = Math.max(1, ...days.map((d) => map.get(d)?.revenue || 0));
  const cards: [string, string][] = [
    ['درآمد (سفارش‌های پرداخت‌شده)', toman(s.revenue)],
    ['تعداد سفارش پرداخت‌شده', s.orders.toLocaleString('fa-IR')],
    ['مشتریان', s.customers.toLocaleString('fa-IR')],
    ['محصولات فعال', s.products.toLocaleString('fa-IR')],
    ['در انتظار پرداخت', (s.byStatus.pending || 0).toLocaleString('fa-IR')],
    ['منتظر آماده‌سازی', (s.byStatus.paid || 0).toLocaleString('fa-IR')],
  ];
  return (
    <div>
      <div className="facts">{cards.map(([l, v]) => <div key={l}>{l}<br /><b>{v}</b></div>)}</div>
      <h2 className="sec">فروش ۳۰ روز اخیر</h2>
      <div role="img" aria-label="نمودار ستونی درآمد روزانه در ۳۰ روز اخیر" style={{ display: 'flex', alignItems: 'flex-end', gap: 2, height: 140 }}>
        {days.map((d) => {
          const r = map.get(d)?.revenue || 0;
          return <div key={d} title={`${d}: ${toman(r)}`} style={{ flex: 1, height: `${Math.max(2, (r / max) * 100)}%`, background: r ? 'var(--forest)' : 'var(--beige)' }} />;
        })}
      </div>
      <h2 className="sec">پرفروش‌ترین‌ها</h2>
      {s.top.length === 0 && <p>هنوز فروشی ثبت نشده است.</p>}
      {s.top.map((t: any) => <div className="row" key={t._id}><span>{t.name}</span><span>{t.qty.toLocaleString('fa-IR')} عدد، {toman(t.revenue)}</span></div>)}
      <h2 className="sec">موجودی کم (حداکثر {s.lowStockLimit.toLocaleString('fa-IR')} عدد)</h2>
      {s.low.length === 0 && <p>همه‌ی محصولات موجودی کافی دارند.</p>}
      {s.low.map((p: any) => <div className="row" key={p._id}><span>{p.name}</span><b>{p.stock.toLocaleString('fa-IR')}</b></div>)}
    </div>
  );
}
