import { lazy, Suspense } from 'react';
import { createBrowserRouter, RouterProvider } from 'react-router';
import { Layout } from './Layout';
import { AppDataProvider } from './AppData';
import { Licences } from '../features/settings/Licences';
import { Settings } from '../features/settings/Settings';
import { Today } from '../features/today/Today';
import { Session } from '../features/session/Session';
import { Lesson } from '../features/lesson/Lesson';
import { Onboarding } from '../features/onboarding/Onboarding';
import { SentencePractice } from '../features/practice/SentencePractice';
import { Path } from '../features/path/Path';
import { Library, LibraryDetail } from '../features/library/Library';
import { Stats } from '../features/stats/Stats';
import {
  FreeWritingPage,
  Practice,
  ToneDrillPage,
  WeakSpotsPage,
  ZhuyinDrillPage,
} from '../features/practice/Practice';

/** Dev-only pages: on in `npm run dev`, or in a built app after localStorage['hs.dev'] = '1'. */
export const isDev = () => import.meta.env.DEV || localStorage.getItem('hs.dev') === '1';

const Styleguide = lazy(() => import('../features/dev/Styleguide'));
const AudioQA = lazy(() => import('../features/dev/AudioQA'));

const routes = [
  { path: '/welcome', element: <Onboarding /> },
  { path: '/session/:block', element: <Session /> },
  { path: '/practice/sentences', element: <SentencePractice /> },
  { path: '/practice/weak', element: <WeakSpotsPage /> },
  { path: '/practice/tones/:mode', element: <ToneDrillPage /> },
  { path: '/practice/zhuyin/:mode', element: <ZhuyinDrillPage /> },
  { path: '/practice/write/:charId', element: <FreeWritingPage /> },
  { path: '/lesson/:id', element: <Lesson /> },
  {
    element: <Layout />,
    children: [
      { path: '/', element: <Today /> },
      { path: '/path', element: <Path /> },
      { path: '/practice', element: <Practice /> },
      { path: '/library', element: <Library /> },
      { path: '/library/:id', element: <LibraryDetail /> },
      { path: '/stats', element: <Stats /> },
      { path: '/settings', element: <Settings /> },
      { path: '/licences', element: <Licences /> },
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
            {
              path: '/dev/audio',
              element: (
                <Suspense fallback={null}>
                  <AudioQA />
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
  return (
    <AppDataProvider>
      <RouterProvider router={router} />
    </AppDataProvider>
  );
}
