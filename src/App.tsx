import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Plus,
  BookOpen,
  ClipboardList,
  FileText,
  BarChart3,
  Clock,
  CheckCircle,
  AlertCircle,
  Users,
  Settings,
  Shield,
  Activity,
  Link2,
  Flag,
  GraduationCap,
  Database,
} from 'lucide-react';
import { useAuth } from './contexts/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import DashboardLayout from './components/layout/DashboardLayout';
import Loading from './components/ui/Loading';

import Login from './pages/auth/Login';
import Signup from './pages/auth/Signup';
import ForgotPassword from './pages/auth/ForgotPassword';
import ResetPassword from './pages/auth/ResetPassword';

import LecturerDashboard from './pages/lecturer/Dashboard';
import CreateQuiz from './pages/lecturer/CreateQuiz';
import QuestionBank from './pages/lecturer/QuestionBank';
import MyQuizzes from './pages/lecturer/MyQuizzes';
import Submissions from './pages/lecturer/Submissions';
import SubmissionDetail from './pages/lecturer/SubmissionDetail';
import Analytics from './pages/lecturer/Analytics';
import LiveProctoring from './pages/lecturer/LiveProctoring';

import StudentDashboard from './pages/student/Dashboard';
import AvailableQuizzes from './pages/student/AvailableQuizzes';
import TakeQuiz from './pages/student/TakeQuiz';
import MyAttempts from './pages/student/MyAttempts';
import Results from './pages/student/Results';

import ModeratorDashboard from './pages/moderator/Dashboard';
import PendingQuizzes from './pages/moderator/PendingQuizzes';
import RecentlyApproved from './pages/moderator/RecentlyApproved';
import AdminDashboard from './pages/admin/Dashboard';
import ApprovedQuizzes from './pages/admin/ApprovedQuizzes';
import PublishedQuizzes from './pages/admin/PublishedQuizzes';
import FlaggedQuestions from './pages/admin/FlaggedQuestions';
import AcademicResults from './pages/admin/AcademicResults';
import CohortSessions from './pages/admin/CohortSessions';
import SuperAdminDashboard from './pages/super-admin/Dashboard';
import UserManagement from './pages/super-admin/UserManagement';
import AuditLogs from './pages/super-admin/AuditLogs';
import SystemMaintenance from './pages/super-admin/SystemMaintenance';
import SystemConfiguration from './pages/super-admin/SystemConfiguration';
import AnalyticsReporting from './pages/super-admin/AnalyticsReporting';
import IntegrationManagement from './pages/super-admin/IntegrationManagement';
import QuizTimeExtension from './pages/super-admin/QuizTimeExtension';
import QuizzesOversight from './pages/super-admin/QuizzesOversight';
import CourseManagement from './pages/admin/CourseManagement';

const lecturerMenuItems = [
  { label: 'Dashboard', path: '/lecturer/dashboard', icon: <LayoutDashboard size={18} />, section: 'Overview' },
  { label: 'Create Exams', path: '/lecturer/create-quiz', icon: <Plus size={18} />, section: 'Assessment Authoring' },
  { label: 'Question Bank', path: '/lecturer/question-bank', icon: <BookOpen size={18} />, section: 'Assessment Authoring' },
  { label: 'My Exams', path: '/lecturer/my-quizzes', icon: <ClipboardList size={18} />, section: 'Assessment Authoring' },
  { label: 'Submissions', path: '/lecturer/submissions', icon: <FileText size={18} />, section: 'Grading & Analytics' },
  { label: 'Analytics', path: '/lecturer/analytics', icon: <BarChart3 size={18} />, section: 'Grading & Analytics' },
];

const studentMenuItems = [
  { label: 'Dashboard', path: '/student/dashboard', icon: <LayoutDashboard size={18} />, section: 'Candidate Portal' },
  { label: 'Available Quizzes', path: '/student/quizzes', icon: <BookOpen size={18} />, section: 'Candidate Portal' },
  { label: 'My Attempts', path: '/student/attempts', icon: <Clock size={18} />, section: 'Candidate Portal' },
];

