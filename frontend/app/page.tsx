import Link from 'next/link';
import AddButton from './AddButton';
import { API, img, toman } from './lib';

export const metadata = { alternates: { canonical: '/' } };

const Mushroom = ({ x, y, s }: { x: number; y: number; s: number }) => (
  <g className="f" transform={`translate(${x} ${y}) scale(${s})`}>
    <path d="M-16 30h32l-4 54h-24z" fill="#E8DECE" />
    <path d="M-60 32C-60-18 60-18 60 32z" fill="#C58B45" />
    <path d="M-40 18c10-14 28-18 40-14" stroke="#F7F3EA" strokeOpacity=".5" strokeWidth="5" fill="none" strokeLinecap="round" />
  </g>
);

export default async function Home({ searchParams }: { searchParams: Promise<{ form?: string; page?: string; q?: string }> }) {
  const q = await searchParams;
  const form = q.form === 'fresh' || q.form === 'dried' ? q.form : '';
  const page = Math.max(1, Number(q.page) || 1);
  const qs = (q.q || '').slice(0, 50);
  const data = await fetch(`${API}/products?page=${page}${form && `&form=${form}`}${qs && `&q=${encodeURIComponent(qs)}`}`, { next: { revalidate: 30 } })
    .then((r) => (r.ok ? r.json() : null)).catch(() => null);
  const filtered = Boolean(form || qs || page > 1);
  const more = `&q=${encodeURIComponent(qs)}`;
  return (
    <>
      {!filtered && <>
        <section className="hero" aria-labelledby="h">
          <div>
            <h1 id="h">قارچ خوراکی، مستقیم تا درِ خانه</h1>
            <p>قارچ تازه و خشک در بسته‌های ثابت. شرایط نگهداری و ماندگاری هر محصول کنار قیمتش نوشته شده تا بدانید دقیقاً چه می‌خرید.</p>
            <div className="cta"><a className="btn" href="#products">خرید قارچ</a><Link className="btn ghost" href="/?form=dried">دیدن قارچ خشک</Link></div>
          </div>
          <svg className="shrooms" viewBox="0 0 240 200" role="img" aria-label="تصویر سه قارچ"><Mushroom x={70} y={60} s={1} /><Mushroom x={160} y={90} s={0.8} /><Mushroom x={115} y={20} s={0.6} /></svg>
        </section>
        <h2 className="sec">دسته‌بندی</h2>
        <div className="cats">
          <Link className="cat" href="/?form=fresh"><b>قارچ تازه</b>برای مصرف سریع‌تر</Link>
          <Link className="cat" href="/?form=dried"><b>قارچ خشک</b>ماندگاری بیشتر</Link>
        </div>
        <h2 className="sec">خرید از قارچینه</h2>
        <div className="facts">
          <div><b>ارسال سراسری</b><br />پست پیشتاز، ۲ تا ۴ روز کاری</div>
          <div><b>اطلاعات شفاف</b><br />ماندگاری و نگهداری روی هر محصول</div>
          <div><b>ورود ساده</b><br />با نام کاربری یا کد پیامکی</div>
        </div>
      </>}
      <h2 className="sec" id="products">{qs ? `نتیجه جستجو برای «${qs}»` : form === 'fresh' ? 'قارچ تازه' : form === 'dried' ? 'قارچ خشک' : 'محصولات'}</h2>
      {filtered && <div className="tabs"><Link href="/">همه محصولات</Link></div>}
      {!data && <p className="msg">محصولات بارگذاری نشد. کمی بعد صفحه را تازه کنید.</p>}
      {data?.items.length === 0 && <p>محصولی پیدا نشد. عبارت دیگری را امتحان کنید.</p>}
      <div className="grid">
        {data?.items.map((p: any) => (
          <article className="item" key={p._id}>
            {p.images?.[0] && <img src={img(p.images[0])} alt={p.name} loading="lazy" width={300} height={170} style={{ width: '100%', height: 170, objectFit: 'cover' }} />}
            <h2><Link href={`/product/${p._id}`}>{p.name}</Link></h2>
            <p>{p.mushroomType}، {p.form === 'fresh' ? 'تازه' : 'خشک'}، {p.weightGrams.toLocaleString('fa-IR')} گرم</p>
            <p>ماندگاری {p.shelfLifeDays.toLocaleString('fa-IR')} روز. {p.storage}</p>
            <p className="price">{toman(p.priceToman)}</p>
            <AddButton p={p} />
          </article>
        ))}
      </div>
      <div className="tabs">
        {page > 1 && <Link href={`/?form=${form}&page=${page - 1}${more}`}>صفحه قبل</Link>}
        {data && page * 12 < data.total && <Link href={`/?form=${form}&page=${page + 1}${more}`}>صفحه بعد</Link>}
      </div>
    </>
  );
}
