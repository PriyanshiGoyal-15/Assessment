import { Dashboard } from '@/components/Dashboard';
import { ReduxProvider } from '@/store/provider';

export default function Home() {
  return (
    <ReduxProvider>
      <Dashboard />
    </ReduxProvider>
  );
}
