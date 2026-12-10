'use client';
import { FormEvent, useEffect, useRef, useState } from 'react';
import { api, digits, getCart, Line, PROVINCES, setCart, toman } from '../lib';

const FIELDS = [['receiver', 'نام گیرنده'], ['phone', 'موبایل'], ['city', 'شهر'], ['address', 'نشانی کامل'], ['postalCode', 'کد پستی ده‌رقمی']];

export default function Cart() {
  const [lines, setLines] = useState<Line[]>([]);
  const [province, setProvince] = useState('');
  const [quote, setQuote] = useState<any>(null);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [code, setCode] = useState('');
  const [applied, setApplied] = useState('');
  const key = useRef('');
  const items = lines.map(({ productId, qty }) => ({ productId, qty }));

  useEffect(() => setLines(getCart()), []);
  useEffect(() => {
    let live = true;
    setQuote(null); setMsg(''); key.current = '';
    if (province && lines.length)
      api('/orders/quote', { items, province, ...(applied && { code: applied }) }).then((q) => live && setQuote(q)).catch((e) => live && setMsg(e.message));
    return () => { live = false; };
  }, [province, lines, applied]);

  const update = (next: Line[]) => { setCart(next); setLines(next); };

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    f.phone = digits(f.phone); f.postalCode = digits(f.postalCode);
    key.current ||= crypto.randomUUID();
    setBusy(true);
    try {
      await api('/orders', { ...f, items, province, ...(applied && { code: applied }), idempotencyKey: key.current });
      setCart([]);
      location.href = '/orders';
    } catch (err: any) {
      if (err.status === 401) location.href = '/login';
      else setMsg(err.message);
      setBusy(false);
    }
  }

  if (!lines.length) return <p>سبد خرید خالی است. <a href="/">دیدن محصولات</a></p>;
  return (
    <div className="box">
      <h1>سبد خرید</h1>
      {lines.map((l) => (
        <div className="row" key={l.productId}>
          <span>{l.name}</span>
          <input type="number" min={1} max={20} value={l.qty} aria-label="تعداد"
            onChange={(e) => update(lines.map((x) => x === l ? { ...x, qty: Math.min(20, Math.max(1, Math.trunc(+e.target.value) || 1)) } : x))} />
          <button onClick={() => update(lines.filter((x) => x !== l))}>حذف</button>
        </div>
      ))}
      <select value={province} onChange={(e) => setProvince(e.target.value)} aria-label="استان">
        <option value="">استان مقصد را انتخاب کنید</option>
        {PROVINCES.map((p) => <option key={p}>{p}</option>)}
      </select>
      <div className="row"><input style={{ width: 'auto', flex: 1 }} value={code} onChange={(e) => setCode(e.target.value)} placeholder="کد تخفیف" aria-label="کد تخفیف" maxLength={30} /><button onClick={() => setApplied(code.trim())}>اعمال کد</button></div>
      {quote && <p>کالا: {toman(quote.subtotal)}<br />{quote.discountToman > 0 && <>تخفیف: {toman(quote.discountToman)}<br /></>}ارسال: {toman(quote.shippingToman)}<br /><b>قابل پرداخت: {toman(quote.total)}</b></p>}
      {msg && <p className="msg" role="alert">{msg}</p>}
      <form onSubmit={submit} onChange={() => (key.current = '')}>
        {FIELDS.map(([n, label]) => <input key={n} name={n} placeholder={label} aria-label={label} required />)}
        <button disabled={!quote || busy}>ثبت سفارش</button>
      </form>
    </div>
  );
}
