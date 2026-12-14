import { AppShell } from '@/components/layout/AppShell';
import { LoginScreen } from '@/components/auth/LoginScreen';
import { AuthProvider, useAuth } from '@/auth/AuthProvider';
import { OperationalDataProvider } from '@/data/OperationalDataProvider';

/** Everything below the gate (dashboard, live map, fleet, etc.) requires a session. */
function AuthGate() {
  const { loading, session } = useAuth();
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas text-[13px] text-ink-muted">
        Checking session…
      </div>
    );
  }
  if (!session) return <LoginScreen />;
  return (
    <OperationalDataProvider>
      <AppShell />
    </OperationalDataProvider>
  );
}

export function App() {
  return (
    <AuthProvider>
      <AuthGate />
    </AuthProvider>
  );
}

export default App;
