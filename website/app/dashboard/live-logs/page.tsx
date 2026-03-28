import { redirect } from 'next/navigation';

export default function LiveLogsRedirectPage() {
  redirect('/dashboard/overview');
}
