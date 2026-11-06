import { lazy, Suspense } from 'react'
import { lessonIdFromKey, lessonKey } from './content'
import { createBrowserRouter, Navigate, RouterProvider, useParams } from 'react-router-dom'
import { AppLayout } from './components/layout/AppLayout'
import { RouteError } from './components/layout/RouteError'

// Route → page file. Each page file is owned by one builder (see docs/ARCHITECTURE.md).
const HomePage = lazy(() => import('./pages/HomePage'))
const CoursesPage = lazy(() => import('./pages/CoursesPage'))
const CoursePage = lazy(() => import('./pages/CoursePage'))
const LessonPage = lazy(() => import('./pages/LessonPage'))
const PracticePage = lazy(() => import('./pages/PracticePage'))
const ReviewPage = lazy(() => import('./pages/ReviewPage'))
const WorksheetPage = lazy(() => import('./pages/WorksheetPage'))
const ProgressPage = lazy(() => import('./pages/ProgressPage'))
const AccountPage = lazy(() => import('./pages/AccountPage'))
const NotFoundPage = lazy(() => import('./pages/NotFoundPage'))
const UnitPage = lazy(() => import('./pages/UnitPage'))
const UnitTestPage = lazy(() => import('./pages/UnitTestPage'))
const ExamPage = lazy(() => import('./pages/ExamPage'))
const ChallengePage = lazy(() => import('./pages/ChallengePage'))
const NotesPrintPage = lazy(() => import('./pages/NotesPrintPage'))
const UnitPrintPage = lazy(() => import('./pages/UnitPrintPage'))
const SearchPage = lazy(() => import('./pages/SearchPage'))
const SettingsPage = lazy(() => import('./pages/SettingsPage'))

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
          { path: '/courses', element: page(<CoursesPage />) },
          { path: '/course/:courseSlug', element: page(<CoursePage />) },
          { path: '/course/:courseSlug/:unitSlug', element: page(<UnitPage />) },
          { path: '/course/:courseSlug/:unitSlug/:lessonSlug', element: page(<LessonPage />) },
          { path: '/practice/:lessonId', element: page(<PracticePage />) },
          { path: '/quiz/:lessonId', element: <LegacyQuizRedirect /> },
          { path: '/test/:unitId', element: page(<UnitTestPage />) },
          { path: '/exam/:courseId', element: page(<ExamPage />) },
          { path: '/challenge/:courseId', element: page(<ChallengePage />) },
          { path: '/search', element: page(<SearchPage />) },
          { path: '/settings', element: page(<SettingsPage />) },
          { path: '/review', element: page(<ReviewPage />) },
          { path: '/progress', element: page(<ProgressPage />) },
          { path: '/account', element: page(<AccountPage />) },
          { path: '*', element: page(<NotFoundPage />) },
        ],
      },
    ],
  },
  // Print-friendly, no app chrome.
  { path: '/worksheet/:lessonId', element: page(<WorksheetPage />), errorElement: <RouteError /> },
  { path: '/print/notes/:lessonId', element: page(<NotesPrintPage />), errorElement: <RouteError /> },
  { path: '/print/unit/:unitId', element: page(<UnitPrintPage />), errorElement: <RouteError /> },
])

export default function App() {
  return <RouterProvider router={router} />
}
