import './globals.css';
import Link from 'next/link';
import Header from './Header';
import { SITE } from './lib';

const description = 'قارچ خوراکی تازه و خشک با ارسال پستی به سراسر کشور';
export const metadata = {
  metadataBase: new URL(SITE), title: 'قارچینه | فروش قارچ خوراکی', description,
  openGraph: { type: 'website', locale: 'fa_IR', siteName: 'قارچینه', title: 'قارچینه | فروش قارچ خوراکی', description },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fa" dir="rtl">
      <body>
        <a className="skip" href="#main">رفتن به محتوا</a>
        <Header />
        <main id="main">{children}</main>
        <footer><Link href="/terms">قوانین و حریم خصوصی</Link></footer>
      </body>
    </html>
  );
}
