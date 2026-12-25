import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { WorkspaceProvider } from './context/WorkspaceContext';
import { Layout } from './components/Layout';
import { ShowcaseHomePage } from './pages/ShowcaseHomePage';

const TileGalleryPage = lazy(() =>
  import('./pages/TileGalleryPage').then((m) => ({ default: m.TileGalleryPage })),
);
const VisualizerStudioPage = lazy(() =>
  import('./pages/VisualizerStudioPage').then((m) => ({ default: m.VisualizerStudioPage })),
);
const ResultsPage = lazy(() =>
  import('./pages/ResultsPage').then((m) => ({ default: m.ResultsPage })),
);
const SavedDesignsPage = lazy(() =>
  import('./pages/SavedDesignsPage').then((m) => ({ default: m.SavedDesignsPage })),
);
const AdminPage = lazy(() =>
  import('./pages/AdminPage').then((m) => ({ default: m.AdminPage })),
);

function RouteFallback() {
  return (
    <div className="container workspace-page" style={{ textAlign: 'center', paddingBlock: 72 }}>
      <Loader2 size={24} className="spin" color="var(--accent)" style={{ margin: '0 auto' }} />
    </div>
  );
}

export function App() {
  return (
    <ErrorBoundary>
      <WorkspaceProvider>
        <BrowserRouter>
          <Layout>
            <Suspense fallback={<RouteFallback />}>
              <Routes>
                <Route path="/" element={<ShowcaseHomePage />} />
                <Route path="/gallery" element={<TileGalleryPage />} />
                <Route path="/visualize" element={<VisualizerStudioPage />} />
                <Route path="/results" element={<ResultsPage />} />
                <Route path="/saved" element={<SavedDesignsPage />} />
                {/* Hidden showroom admin portal — no public links */}
                <Route path="/smh-admin" element={<AdminPage />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </Suspense>
          </Layout>
        </BrowserRouter>
      </WorkspaceProvider>
    </ErrorBoundary>
  );
}

export default App;
