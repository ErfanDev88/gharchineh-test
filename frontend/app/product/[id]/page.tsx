import AddButton from '../../AddButton';
import WishButton from '../../WishButton';
import ReviewForm from '../../ReviewForm';
import { API, img, SITE, toman } from '../../lib';

async function get(id: string) {
  if (!/^[a-f0-9]{24}$/i.test(id)) return null;
  return fetch(`${API}/products/${id}`, { next: { revalidate: 30 } }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
}

const getReviews = (id: string) =>
  fetch(`${API}/reviews/product/${id}`, { next: { revalidate: 30 } }).then((r) => (r.ok ? r.json() : null)).catch(() => null);

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const id = (await params).id;
  const p = await get(id);
  if (!p) return { title: 'محصول پیدا نشد', robots: { index: false } };
  const description = (p.description || `${p.name}، ${p.mushroomType}، بسته ${p.weightGrams} گرمی`).slice(0, 160);
  return {
    title: `${p.name} | قارچینه`, description, alternates: { canonical: `/product/${id}` },
    openGraph: { title: p.name, description, type: 'website', images: p.images?.[0] ? [img(p.images[0])] : undefined },
  };
}

export default async function Product({ params }: { params: Promise<{ id: string }> }) {
  const id = (await params).id;
  const p = await get(id);
  const rev = p && (await getReviews(id));
  if (!p) return <p>محصول پیدا نشد. <a href="/">بازگشت به فروشگاه</a></p>;
  const ld = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Product', name: p.name, description: p.description || undefined, category: p.mushroomType, sku: p._id,
        image: p.images?.map(img),
        offers: { '@type': 'Offer', url: `${SITE}/product/${p._id}`, priceCurrency: 'IRR', price: p.priceToman * 10, availability: p.stock > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock' },
        ...(rev?.count > 0 && { aggregateRating: { '@type': 'AggregateRating', ratingValue: Math.round(rev.avg * 10) / 10, reviewCount: rev.count } }),
      },
      { '@type': 'BreadcrumbList', itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'قارچینه', item: SITE },
        { '@type': 'ListItem', position: 2, name: p.name, item: `${SITE}/product/${p._id}` },
      ] },
    ],
  };
  return (
    <article className="box" style={{ maxWidth: 720 }}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, '\\u003c') }} />
      <h1>{p.name}</h1>
      <div className="gallery">{p.images?.map((n: string, i: number) => <img key={n} src={img(n)} alt={`${p.name}، تصویر ${(i + 1).toLocaleString('fa-IR')}`} width={340} height={340} loading={i ? 'lazy' : 'eager'} />)}</div>
      <p>{p.mushroomType}، {p.form === 'fresh' ? 'تازه' : 'خشک'}، بسته {p.weightGrams.toLocaleString('fa-IR')} گرمی</p>
      <p>ماندگاری {p.shelfLifeDays.toLocaleString('fa-IR')} روز. نگهداری: {p.storage}</p>
      {p.description && <p>{p.description}</p>}
      {p.allowedProvinces?.length > 0 && <p>ارسال فقط به: {p.allowedProvinces.join('، ')}</p>}
      <p className="price">{toman(p.priceToman)}</p>
      <AddButton p={p} />
      <WishButton id={p._id} />
      <section aria-labelledby="rv">
        <h2 id="rv">نظرات خریداران</h2>
        {rev?.count > 0
          ? <p>{'★'.repeat(Math.round(rev.avg))} {rev.avg.toLocaleString('fa-IR', { maximumFractionDigits: 1 })} از ۵ ({rev.count.toLocaleString('fa-IR')} نظر)</p>
          : <p>هنوز نظری ثبت نشده است.</p>}
        {rev?.items.map((r: any) => <div className="row" key={r._id}><span>{'★'.repeat(r.rating)} {r.username}<br />{r.comment}</span></div>)}
        <ReviewForm productId={p._id} />
      </section>
    </article>
  );
}
