import type { Metadata } from 'next';
import { TryScreen } from '@/components/try-screen';

export const metadata: Metadata = { title: 'Try a chat' };

export default function TryPage() {
  return <TryScreen />;
}
