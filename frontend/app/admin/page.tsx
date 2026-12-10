'use client';
import { useEffect, useState } from 'react';
import Dashboard from './Dashboard';
import { API, api, digits, img, PROVINCES, toman } from '../lib';

const EMPTY: Record<string, any> = { name: '', mushroomType: '', form: 'fresh', weightGrams: '', priceToman: '', stock: '', shelfLifeDays: '', storage: '', description: '', active: true, allowedProvinces: [], images: [] };
const NUM = [['weightGrams', 'وزن بسته (گرم)'], ['priceToman', 'قیمت (تومان)'], ['stock', 'موجودی'], ['shelfLifeDays', 'ماندگاری (روز)']];
const TXT = [['name', 'نام محصول'], ['mushroomType', 'نوع قارچ'], ['storage', 'شرایط نگهداری']];
const NEXT: Record<string, [string, string]> = { paid: ['processing', 'شروع آماده‌سازی'], processing: ['shipped', 'ارسال شد'], shipped: ['delivered', 'تحویل شد'] };
const STATUS: Record<string, string> = { pending: 'در انتظار پرداخت', paid: 'پرداخت‌شده', processing: 'در حال آماده‌سازی', shipped: 'ارسال‌شده', delivered: 'تحویل‌شده', cancelled: 'لغوشده' };

