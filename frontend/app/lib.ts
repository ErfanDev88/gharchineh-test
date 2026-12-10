export const SITE = (process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000').replace(/\/$/, '');
export const API = process.env.NEXT_PUBLIC_API || 'http://localhost:4000/api';
export async function api(path: string, body?: unknown, method = body ? 'POST' : 'GET') {
  const r = await fetch(API + path, {
    method, credentials: 'include',
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await r.json().catch(() => null);
  if (!r.ok) {
    const m = typeof data?.message === 'string' ? data.message : 'اطلاعات واردشده را بررسی کنید';
    throw Object.assign(new Error(r.status === 429 ? 'کمی بعد دوباره تلاش کنید' : m), { status: r.status });
  }
  return data;
}
export const img = (n: string) => `${API.replace(/\/api$/, '')}/uploads/${n}`;
export type Line = { productId: string; name: string; price: number; qty: number };
export const getCart = (): Line[] => {
  try { return JSON.parse(localStorage.getItem('cart') || '[]'); } catch { return []; }
};
export const setCart = (c: Line[]) => {
  localStorage.setItem('cart', JSON.stringify(c));
  window.dispatchEvent(new Event('cart'));
};
export const toman = (n: number) => `${n.toLocaleString('fa-IR')} تومان`;
// اعداد فارسی/عربی کیبورد را انگلیسی می‌کند
export const digits = (s: string) => s.replace(/[۰-۹٠-٩]/g, (d) => String(d.charCodeAt(0) & 15));
export const PROVINCES = 'آذربایجان شرقی,آذربایجان غربی,اردبیل,اصفهان,البرز,ایلام,بوشهر,تهران,چهارمحال و بختیاری,خراسان جنوبی,خراسان رضوی,خراسان شمالی,خوزستان,زنجان,سمنان,سیستان و بلوچستان,فارس,قزوین,قم,کردستان,کرمان,کرمانشاه,کهگیلویه و بویراحمد,گلستان,گیلان,لرستان,مازندران,مرکزی,هرمزگان,همدان,یزد'.split(',');
