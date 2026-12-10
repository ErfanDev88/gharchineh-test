'use client';
import { FormEvent, useState } from 'react';
import { api, digits } from '../lib';

const MODES = { login: 'ورود با رمز', otp: 'ورود پیامکی', register: 'ثبت‌نام', reset: 'فراموشی رمز' };
type Mode = keyof typeof MODES;

export default function Login() {
  const [mode, setMode] = useState<Mode>('login');
  const [phone, setPhone] = useState('');
  const [msg, setMsg] = useState('');
  const hasUser = mode === 'login' || mode === 'register';
  const hasPass = mode !== 'otp';
  const hasCode = mode !== 'login';

  async function send() {
    try {
      const r = await api('/auth/otp', { phone, purpose: mode === 'otp' ? 'login' : mode });
      setMsg(r.message);
    } catch (e: any) { setMsg(e.message); }
  }
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    if (f.code) f.code = digits(f.code);
    try {
      await api(`/auth/${mode === 'otp' ? 'login-otp' : mode}`, hasCode ? { ...f, phone } : f);
      if (mode === 'reset') { setMode('login'); setMsg('رمز تغییر کرد. وارد شوید.'); }
      else location.href = '/';
    } catch (err: any) { setMsg(err.message); }
  }

  return (
    <div className="box">
      <div className="tabs">
        {(Object.keys(MODES) as Mode[]).map((m) => <button key={m} disabled={m === mode} onClick={() => { setMode(m); setMsg(''); }}>{MODES[m]}</button>)}
      </div>
      <form key={mode} onSubmit={submit}>
        {hasUser && <input name="username" placeholder="نام کاربری (انگلیسی)" autoComplete="username" required />}
        {hasCode && <>
          <input value={phone} onChange={(e) => setPhone(digits(e.target.value))} placeholder="موبایل" inputMode="tel" required />
          <button type="button" onClick={send}>دریافت کد</button>
          <input name="code" placeholder="کد ۶ رقمی" inputMode="numeric" autoComplete="one-time-code" required />
        </>}
        {hasPass && <input name="password" type="password" placeholder="رمز (حداقل ۸ کاراکتر، حرف و عدد)" required />}
        <button>{MODES[mode]}</button>
      </form>
      {msg && <p className="msg" role="status">{msg}</p>}
    </div>
  );
}
