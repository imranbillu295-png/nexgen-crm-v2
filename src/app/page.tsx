import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth';
import { LoginView } from '@/components/LoginView';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const user = await getCurrentUser();
  if (user) redirect('/dashboard');
  return <LoginView />;
}
