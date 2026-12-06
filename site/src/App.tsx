import { Suspense } from 'react'
import { lessonIdFromKey, lessonKey } from './content'
import { createBrowserRouter, Navigate, RouterProvider, useParams } from 'react-router-dom'
import { AppLayout } from './components/layout/AppLayout'
import { lazyRoute, watchChunkLoads } from './components/layout/lazyRoute'
import { RouteError } from './components/layout/RouteError'
import { startStats } from './lib/stats'

// Route → page file. Each page file is owned by one builder (see docs/ARCHITECTURE.md).
// Each page is its own chunk. lazyRoute (not React.lazy) starts a page over after a failed load (a
// fresh load once the server answers), so a page opened offline works once the connection is back
// (components/layout/lazyRoute.ts).
const HomePage = lazyRoute(() => import('./pages/HomePage'))
const LessonPage = lazyRoute(() => import('./pages/LessonPage'))
const PracticePage = lazyRoute(() => import('./pages/PracticePage'))
const ReviewPage = lazyRoute(() => import('./pages/ReviewPage'))
const WorksheetPage = lazyRoute(() => import('./pages/WorksheetPage'))
const ProgressPage = lazyRoute(() => import('./pages/ProgressPage'))
const AccountPage = lazyRoute(() => import('./pages/AccountPage'))
const NotFoundPage = lazyRoute(() => import('./pages/NotFoundPage'))
const UnitPage = lazyRoute(() => import('./pages/UnitPage'))
const UnitTestPage = lazyRoute(() => import('./pages/UnitTestPage'))
const ExamPage = lazyRoute(() => import('./pages/ExamPage'))
const NotesPrintPage = lazyRoute(() => import('./pages/NotesPrintPage'))
const UnitPrintPage = lazyRoute(() => import('./pages/UnitPrintPage'))
const SettingsPage = lazyRoute(() => import('./pages/SettingsPage'))
const UnitsPage = lazyRoute(() => import('./pages/UnitsPage'))
const PrivacyPage = lazyRoute(() => import('./pages/PrivacyPage'))
// The admin dashboard (src/admin/): its own chunk, loaded only when /admin is opened.
const AdminPage = lazyRoute(() => import('./pages/AdminPage'))

/** Lesson quizzes were removed; old links go to the lesson's practice. */
function LegacyQuizRedirect() {
  const { lessonId = '' } = useParams()
  return <Navigate to={`/practice/${encodeURIComponent(lessonKey(lessonIdFromKey(lessonId)))}`} replace />
}

const page = (el: React.ReactNode) => <Suspense fallback={<div className="page-loading" aria-busy="true" />}>{el}</Suspense>

const router = createBrowserRouter([
  {
    element: <AppLayout />,
    // a crash in the layout itself replaces the whole page…
    errorElement: <RouteError />,
    children: [
      {
        // …a crash in a page keeps the header and tab bar around the message
        errorElement: <RouteError />,
        children: [
          { path: '/', element: page(<HomePage />) },
          { path: '/units', element: page(<UnitsPage />) },
          // the course and courses pages were removed (owner): old links land on the Units page
          { path: '/courses', element: <Navigate to="/units" replace /> },
          { path: '/course/:courseSlug', element: <Navigate to="/units" replace /> },
          { path: '/course/:courseSlug/:unitSlug', element: page(<UnitPage />) },
          { path: '/course/:courseSlug/:unitSlug/:lessonSlug', element: page(<LessonPage />) },
          { path: '/practice/:lessonId', element: page(<PracticePage />) },
          { path: '/quiz/:lessonId', element: <LegacyQuizRedirect /> },
          { path: '/test/:unitId', element: page(<UnitTestPage />) },
          { path: '/exam/:courseId', element: page(<ExamPage />) },
          // the mastery challenge was removed (owner): old links land on the home page
          { path: '/challenge/*', element: <Navigate to="/" replace /> },
          { path: '/search', element: <Navigate to="/" replace /> },
          { path: '/settings', element: page(<SettingsPage />) },
          { path: '/review', element: page(<ReviewPage />) },
          { path: '/progress', element: page(<ProgressPage />) },
          { path: '/account', element: page(<AccountPage />) },
          { path: '/privacy', element: page(<PrivacyPage />) },
          { path: '*', element: page(<NotFoundPage />) },
        ],
      },
    ],
  },
  // Print-friendly, no app chrome.
  { path: '/worksheet/:lessonId', element: page(<WorksheetPage />), errorElement: <RouteError /> },
  { path: '/print/notes/:lessonId', element: page(<NotesPrintPage />), errorElement: <RouteError /> },
  { path: '/print/unit/:unitId', element: page(<UnitPrintPage />), errorElement: <RouteError /> },
  // The admin dashboard, full screen in its own shell (sidebar, header). Admins only: the page asks
  // the API's admin gate; the account menu links here for them.
  { path: '/admin', element: page(<AdminPage />), errorElement: <RouteError /> },
])

// Anonymous counts (lib/stats): page views from the router, progress from the store. Only a small
// stand-in (lib/stats/index.ts) loads before the first render: it takes the progress baseline now
// and keeps what happens until the counting code (runtime.ts) loads with import() once the page has
// loaded and the browser is idle, then hands it over, so the first page view and early progress are
// still counted. Nothing is sent under GPC, DNT or with the Settings switch off; see the Privacy page.
startStats(router)

// A deploy that replaced the chunks while this tab was open: reload to pick up the new build (only
// when the server answers, and at most once in a few minutes, so it never loops; see lazyRoute.ts).
watchChunkLoads()

export default function App() {
  return <RouterProvider router={router} />
}
