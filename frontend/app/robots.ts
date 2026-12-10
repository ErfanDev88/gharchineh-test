import type { MetadataRoute } from 'next';
import { SITE } from './lib';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: '*', allow: '/', disallow: ['/admin', '/cart', '/login', '/orders', '/profile', '/wishlist'] },
    sitemap: `${SITE}/sitemap.xml`,
  };
}
