import type { MetadataRoute } from 'next';

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: 'https://bloxfi.id', lastModified: new Date(), changeFrequency: 'daily', priority: 1 },
    { url: 'https://bloxfi.id/terms', lastModified: new Date(), changeFrequency: 'monthly', priority: 0.5 },
    { url: 'https://bloxfi.id/privacy', lastModified: new Date(), changeFrequency: 'monthly', priority: 0.5 },
    { url: 'https://bloxfi.id/refund', lastModified: new Date(), changeFrequency: 'monthly', priority: 0.5 },
    { url: 'https://bloxfi.id/about', lastModified: new Date(), changeFrequency: 'monthly', priority: 0.6 },
    { url: 'https://bloxfi.id/contact', lastModified: new Date(), changeFrequency: 'monthly', priority: 0.6 },
    { url: 'https://bloxfi.id/faq', lastModified: new Date(), changeFrequency: 'monthly', priority: 0.7 },
  ];
}
