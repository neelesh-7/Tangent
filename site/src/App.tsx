import { lazy, Suspense } from 'react'
import { createBrowserRouter, RouterProvider } from 'react-router-dom'
import { AppLayout } from './components/layout/AppLayout'

// Route → page file. Each page file is owned by one builder (see docs/ARCHITECTURE.md).
const HomePage = lazy(() => import('./pages/HomePage'))
const CoursesPage = lazy(() => import('./pages/CoursesPage'))
const CoursePage = lazy(() => import('./pages/CoursePage'))
const LessonPage = lazy(() => import('./pages/LessonPage'))
const PracticePage = lazy(() => import('./pages/PracticePage'))
const QuizPage = lazy(() => import('./pages/QuizPage'))
const ReviewPage = lazy(() => import('./pages/ReviewPage'))
const WorksheetPage = lazy(() => import('./pages/WorksheetPage'))
const ProgressPage = lazy(() => import('./pages/ProgressPage'))
const AccountPage = lazy(() => import('./pages/AccountPage'))
const NotFoundPage = lazy(() => import('./pages/NotFoundPage'))

const page = (el: React.ReactNode) => <Suspense fallback={<div className="page-loading" aria-busy="true" />}>{el}</Suspense>

const router = createBrowserRouter([
  {
    element: <AppLayout />,
    children: [
      { path: '/', element: page(<HomePage />) },
      { path: '/courses', element: page(<CoursesPage />) },
      { path: '/course/:courseSlug', element: page(<CoursePage />) },
      { path: '/course/:courseSlug/:unitSlug', element: page(<CoursePage />) },
      { path: '/course/:courseSlug/:unitSlug/:lessonSlug', element: page(<LessonPage />) },
      { path: '/practice/:lessonId', element: page(<PracticePage />) },
      { path: '/quiz/:lessonId', element: page(<QuizPage />) },
      { path: '/review', element: page(<ReviewPage />) },
      { path: '/progress', element: page(<ProgressPage />) },
      { path: '/account', element: page(<AccountPage />) },
      { path: '*', element: page(<NotFoundPage />) },
    ],
  },
  // Print-friendly, no app chrome.
  { path: '/worksheet/:lessonId', element: page(<WorksheetPage />) },
])

export default function App() {
  return <RouterProvider router={router} />
}
