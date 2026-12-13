import { AppShell } from '@/components/layout/AppShell';
import { OperationalDataProvider } from '@/data/OperationalDataProvider';

export function App() {
  return (
    <OperationalDataProvider>
      <AppShell />
    </OperationalDataProvider>
  );
}

export default App;
