'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import AddButton from '../AddButton';
import { api, toman } from '../lib';

export default function Wishlist() {
  const [items, setItems] = useState<any[] | null>(null);
  const load = () => api('/wishlist').then(setItems).catch(() => (location.href = '/login'));
  useEffect(() => { load(); }, []);
  if (!items) return <p>در حال بارگذاری...</p>;
  return (
    <div className="box" style={{ maxWidth: 560 }}>
      <h1>علاقه‌مندی‌ها</h1>
      {items.length === 0 && <p>هنوز محصولی اضافه نکرده‌اید. <Link href="/">دیدن محصولات</Link></p>}
      {items.map((p) => (
        <div className="row" key={p._id}>
          <span><Link href={`/product/${p._id}`}>{p.name}</Link><br />{toman(p.priceToman)}</span>
          <span><AddButton p={p} /> <button onClick={() => api(`/wishlist/${p._id}`, undefined, 'DELETE').then(load)}>حذف</button></span>
        </div>
      ))}
    </div>
  );
}