const moderatorMenuItems = [
  { label: 'Dashboard', path: '/moderator/dashboard', icon: <LayoutDashboard size={18} />, section: 'Quality Assurance' },
  { label: 'Pending Quizzes', path: '/moderator/pending-quizzes', icon: <AlertCircle size={18} />, section: 'Quality Assurance' },
  { label: 'Recently Approved', path: '/moderator/recently-approved', icon: <CheckCircle size={18} />, section: 'Quality Assurance' },
];

const adminMenuItems = [
  { label: 'Dashboard', path: '/admin/dashboard', icon: <LayoutDashboard size={18} />, section: 'Overview' },
  { label: 'Course Management', path: '/admin/courses', icon: <BookOpen size={18} />, section: 'Academic Curriculum' },
  { label: 'Question Bank', path: '/admin/question-bank', icon: <Database size={18} />, section: 'Academic Curriculum' },
  { label: 'Approved Quizzes', path: '/admin/approved-quizzes', icon: <CheckCircle size={18} />, section: 'Exam Operations' },
  { label: 'Published Quizzes', path: '/admin/published-quizzes', icon: <BookOpen size={18} />, section: 'Exam Operations' },
  { label: 'Cohort Sessions & PINs', path: '/admin/cohort-sessions', icon: <Users size={18} />, section: 'Exam Operations' },
  { label: 'Time Extensions', path: '/admin/time-extension', icon: <Clock size={18} />, section: 'Exam Operations' },
  { label: 'Flagged Questions', path: '/admin/flagged-questions', icon: <Flag size={18} />, section: 'Exam Operations' },
  { label: 'Academic Results', path: '/admin/academic-results', icon: <GraduationCap size={18} />, section: 'Registry & Directory' },
  { label: 'User Management', path: '/admin/users', icon: <Users size={18} />, section: 'Registry & Directory' },
];

const superAdminMenuItems = [
  { label: 'Dashboard', path: '/super-admin/dashboard', icon: <LayoutDashboard size={18} />, section: 'Command Center' },
  { label: 'Analytics & Reports', path: '/super-admin/analytics', icon: <BarChart3 size={18} />, section: 'Command Center' },
  { label: 'Course Management', path: '/super-admin/courses', icon: <BookOpen size={18} />, section: 'Academic & Exams' },
  { label: 'Question Bank', path: '/super-admin/question-bank', icon: <Database size={18} />, section: 'Academic & Exams' },
  { label: 'Quizzes & Submissions', path: '/super-admin/quizzes', icon: <FileText size={18} />, section: 'Academic & Exams' },
  { label: 'Academic Results', path: '/super-admin/academic-results', icon: <GraduationCap size={18} />, section: 'Academic & Exams' },
  { label: 'Cohort Sessions & PINs', path: '/super-admin/cohort-sessions', icon: <Users size={18} />, section: 'Live CBT Operations' },
  { label: 'Time Extensions', path: '/super-admin/time-extension', icon: <Clock size={18} />, section: 'Live CBT Operations' },
  { label: 'User Management', path: '/super-admin/users', icon: <Users size={18} />, section: 'Governance & Security' },
  { label: 'Audit & Security Logs', path: '/super-admin/audit-logs', icon: <Shield size={18} />, section: 'Governance & Security' },
  { label: 'System Maintenance', path: '/super-admin/maintenance', icon: <Activity size={18} />, section: 'Platform Infrastructure' },
  { label: 'System Configuration', path: '/super-admin/configuration', icon: <Settings size={18} />, section: 'Platform Infrastructure' },
  { label: 'Integrations', path: '/super-admin/integrations', icon: <Link2 size={18} />, section: 'Platform Infrastructure' },
];

