'use client';
import { FormEvent, useState } from 'react';
import { api } from './lib';

export default function ReviewForm({ productId }: { productId: string }) {
  const [msg, setMsg] = useState('');
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    try {
      const r = await api('/reviews', { productId, rating: Number(f.get('rating')), comment: String(f.get('comment')) });
      setMsg(r.message);
      e.currentTarget.reset();
    } catch (err: any) {
      if (err.status === 401) location.href = '/login';
      else setMsg(err.message);
    }
  }
  return (
    <form onSubmit={submit}>
      <label>امتیاز
        <select name="rating" defaultValue="5">{[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{'★'.repeat(n)}</option>)}</select>
      </label>
      <textarea name="comment" placeholder="نظر شما درباره‌ی این محصول" aria-label="نظر" minLength={3} maxLength={1000} required />
      <button>ثبت نظر</button>
      {msg && <p className="msg" role="status">{msg}</p>}
    </form>
  );
}
