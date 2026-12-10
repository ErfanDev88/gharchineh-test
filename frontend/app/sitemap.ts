import type { MetadataRoute } from 'next';
import { API, SITE } from './lib';

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const items: any[] = await fetch(`${API}/products/sitemap`, { next: { revalidate: 3600 } }).then((r) => (r.ok ? r.json() : [])).catch(() => []);
  return [
    { url: SITE, changeFrequency: 'daily', priority: 1 },
    { url: `${SITE}/terms`, changeFrequency: 'yearly', priority: 0.3 },
    ...items.map((p) => ({ url: `${SITE}/product/${p._id}`, lastModified: p.updatedAt, changeFrequency: 'weekly' as const, priority: 0.8 })),
  ];
}
