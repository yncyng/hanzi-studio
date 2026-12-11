import { lazy, Suspense } from 'react';
import { createBrowserRouter, RouterProvider } from 'react-router';
import { Layout, PageHeader } from './Layout';

/** Dev-only pages: on in `npm run dev`, or in a built app after localStorage['hs.dev'] = '1'. */
export const isDev = () => import.meta.env.DEV || localStorage.getItem('hs.dev') === '1';

const Styleguide = lazy(() => import('../features/dev/Styleguide'));

function Placeholder({ title }: { title: string }) {
  return <PageHeader eyebrow="Hanzi Studio" title={title} />;
}

const routes = [
  {
    element: <Layout />,
    children: [
      { path: '/', element: <Placeholder title="Today" /> },
      { path: '/path', element: <Placeholder title="Path" /> },
      { path: '/practice', element: <Placeholder title="Practice" /> },
      { path: '/library', element: <Placeholder title="Library" /> },
      { path: '/stats', element: <Placeholder title="Stats" /> },
      { path: '/settings', element: <Placeholder title="Settings" /> },
      ...(isDev()
        ? [
            {
              path: '/dev/styleguide',
              element: (
                <Suspense fallback={null}>
                  <Styleguide />
                </Suspense>
              ),
            },
          ]
        : []),
    ],
  },
];

const router = createBrowserRouter(routes);

export function App() {
  return <RouterProvider router={router} />;
}
