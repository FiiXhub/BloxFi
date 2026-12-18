import StorefrontClient from '@/components/StorefrontClient';
import { getPublicStorefrontData } from '@/lib/store';

export const dynamic = 'force-dynamic';

export default function HomePage() {
  const storefrontData = getPublicStorefrontData();
  return <StorefrontClient initialData={storefrontData} />;
}
