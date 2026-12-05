import Screen from '@/components/Screen';
import ResourcePage from '@/components/ResourcePage';

export const metadata = { title: 'Module' };

/** Generic module screen driven by /api/meta (classes, staff, expenses, books…). */
export default async function Page({ params }) {
  const { res } = await params;
  return <Screen path="/m/[res]"><ResourcePage res={res} /></Screen>;
}
