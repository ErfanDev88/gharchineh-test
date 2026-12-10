'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { getCart } from './lib';

export default function Header() {
  const [open, setOpen] = useState(false);
  const [n, setN] = useState(0);
  const [bump, setBump] = useState(false);
  useEffect(() => {
    const sync = () => { setN(getCart().reduce((s, l) => s + l.qty, 0)); setBump(true); setTimeout(() => setBump(false), 250); };
    setN(getCart().reduce((s, l) => s + l.qty, 0));
    window.addEventListener('cart', sync); window.addEventListener('storage', sync);
    return () => { window.removeEventListener('cart', sync); window.removeEventListener('storage', sync); };
  }, []);
  const close = () => setOpen(false);
  return (
    <header>
      <div className="announce">ارسال به سراسر کشور با پست پیشتاز</div>
      <div className="bar">
        <Link href="/" className="brand">قارچینه</Link>
        <button className="menu" aria-expanded={open} aria-controls="nav" onClick={() => setOpen(!open)}>{open ? 'بستن' : 'منو'}</button>
        <form className="search" action="/" role="search"><input name="q" placeholder="جستجوی قارچ" aria-label="جستجو" maxLength={50} /></form>
        <nav id="nav" className={open ? 'open' : ''} aria-label="منوی اصلی" onClick={close}>
          <Link href="/?form=fresh">قارچ تازه</Link>
          <Link href="/?form=dried">قارچ خشک</Link>
          <Link href="/wishlist">علاقه‌مندی‌ها</Link>
          <Link href="/profile">حساب من</Link>
          <Link href="/cart" className="cartlink">سبد خرید<span className={`count${bump ? ' bump' : ''}`} aria-label={`${n} کالا`}>{n.toLocaleString('fa-IR')}</span></Link>
        </nav>
      </div>
    </header>
  );
}
