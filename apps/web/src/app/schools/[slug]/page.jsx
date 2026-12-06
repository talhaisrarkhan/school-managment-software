import { notFound } from 'next/navigation';
import { fetchPublicSchool } from '@/lib/public-api';
import SchoolProfile from '@/features/marketplace/SchoolProfile';

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const school = await fetchPublicSchool(slug);
  if (!school) return { title: 'Institution not found' };
  const title = `${school.name}, ${school.city}`;
  const description = school.tagline || school.description?.slice(0, 160) || `${school.type} in ${school.city} on the Taleem360 marketplace.`;
  const image = /^https:\/\//.test(school.cover_image_url || '') ? [{ url: school.cover_image_url }] : undefined;
  return { title, description, openGraph: { title, description, type: 'website', images: image } };
}

/** Public, shareable profile of one approved school or academy. */
export default async function Page({ params }) {
  const { slug } = await params;
  const school = await fetchPublicSchool(slug);
  if (!school) notFound();
  return <SchoolProfile school={school} />;
}
