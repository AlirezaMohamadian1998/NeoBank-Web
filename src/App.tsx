import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter } from 'react-router-dom';
import { Toaster } from 'sonner';
import { NeoBankLogo } from '@/components/NeoBankLogo';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: false,
      refetchOnWindowFocus: false,
    },
  },
});

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] p-6">
          <div className="rounded-xl border border-[#E2E8F0] bg-white p-8 shadow-xs text-center space-y-3">
            <NeoBankLogo className="justify-center" />
            <p className="text-sm text-[#475569]">NeoBank frontend foundation ready.</p>
          </div>
        </div>
        <Toaster position="top-right" richColors closeButton />
      </BrowserRouter>
    </QueryClientProvider>
  );
}

export default App;