export default function Admin() {
  const [ok, setOk] = useState<boolean | null>(null);
  const [tab, setTab] = useState<'dashboard' | 'products' | 'orders' | 'shipping' | 'discounts' | 'reviews'>('dashboard');
  const [msg, setMsg] = useState('');
  const [products, setProducts] = useState<any[]>([]);
  const [orders, setOrders] = useState<any[]>([]);
  const [form, setForm] = useState(EMPTY);
  const [editId, setEditId] = useState('');
  const [ship, setShip] = useState<Record<string, any>>({});
  const [discounts, setDiscounts] = useState<any[]>([]);
  const [dc, setDc] = useState<Record<string, any>>({ type: 'percent' });
  const [reviews, setReviews] = useState<any[]>([]);
  const [stats, setStats] = useState<any>(null);
  const fail = (e: any) => setMsg(e.message);
  const loadProducts = () => api('/products/admin/all').then(setProducts).catch(fail);
  const loadOrders = () => api('/orders/admin').then(setOrders).catch(fail);
  const loadDiscounts = () => api('/discounts').then(setDiscounts).catch(fail);
  const loadStats = () => api('/admin/stats').then(setStats).catch(fail);
  const loadReviews = () => api('/reviews/admin').then(setReviews).catch(fail);

  useEffect(() => {
    api('/auth/me').then((u) => {
      setOk(u.role === 'admin');
      if (u.role === 'admin') { loadProducts(); loadOrders(); loadDiscounts(); api('/orders/admin/shipping').then(setShip).catch(fail); }
    }).catch(() => setOk(false));
  }, []);

  async function save() {
    const p = form;
    const body = { name: p.name, mushroomType: p.mushroomType, form: p.form, storage: p.storage, description: p.description, active: p.active, allowedProvinces: p.allowedProvinces, images: p.images,
      ...Object.fromEntries(NUM.map(([k]) => [k, +digits(String(p[k]))])) };
    try {
      await api(editId ? `/products/${editId}` : '/products', body, editId ? 'PATCH' : 'POST');
      setForm(EMPTY); setEditId(''); setMsg('ذخیره شد'); loadProducts();
    } catch (e) { fail(e); }
  }
  async function createDiscount() {
    const n = (k: string) => +digits(String(dc[k] || 0));
    try {
      await api('/discounts', { code: dc.code, type: dc.type, value: n('value'), minSubtotal: n('minSubtotal'), maxUses: n('maxUses'), ...(dc.expiresAt && { expiresAt: new Date(dc.expiresAt + 'T23:59:59').toISOString() }) });
      setDc({ type: 'percent' }); setMsg('کد ساخته شد'); loadDiscounts(); loadReviews(); loadStats();
    } catch (e) { fail(e); }
  }
  async function upload(file?: File) {
    if (!file) return;
    const fd = new FormData(); fd.append('file', file);
    const r = await fetch(API + '/uploads', { method: 'POST', credentials: 'include', body: fd });
    const d = await r.json().catch(() => null);
    if (r.ok) setForm((f) => ({ ...f, images: [...f.images, d.name] }));
    else setMsg(typeof d?.message === 'string' ? d.message : 'آپلود ناموفق بود');
  }
  async function move(o: any, status: string) {
    const trackingCode = status === 'shipped' ? digits(prompt('کد رهگیری پست (فقط عدد):') || '') : undefined;
    if (status === 'shipped' && !trackingCode) return;
    if (status === 'cancelled' && !confirm('سفارش لغو و موجودی برگردانده شود؟')) return;
    api(`/orders/admin/${o._id}`, { status, trackingCode }, 'PATCH').then(loadOrders).catch(fail);
  }

  if (ok === null) return <p>در حال بررسی...</p>;
  if (!ok) return <p>دسترسی ندارید. <a href="/login">ورود</a></p>;
  return (
    <div>
      <div className="tabs">
        {(['dashboard', 'products', 'orders', 'shipping', 'discounts', 'reviews'] as const).map((t) => <button key={t} disabled={t === tab} onClick={() => { setTab(t); setMsg(''); if (t === 'dashboard') loadStats(); }}>{{ dashboard: 'داشبورد', products: 'محصولات', orders: 'سفارش‌ها', shipping: 'هزینه ارسال', discounts: 'کد تخفیف', reviews: 'نظرات' }[t]}</button>)}
      </div>
      {msg && <p className="msg" role="status">{msg}</p>}

      {tab === 'products' && <>
        <div className="box">
          {TXT.map(([k, l]) => <input key={k} placeholder={l} aria-label={l} value={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.value })} />)}
          <select value={form.form} aria-label="نوع" onChange={(e) => setForm({ ...form, form: e.target.value })}><option value="fresh">تازه</option><option value="dried">خشک</option></select>
          {NUM.map(([k, l]) => <input key={k} placeholder={l} aria-label={l} inputMode="numeric" value={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.value })} />)}
          <textarea placeholder="توضیحات" aria-label="توضیحات" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          <label>استان‌های مجاز (هیچ‌کدام = همه)
            <select multiple size={5} value={form.allowedProvinces} onChange={(e) => setForm({ ...form, allowedProvinces: [...e.target.selectedOptions].map((o) => o.value) })}>
              {PROVINCES.map((p) => <option key={p}>{p}</option>)}
            </select></label>
          <label><input type="checkbox" checked={form.active} onChange={(e) => setForm({ ...form, active: e.target.checked })} /> فعال</label>
          <input type="file" accept="image/jpeg,image/png,image/webp" aria-label="تصویر" onChange={(e) => { upload(e.target.files?.[0]); e.target.value = ''; }} />
          <div>{form.images.map((n: string) => <img key={n} src={img(n)} alt="" width={60} height={60} onClick={() => setForm({ ...form, images: form.images.filter((x: string) => x !== n) })} title="حذف" />)}</div>
          <button onClick={save}>{editId ? 'ذخیره تغییرات' : 'افزودن محصول'}</button>
        </div>
        {products.map((p) => (
          <div className="row" key={p._id}>
            <span>{p.name} ({toman(p.priceToman)}، موجودی {p.stock}){!p.active && ' - غیرفعال'}</span>
            <button onClick={() => { setForm({ ...EMPTY, ...p }); setEditId(p._id); scrollTo(0, 0); }}>ویرایش</button>
          </div>
        ))}
      </>}

      {tab === 'orders' && orders.map((o) => (
        <div className="row" key={o._id}>
          <span>{o.address.receiver}، {o.address.province}، {o.address.city}، {o.address.address}، {o.address.phone}<br />
            {o.items.map((i: any) => `${i.name} × ${i.qty}`).join('، ')}<br />{toman(o.total)}، {STATUS[o.status]}</span>
          <span>
            {NEXT[o.status] && <button onClick={() => move(o, NEXT[o.status][0])}>{NEXT[o.status][1]}</button>}
            {['pending', 'paid', 'processing'].includes(o.status) && <button onClick={() => move(o, 'cancelled')}>لغو</button>}
          </span>
        </div>
      ))}

      {tab === 'dashboard' && <Dashboard s={stats} />}

      {tab === 'reviews' && <>
        {reviews.length === 0 && <p>نظر در انتظار تأییدی نیست.</p>}
        {reviews.map((r) => (
          <div className="row" key={r._id}>
            <span>{r.product?.name} | {'★'.repeat(r.rating)} | {r.username}<br />{r.comment}</span>
            <span>
              <button onClick={() => api(`/reviews/admin/${r._id}`, { status: 'approved' }, 'PATCH').then(loadReviews).catch(fail)}>تأیید</button>
              <button onClick={() => api(`/reviews/admin/${r._id}`, { status: 'rejected' }, 'PATCH').then(loadReviews).catch(fail)}>رد</button>
            </span>
          </div>
        ))}
      </>}

      {tab === 'discounts' && <>
        <div className="box">
          <input placeholder="کد (انگلیسی و عدد)" aria-label="کد" value={dc.code || ''} onChange={(e) => setDc({ ...dc, code: e.target.value })} />
          <select value={dc.type} aria-label="نوع" onChange={(e) => setDc({ ...dc, type: e.target.value })}><option value="percent">درصدی</option><option value="fixed">مبلغ ثابت (تومان)</option></select>
          {[['value', 'مقدار'], ['minSubtotal', 'حداقل خرید (تومان)'], ['maxUses', 'حداکثر استفاده (۰ = نامحدود)']].map(([k, l]) => <input key={k} placeholder={l} aria-label={l} inputMode="numeric" value={dc[k] || ''} onChange={(e) => setDc({ ...dc, [k]: e.target.value })} />)}
          <label>تاریخ انقضا (اختیاری)<input type="date" value={dc.expiresAt || ''} onChange={(e) => setDc({ ...dc, expiresAt: e.target.value })} /></label>
          <button onClick={createDiscount}>ساخت کد</button>
        </div>
        {discounts.map((d) => (
          <div className="row" key={d._id}>
            <span>{d.code}: {d.type === 'percent' ? `${d.value}٪` : toman(d.value)}، استفاده {d.usedCount}/{d.maxUses || '∞'}{!d.active && ' - غیرفعال'}</span>
            <button onClick={() => api(`/discounts/${d._id}`, { active: !d.active }, 'PATCH').then(loadDiscounts).catch(fail)}>{d.active ? 'غیرفعال‌سازی' : 'فعال‌سازی'}</button>
          </div>
        ))}
      </>}

      {tab === 'shipping' && <div className="box">
        {[['baseToman', 'هزینه پایه تا یک کیلو'], ['perExtraKgToman', 'هر کیلوی اضافه'], ['freeAboveToman', 'ارسال رایگان از مبلغ (۰ = غیرفعال)']].map(([k, l]) => (
          <label key={k}>{l} (تومان)<input inputMode="numeric" value={ship[k] ?? ''} onChange={(e) => setShip({ ...ship, [k]: e.target.value })} /></label>
        ))}
        <button onClick={() => api('/orders/admin/shipping', Object.fromEntries(['baseToman', 'perExtraKgToman', 'freeAboveToman'].map((k) => [k, +digits(String(ship[k]))])), 'PUT').then(() => setMsg('ذخیره شد')).catch(fail)}>ذخیره</button>
      </div>}
    </div>
  );
}