function DashboardRouter() {
  const { user, loading } = useAuth();

  if (loading) {
    return <Loading />;
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (user.role === 'lecturer') {
    return <Navigate to="/lecturer/dashboard" replace />;
  } else if (user.role === 'student') {
    return <Navigate to="/student/dashboard" replace />;
  } else if (user.role === 'moderator') {
    return <Navigate to="/moderator/dashboard" replace />;
  } else if (user.role === 'admin') {
    return <Navigate to="/admin/dashboard" replace />;
  } else if (user.role === 'super_admin') {
    return <Navigate to="/super-admin/dashboard" replace />;
  } else {
    return <Navigate to="/login" replace />;
  }
}

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password" element={<ResetPassword />} />

        <Route path="/dashboard" element={<DashboardRouter />} />

        <Route
          path="/lecturer/*"
          element={
            <ProtectedRoute requiredRole="lecturer">
              <DashboardLayout menuItems={lecturerMenuItems}>
                <Routes>
                  <Route path="dashboard" element={<LecturerDashboard />} />
                  <Route path="create-quiz" element={<CreateQuiz />} />
                  <Route path="edit-quiz/:id" element={<CreateQuiz />} />
                  <Route path="question-bank" element={<QuestionBank />} />
                  <Route path="my-quizzes" element={<MyQuizzes />} />
                  <Route path="submissions" element={<Submissions />} />
                  <Route path="submission/:id" element={<SubmissionDetail />} />
                  <Route path="analytics" element={<Analytics />} />
                  <Route path="quiz/:quizId/live-proctoring" element={<LiveProctoring />} />
                </Routes>
              </DashboardLayout>
            </ProtectedRoute>
          }
        />

        <Route
          path="/student/*"
          element={
            <ProtectedRoute requiredRole="student">
              <DashboardLayout menuItems={studentMenuItems}>
                <Routes>
                  <Route path="dashboard" element={<StudentDashboard />} />
                  <Route path="quizzes" element={<AvailableQuizzes />} />
                  <Route path="quiz/:id" element={<TakeQuiz />} />
                  <Route path="attempts" element={<MyAttempts />} />
                  <Route path="result/:id" element={<Results />} />
                </Routes>
              </DashboardLayout>
            </ProtectedRoute>
          }
        />

        <Route
          path="/moderator/*"
          element={
            <ProtectedRoute requiredRole="moderator">
              <DashboardLayout menuItems={moderatorMenuItems}>
                <Routes>
                  <Route path="dashboard" element={<ModeratorDashboard />} />
                  <Route path="pending-quizzes" element={<PendingQuizzes />} />
                  <Route path="recently-approved" element={<RecentlyApproved />} />
                </Routes>
              </DashboardLayout>
            </ProtectedRoute>
          }
        />

        <Route
          path="/admin/*"
          element={
            <ProtectedRoute requiredRole="admin">
              <DashboardLayout menuItems={adminMenuItems}>
                <Routes>
                  <Route path="dashboard" element={<AdminDashboard />} />
                  <Route path="courses" element={<CourseManagement />} />
                  <Route path="question-bank" element={<QuestionBank />} />
                  <Route path="cohort-sessions" element={<CohortSessions />} />
                  <Route path="time-extension" element={<QuizTimeExtension />} />
                  <Route path="users" element={<UserManagement />} />
                  <Route path="approved-quizzes" element={<ApprovedQuizzes />} />
                  <Route path="published-quizzes" element={<PublishedQuizzes />} />
                  <Route path="flagged-questions" element={<FlaggedQuestions />} />
                  <Route path="academic-results" element={<AcademicResults />} />
                </Routes>
              </DashboardLayout>
            </ProtectedRoute>
          }
        />

        <Route
          path="/super-admin/*"
          element={
            <ProtectedRoute requiredRole="super_admin">
              <DashboardLayout menuItems={superAdminMenuItems}>
                <Routes>
                  <Route path="dashboard" element={<SuperAdminDashboard />} />
                  <Route path="courses" element={<CourseManagement />} />
                  <Route path="question-bank" element={<QuestionBank />} />
                  <Route path="quizzes" element={<QuizzesOversight />} />
                  <Route path="academic-results" element={<AcademicResults />} />
                  <Route path="cohort-sessions" element={<CohortSessions />} />
                  <Route path="users" element={<UserManagement />} />
                  <Route path="audit-logs" element={<AuditLogs />} />
                  <Route path="maintenance" element={<SystemMaintenance />} />
                  <Route path="configuration" element={<SystemConfiguration />} />
                  <Route path="analytics" element={<AnalyticsReporting />} />
                  <Route path="integrations" element={<IntegrationManagement />} />
                  <Route path="time-extension" element={<QuizTimeExtension />} />
                </Routes>
              </DashboardLayout>
            </ProtectedRoute>
          }
        />

        <Route path="/" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
