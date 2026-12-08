import { Navigate, type RouteObject } from 'react-router'
import { RequireAuth } from './components/RequireAuth'
import { MainLayout } from './layouts/MainLayout'
import { BriefingAnalysisPage } from './pages/BriefingAnalysisPage'
import { BriefingAnswersPage } from './pages/BriefingAnswersPage'
import { BriefingDetailPage } from './pages/BriefingDetailPage'
import { BriefingsPage } from './pages/BriefingsPage'
import { HomePage } from './pages/HomePage'
import { LoginPage } from './pages/LoginPage'
import { NewBriefingPage } from './pages/NewBriefingPage'
import { NotFoundPage } from './pages/NotFoundPage'
import { PublicBriefingPage } from './pages/PublicBriefingPage'
import { QuestionnaireDetailPage } from './pages/QuestionnaireDetailPage'
import { QuestionnairesPage } from './pages/QuestionnairesPage'

export const routes: RouteObject[] = [
  // Públicas
  { path: '/login', element: <LoginPage /> },
  { path: '/responder', element: <PublicBriefingPage /> },
  // Administrativas (exigem sessão)
  {
    element: <RequireAuth />,
    children: [
      {
        element: <MainLayout />,
        children: [
          { index: true, element: <Navigate to="/briefings" replace /> },
          { path: 'briefings', element: <BriefingsPage /> },
          { path: 'briefings/novo', element: <NewBriefingPage /> },
          { path: 'briefings/:id', element: <BriefingDetailPage /> },
          { path: 'briefings/:id/respostas', element: <BriefingAnswersPage /> },
          { path: 'briefings/:id/analise', element: <BriefingAnalysisPage /> },
          { path: 'questionarios', element: <QuestionnairesPage /> },
          { path: 'questionarios/:slug', element: <QuestionnaireDetailPage /> },
          { path: 'status', element: <HomePage /> },
          { path: '*', element: <NotFoundPage /> },
        ],
      },
    ],
  },
]
