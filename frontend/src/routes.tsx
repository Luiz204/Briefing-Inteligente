import type { RouteObject } from 'react-router'
import { MainLayout } from './layouts/MainLayout'
import { HomePage } from './pages/HomePage'
import { NotFoundPage } from './pages/NotFoundPage'
import { QuestionnaireDetailPage } from './pages/QuestionnaireDetailPage'
import { QuestionnairesPage } from './pages/QuestionnairesPage'

export const routes: RouteObject[] = [
  {
    element: <MainLayout />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'questionarios', element: <QuestionnairesPage /> },
      { path: 'questionarios/:slug', element: <QuestionnaireDetailPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]
