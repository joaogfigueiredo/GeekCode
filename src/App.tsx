import { lazy, Suspense } from 'react';
import { createBrowserRouter, Link, Navigate, Outlet, RouterProvider, useRouteError } from 'react-router';
import { ExercisesView } from './components/ExercisesView';
import { Navbar } from './components/Navbar';
import { RoadmapView } from './components/RoadmapView';
import { Toaster } from './components/ui/feedback';

// Editor e colorização usam o Monaco (pesado): carregados só nas rotas que precisam.
const ExerciseWorkspace = lazy(() => import('./lib/monaco').then(() => import('./components/ExerciseWorkspace')));
const ContentView = lazy(() => import('./lib/monaco').then(() => import('./components/ContentView')));

function PageFallback() {
  return (
    <div className="flex h-[60vh] items-center justify-center">
      <span className="font-mono text-xs text-faint animate-pulse-soft">carregando…</span>
    </div>
  );
}

function Layout() {
  return (
    <div className="min-h-dvh">
      <a
        href="#conteudo"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-cyan focus:px-3 focus:py-2 focus:text-canvas"
      >
        Pular para o conteúdo
      </a>
      <Navbar />
      <main id="conteudo">
        <Suspense fallback={<PageFallback />}>
          <Outlet />
        </Suspense>
      </main>
      <Toaster />
    </div>
  );
}

function RouteError() {
  const error = useRouteError();
  const message = error instanceof Error ? error.message : 'Página não encontrada.';
  return (
    <div className="mx-auto max-w-md px-6 py-24 text-center">
      <p className="text-lg font-semibold text-ink">Algo saiu do trilho</p>
      <p className="mt-2 text-sm text-mute">{message}</p>
      <Link to="/roadmap" className="mt-6 inline-flex rounded-lg bg-cyan px-4 py-2 text-sm font-semibold text-canvas hover:bg-cyan-hover">
        Voltar ao roadmap
      </Link>
    </div>
  );
}

const router = createBrowserRouter([
  {
    element: <Layout />,
    errorElement: <RouteError />,
    children: [
      { index: true, element: <Navigate to="/roadmap" replace /> },
      { path: 'roadmap', element: <RoadmapView /> },
      { path: 'exercicios', element: <ExercisesView /> },
      { path: 'exercicios/:exerciseId', element: <ExerciseWorkspace /> },
      { path: 'conteudos', element: <ContentView /> },
      { path: 'conteudos/:lessonId', element: <ContentView /> },
      { path: '*', element: <RouteError /> },
    ],
  },
]);

export default function App() {
  return <RouterProvider router={router} />;
}
