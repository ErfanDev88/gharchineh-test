'use client';
import { useState } from 'react';
import { getCart, setCart } from './lib';

export default function AddButton({ p }: { p: { _id: string; name: string; priceToman: number; stock: number } }) {
  const [msg, setMsg] = useState('');
  function add() {
    const cart = getCart();
    const line = cart.find((l) => l.productId === p._id);
    if (!line && cart.length >= 20) return setMsg('سبد پر است');
    if (line) line.qty = Math.min(line.qty + 1, p.stock, 20);
    else cart.push({ productId: p._id, name: p.name, price: p.priceToman, qty: 1 });
    setCart(cart);
    setMsg('در سبد است');
  }
  return <button onClick={add} disabled={p.stock < 1}>{p.stock < 1 ? 'ناموجود' : msg || 'افزودن به سبد'}</button>;
}
