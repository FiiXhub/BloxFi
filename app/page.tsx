import StorefrontClient from '@/components/StorefrontClient';
import { getPublicStorefrontData } from '@/lib/store';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const storefrontData = await getPublicStorefrontData();
  return <StorefrontClient initialData={storefrontData} />;
}
