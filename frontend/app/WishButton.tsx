'use client';
import { useState } from 'react';
import { api } from './lib';

export default function WishButton({ id }: { id: string }) {
  const [msg, setMsg] = useState('');
  async function add() {
    try { await api(`/wishlist/${id}`, {}); setMsg('به علاقه‌مندی‌ها اضافه شد'); }
    catch (e: any) { if (e.status === 401) location.href = '/login'; else setMsg(e.message); }
  }
  return <button onClick={add} aria-live="polite" style={{ background: 'transparent', color: 'var(--forest)' }}>{msg || 'افزودن به علاقه‌مندی‌ها'}</button>;
}
