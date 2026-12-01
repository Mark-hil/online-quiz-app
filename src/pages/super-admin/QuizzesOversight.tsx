import { useEffect, useMemo, useState } from 'react';
import {
  FileText,
  Search,
  Eye,
  Users,
  CheckCircle,
  Clock,
  AlertTriangle,
  Shield,
  ArrowLeft,
  Download,
  Printer,
  FileSpreadsheet,
  FileJson,
} from 'lucide-react';
import Card from '../../components/ui/Card';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import Select from '../../components/ui/Select';
import Modal from '../../components/ui/Modal';
import Pagination from '../../components/ui/Pagination';
import { db } from '../../lib/database';
import { sanitizeQuestionText } from '../../utils/textSanitizer';
import {
  exportAcademicBroadsheetCSV,
  printAcademicDossierReport,
  getLetterGrade,
  parseNumericScore,
  AcademicCandidateRow,
  AcademicCourseMetadata,
} from '../../utils/academicExportUtils';
import { pdfExporter, StudentResultPDF } from '../../utils/pdfExport';
import QuizPerformanceCharts, { StandingFilterType } from './components/QuizPerformanceCharts';

interface QuizRow {
  id: string;
  title: string;
  subject?: string;
  status: string;
  duration_minutes: number;
  total_marks: number;
  is_dynamic_draw?: boolean;
  draw_question_count?: number;
  fixed_question_count?: number;
  lecturer_name?: string;
  lecturer_email?: string;
  created_at: string;
  published_at?: string;
  deadline?: string;
}

interface AttemptRow {
  id: string;
  quiz_id: string;
  student_id: string;
  status: string;
  score?: number | null;
  raw_score?: number | null;
  total_possible_marks?: number | null;
  computed_raw_score?: number | null;
  computed_total_marks?: number | null;
  drawn_question_count?: number | null;
  started_at?: string;
  submitted_at?: string;
  cheated?: boolean;
  cheating_reason?: string;
  tab_switch_count?: number;
  student_name?: string;
  student_email?: string;
  student_index?: string;
}

export default function QuizzesOversight() {
  const [quizzes, setQuizzes] = useState<QuizRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [quizPage, setQuizPage] = useState(1);
  const [quizPageSize, setQuizPageSize] = useState(10);

  // Selected quiz & its submissions
  const [selectedQuiz, setSelectedQuiz] = useState<QuizRow | null>(null);
  const [attempts, setAttempts] = useState<AttemptRow[]>([]);
  const [attemptsLoading, setAttemptsLoading] = useState(false);
  const [attemptSearch, setAttemptSearch] = useState('');
  const [attemptStandingFilter, setAttemptStandingFilter] = useState<StandingFilterType>('all');
  const [attemptPage, setAttemptPage] = useState(1);
  const [attemptPageSize, setAttemptPageSize] = useState(10);

  // Read-only submission inspector modal
  const [inspectedAttempt, setInspectedAttempt] = useState<AttemptRow | null>(null);
  const [attemptQuestions, setAttemptQuestions] = useState<any[]>([]);
  const [studentAnswers, setStudentAnswers] = useState<any[]>([]);
  const [inspectorLoading, setInspectorLoading] = useState(false);

  // Export state
  const [exportingMaster, setExportingMaster] = useState(false);
  const [exportingQuizId, setExportingQuizId] = useState<string | null>(null);

  useEffect(() => {
    loadQuizzes();
  }, []);

  const loadQuizzes = async () => {
    setLoading(true);
    try {
      const data = await db.getAllQuizzesDebug();
      setQuizzes((data as QuizRow[]) || []);
    } catch (error) {
      console.error('Error loading quizzes:', error);
    } finally {
      setLoading(false);
    }
  };

  const openQuizSubmissions = async (quiz: QuizRow) => {
    setSelectedQuiz(quiz);
    setAttemptSearch('');
    setAttemptStandingFilter('all');
    setAttemptPage(1);
    setAttemptsLoading(true);
    try {
      const rawAttempts = (await db.getQuizAttempts(quiz.id)) || [];
      const studentIds = Array.from(
        new Set(rawAttempts.map((a: any) => a.student_id).filter(Boolean))
      ) as string[];
      const profiles = studentIds.length > 0 ? await db.getProfilesByIds(studentIds) : [];
      const profileMap = new Map<string, any>(
        (profiles || []).map((p: any) => [p.id, p])
      );

      setAttempts(
        rawAttempts.map((a: any) => {
          const student = a.student_id ? profileMap.get(a.student_id) : null;
          return {
            ...a,
            student_name: student?.name || a.student_name_snapshot || 'Archived Student',
            student_email: student?.email || a.student_email_snapshot || '',
            student_index: student?.index_number || a.student_index_snapshot || '',
          };
        })
      );
    } catch (error) {
      console.error('Error loading quiz attempts:', error);
      setAttempts([]);
    } finally {
      setAttemptsLoading(false);
    }
  };

  const openInspector = async (attempt: AttemptRow) => {
    setInspectedAttempt(attempt);
    setInspectorLoading(true);
    try {
      const [questions, answers] = await Promise.all([
        db.getAttemptQuestions(attempt.id),
        db.getStudentAnswers(attempt.id),
      ]);
      setAttemptQuestions(questions || []);
      setStudentAnswers(answers || []);
    } catch (error) {
      console.error('Error inspecting attempt:', error);
      setAttemptQuestions([]);
      setStudentAnswers([]);
    } finally {
      setInspectorLoading(false);
    }
  };

  const filteredQuizzes = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return quizzes.filter((quiz) => {
      if (statusFilter !== 'all' && quiz.status !== statusFilter) return false;
      if (!q) return true;
      return (
        quiz.title?.toLowerCase().includes(q) ||
        quiz.subject?.toLowerCase().includes(q) ||
        quiz.lecturer_name?.toLowerCase().includes(q)
      );
    });
  }, [quizzes, searchTerm, statusFilter]);

  const filteredAttempts = useMemo(() => {
    const q = attemptSearch.trim().toLowerCase();
    return attempts.filter((a) => {
      const numScore = parseNumericScore(a.score);
      if (attemptStandingFilter === 'passed' && (numScore === null || numScore < 50)) return false;
      if (attemptStandingFilter === 'failed' && (numScore === null || numScore >= 50)) return false;
      if (attemptStandingFilter === 'in_progress' && a.status !== 'in_progress') return false;
      if (attemptStandingFilter === 'flagged' && !a.cheated) return false;
      if (!q) return true;
      return (
        a.student_name?.toLowerCase().includes(q) ||
        a.student_email?.toLowerCase().includes(q) ||
        a.student_index?.toLowerCase().includes(q)
      );
    });
  }, [attempts, attemptSearch, attemptStandingFilter]);

  useEffect(() => {
    setQuizPage(1);
  }, [searchTerm, statusFilter]);

  useEffect(() => {
    setAttemptPage(1);
  }, [attemptSearch, attemptStandingFilter]);

  const quizTotalPages = Math.max(1, Math.ceil(filteredQuizzes.length / quizPageSize));
  const paginatedQuizzes = useMemo(() => {
    const start = (quizPage - 1) * quizPageSize;
    return filteredQuizzes.slice(start, start + quizPageSize);
  }, [filteredQuizzes, quizPage, quizPageSize]);

  const attemptTotalPages = Math.max(1, Math.ceil(filteredAttempts.length / attemptPageSize));
  const paginatedAttempts = useMemo(() => {
    const start = (attemptPage - 1) * attemptPageSize;
    return filteredAttempts.slice(start, start + attemptPageSize);
  }, [filteredAttempts, attemptPage, attemptPageSize]);

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'published':
        return <Badge variant="success">Published</Badge>;
      case 'approved':
        return <Badge variant="primary">Approved</Badge>;
      case 'pending_approval':
        return <Badge variant="warning">Pending Approval</Badge>;
      case 'rejected':
        return <Badge variant="danger">Rejected</Badge>;
      case 'archived':
        return <Badge variant="secondary">Archived</Badge>;
      default:
        return <Badge variant="secondary">{status}</Badge>;
    }
  };

  const answerMap = useMemo(() => {
    const map = new Map<string, any>();
    for (const ans of studentAnswers) {
      map.set(ans.question_id, ans);
    }
    return map;
  }, [studentAnswers]);

  const buildQuizMetadata = (quiz: QuizRow): AcademicCourseMetadata => ({
    title: quiz.title || 'Examination',
    subject: quiz.subject || 'General',
    academic_year: `${new Date().getFullYear()}/${new Date().getFullYear() + 1}`,
    semester: 'Official Record',
    lecturer_name: quiz.lecturer_name || 'Faculty Lecturer',
    lecturer_email: quiz.lecturer_email || '',
    reviewer_name: 'Super Admin Oversight',
    status: quiz.status || 'Verified',
    submitted_at: quiz.published_at || quiz.created_at,
  });

  const handleQuickQuizBroadsheet = async (quiz: QuizRow, mode: 'csv' | 'print') => {
    setExportingQuizId(quiz.id);
    try {
      const candidates = (await db.getDetailedQuizCandidatesForBroadsheet(quiz.id)) as AcademicCandidateRow[];
      if (!candidates || candidates.length === 0) {
        alert(`No completed submissions found for "${quiz.title}" yet.`);
        return;
      }
      const meta = buildQuizMetadata(quiz);
      if (mode === 'csv') {
        exportAcademicBroadsheetCSV(meta, candidates);
      } else {
        printAcademicDossierReport(meta, candidates);
      }
    } catch (error) {
      console.error('Error exporting quiz broadsheet:', error);
      alert('Failed to generate broadsheet export.');
    } finally {
      setExportingQuizId(null);
    }
  };

  const handleExportSelectedQuizBroadsheet = (mode: 'csv' | 'print') => {
    if (!selectedQuiz) return;
    if (filteredAttempts.length === 0) {
      alert('No student submissions available to export.');
      return;
    }
    const meta = buildQuizMetadata(selectedQuiz);
    const candidates: AcademicCandidateRow[] = filteredAttempts.map((a) => ({
      student_name: a.student_name || 'Unknown Student',
      student_email: a.student_email || '',
      index_number: a.student_index || 'N/A',
      score: a.score ?? null,
      status: a.status,
      started_at: a.started_at,
      submitted_at: a.submitted_at,
      cheated: a.cheated,
      cheating_reason: a.cheating_reason,
      tab_switch_count: a.tab_switch_count,
    }));

    if (mode === 'csv') {
      exportAcademicBroadsheetCSV(meta, candidates);
    } else {
      printAcademicDossierReport(meta, candidates);
    }
  };

  const handleExportSelectedQuizDetailed = (format: 'csv' | 'json') => {
    if (!selectedQuiz) return;
    if (filteredAttempts.length === 0) {
      alert('No student submissions available to export.');
      return;
    }

    const rows = filteredAttempts.map((attempt) => {
      const requiredQuestions =
        Number(attempt.drawn_question_count) > 0
          ? Number(attempt.drawn_question_count)
          : selectedQuiz.is_dynamic_draw && Number(selectedQuiz.draw_question_count) > 0
            ? Number(selectedQuiz.draw_question_count)
            : selectedQuiz.fixed_question_count ?? 0;

      const isCompleted =
        attempt.status === 'submitted' ||
        attempt.status === 'graded' ||
        (attempt.score !== null && attempt.score !== undefined);

      const totalMarks =
        attempt.total_possible_marks ??
        (Number(attempt.computed_total_marks) > 0 ? Number(attempt.computed_total_marks) : null) ??
        (!selectedQuiz.is_dynamic_draw ? selectedQuiz.total_marks : requiredQuestions);

      const rawMarks =
        attempt.raw_score !== null && attempt.raw_score !== undefined
          ? attempt.raw_score
          : isCompleted && attempt.computed_raw_score !== null && attempt.computed_raw_score !== undefined
            ? Number(attempt.computed_raw_score)
            : isCompleted && attempt.score !== null && attempt.score !== undefined && totalMarks
              ? Math.round((Number(attempt.score) / 100) * Number(totalMarks) * 100) / 100
              : null;

      const pct = parseNumericScore(attempt.score);
      const { grade, remark, pass } = getLetterGrade(attempt.score);

      let timeTakenMins = 'N/A';
      if (attempt.started_at && attempt.submitted_at) {
        const diff = (new Date(attempt.submitted_at).getTime() - new Date(attempt.started_at).getTime()) / 60000;
        if (diff >= 0) timeTakenMins = `${diff.toFixed(1)} mins`;
      }

      return {
        'Index Number': attempt.student_index || 'N/A',
        'Student Name': attempt.student_name || 'Unknown Student',
        'Student Email': attempt.student_email || 'N/A',
        'Quiz Title': selectedQuiz.title,
        'Subject': selectedQuiz.subject || 'General',
        'Lecturer': selectedQuiz.lecturer_name || 'Unknown',
        'Status': attempt.status,
        'Questions Count': requiredQuestions,
        'Raw Marks': rawMarks !== null ? rawMarks : 'Pending',
        'Total Marks': totalMarks ?? 'N/A',
        'Percentage (%)': pct !== null ? `${pct}%` : 'Pending',
        'Letter Grade': grade,
        'Academic Standing': pct !== null ? (pass ? `PASS (${remark})` : `FAIL (${remark})`) : 'Pending',
        'Time Taken': timeTakenMins,
        'Integrity Status': attempt.cheated ? 'FLAGGED' : 'CLEAN',
        'Cheating Reason': attempt.cheating_reason || 'None',
        'Tab Switches': attempt.tab_switch_count ?? 0,
        'Started At': attempt.started_at ? new Date(attempt.started_at).toLocaleString() : 'N/A',
        'Submitted At': attempt.submitted_at ? new Date(attempt.submitted_at).toLocaleString() : 'Not submitted',
        'Attempt ID': attempt.id,
      };
    });

    const cleanTitle = (selectedQuiz.title || 'Quiz').replace(/[^a-zA-Z0-9]/g, '_');
    const timestamp = new Date().toISOString().slice(0, 10);

    if (format === 'json') {
      const jsonBlob = new Blob([JSON.stringify(rows, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(jsonBlob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `Student_Results_${cleanTitle}_${timestamp}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      return;
    }

    const headers = Object.keys(rows[0]);
    const csvContent =
      '\uFEFF' +
      [
        headers.join(','),
        ...rows.map((r) =>
          headers
            .map((h) => {
              const val = String(r[h as keyof typeof r] ?? '');
              return `"${val.replace(/"/g, '""')}"`;
            })
            .join(',')
        ),
      ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Student_Results_${cleanTitle}_${timestamp}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleExportMasterPlatformResults = async (format: 'csv' | 'json') => {
    setExportingMaster(true);
    try {
      const allAttempts = ((await db.getAllQuizAttemptsForExport()) as any[]) || [];
      if (allAttempts.length === 0) {
        alert('No student quiz attempts found in the system yet.');
        return;
      }

      // Filter to matching filteredQuizzes if a search/status filter is active
      const allowedQuizIds = new Set(filteredQuizzes.map((q) => q.id));
      const scopedAttempts =
        searchTerm.trim() || statusFilter !== 'all'
          ? allAttempts.filter((a) => allowedQuizIds.has(a.quiz_id))
          : allAttempts;

      if (scopedAttempts.length === 0) {
        alert('No student attempts match the currently filtered quizzes.');
        return;
      }

      const rows = scopedAttempts.map((a) => {
        const pct = parseNumericScore(a.score);
        const { grade, remark, pass } = getLetterGrade(a.score);
        const totalMarks =
          a.is_dynamic_draw && Number(a.draw_question_count) > 0
            ? Number(a.draw_question_count)
            : Number(a.total_marks) || 0;
        const rawScore =
          pct !== null && totalMarks > 0
            ? Math.round((pct / 100) * totalMarks * 100) / 100
            : null;

        return {
          'Index Number': a.index_number || 'N/A',
          'Student Name': a.student_name || 'Unknown Student',
          'Student Email': a.student_email || 'N/A',
          'Cohort / Session': a.cohort_session || 'Main Cohort',
          'Quiz Title': a.quiz_title || 'Unknown Quiz',
          'Subject': a.quiz_subject || 'General',
          'Lecturer': a.lecturer_name || 'Faculty',
          'Attempt Status': a.status || 'N/A',
          'Raw Score': rawScore !== null ? rawScore : 'Pending',
          'Total Marks': totalMarks,
          'Percentage (%)': pct !== null ? `${pct}%` : 'Pending',
          'Letter Grade': grade,
          'Academic Standing': pct !== null ? (pass ? `PASS (${remark})` : `FAIL (${remark})`) : 'Pending',
          'Proctoring Integrity': a.cheated ? `VIOLATION (${a.cheating_reason || 'Cheating Flagged'})` : 'Clean',
          'Tab Switches': a.tab_switch_count ?? 0,
          'Copy Attempts': a.copy_attempts ?? 0,
          'Right Clicks': a.right_click_count ?? 0,
          'Started At': a.started_at ? new Date(a.started_at).toLocaleString() : 'N/A',
          'Submitted At': a.submitted_at ? new Date(a.submitted_at).toLocaleString() : 'Not submitted',
          'Attempt ID': a.attempt_id,
        };
      });

      const timestamp = new Date().toISOString().slice(0, 10);
      if (format === 'json') {
        const jsonBlob = new Blob([JSON.stringify(rows, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(jsonBlob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `Master_Student_Results_${timestamp}.json`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
        return;
      }

      const headers = Object.keys(rows[0]);
      const csvContent =
        '\uFEFF' +
        [
          headers.join(','),
          ...rows.map((r) =>
            headers
              .map((h) => {
                const val = String(r[h as keyof typeof r] ?? '');
                return `"${val.replace(/"/g, '""')}"`;
              })
              .join(',')
          ),
        ].join('\n');

      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `Master_Student_Results_${timestamp}.csv`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (error: any) {
      console.error('Error exporting master platform results:', error);
      alert(`Failed to export master student results: ${error?.message || 'Database connection error. Please try again.'}`);
    } finally {
      setExportingMaster(false);
    }
  };

  const handleExportInspectedStudentPDF = () => {
    if (!inspectedAttempt || !selectedQuiz) return;

    const totalPossibleMarks =
      inspectedAttempt.total_possible_marks ||
      attemptQuestions.reduce((s, q) => s + Number(q.marks || 1), 0) ||
      (!selectedQuiz.is_dynamic_draw ? selectedQuiz.total_marks : Number(selectedQuiz.draw_question_count) || 0);

    const rawMarksObtained =
      inspectedAttempt.raw_score ??
      studentAnswers.reduce((s, a) => s + Number(a.marks_obtained || 0), 0);

    const pct = parseNumericScore(inspectedAttempt.score) ?? 0;

    const formattedAnswers = attemptQuestions.map((q) => {
      const key = q.question_bank_id || q.question_id || q.id;
      const ans = answerMap.get(key) || answerMap.get(q.question_id) || answerMap.get(q.question_bank_id);
      return {
        questionText: sanitizeQuestionText(q.question_text) || 'Question',
        studentAnswer: ans?.answer_text ? sanitizeQuestionText(ans.answer_text) : 'No answer provided',
        correctAnswer: q.correct_answer ? sanitizeQuestionText(q.correct_answer) : undefined,
        marks: Number(q.marks || 1),
        obtainedMarks: Number(ans?.marks_obtained ?? 0),
        isCorrect: Boolean(ans?.is_correct),
      };
    });

    const pdfData: StudentResultPDF = {
      studentName: inspectedAttempt.student_name || 'Student',
      studentEmail: inspectedAttempt.student_index
        ? `${inspectedAttempt.student_index} (${inspectedAttempt.student_email || 'No email'})`
        : inspectedAttempt.student_email || 'N/A',
      quizTitle: selectedQuiz.title,
      subject: selectedQuiz.subject || 'General',
      score: rawMarksObtained,
      totalMarks: totalPossibleMarks,
      percentage: pct,
      status: inspectedAttempt.status,
      submittedAt: inspectedAttempt.submitted_at || inspectedAttempt.started_at || new Date().toISOString(),
      cheated: inspectedAttempt.cheated,
      cheatingReason: inspectedAttempt.cheating_reason,
      tabSwitchCount: inspectedAttempt.tab_switch_count,
      answers: formattedAnswers,
    };

    pdfExporter.exportStudentResult(pdfData);
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-24 space-y-3">
        <div className="w-8 h-8 border-3 border-blue-600 border-t-transparent rounded-full animate-spin" />
        <p className="text-sm font-medium text-gray-500">Loading quizzes & submissions...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 tracking-tight">
            Quizzes & Submissions Oversight
          </h1>
          <p className="text-sm text-gray-600 mt-0.5">
            Platform visibility into all quizzes, attempt statuses, student submissions, and result exports.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          {!selectedQuiz && (
            <>
              <Button
                size="sm"
                onClick={() => handleExportMasterPlatformResults('csv')}
                disabled={exportingMaster}
                className="bg-emerald-600 hover:bg-emerald-700 text-white"
                title="Download all student quiz results across the platform as CSV"
              >
                <FileSpreadsheet size={14} className="mr-1.5" />
                {exportingMaster ? 'Exporting...' : 'Export All Results (CSV)'}
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => handleExportMasterPlatformResults('json')}
                disabled={exportingMaster}
                title="Download all student quiz results as JSON"
              >
                <FileJson size={14} className="mr-1.5" />
                Export JSON
              </Button>
            </>
          )}
          <Badge variant="primary" className="inline-flex items-center gap-1.5">
            <Shield size={14} />
            Super Admin Oversight
          </Badge>
        </div>
      </div>

      {!selectedQuiz ? (
        <>
          {/* Filters */}
          <Card className="p-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="md:col-span-2 relative">
                <Search size={16} className="absolute left-3 top-3 text-gray-400" />
                <Input
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search by quiz title, subject, or lecturer..."
                  className="pl-9"
                />
              </div>
              <Select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                options={[
                  { value: 'all', label: 'All Statuses' },
                  { value: 'published', label: 'Published' },
                  { value: 'approved', label: 'Approved' },
                  { value: 'pending_approval', label: 'Pending Approval' },
                  { value: 'draft', label: 'Draft' },
                  { value: 'rejected', label: 'Rejected' },
                  { value: 'archived', label: 'Archived' },
                ]}
              />
            </div>
          </Card>

          {/* Quizzes Table */}
          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-gray-50 border-b border-gray-200 text-xs font-semibold text-gray-600 uppercase tracking-wider">
                    <th className="py-3 px-4">Quiz</th>
                    <th className="py-3 px-4">Lecturer</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Duration / Marks</th>
                    <th className="py-3 px-4 text-right">Submissions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 text-sm">
                  {paginatedQuizzes.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-12 text-center text-gray-500">
                        <FileText size={32} className="mx-auto mb-2 text-gray-300" />
                        No quizzes match your current filters.
                      </td>
                    </tr>
                  ) : (
                    paginatedQuizzes.map((quiz) => (
                      <tr key={quiz.id} className="hover:bg-gray-50/70">
                        <td className="py-3 px-4">
                          <p className="font-semibold text-gray-900">{quiz.title}</p>
                          <p className="text-xs text-gray-500">{quiz.subject || 'General'}</p>
                        </td>
                        <td className="py-3 px-4">
                          <p className="text-gray-900">{quiz.lecturer_name || 'Unknown'}</p>
                          <p className="text-xs text-gray-500">{quiz.lecturer_email}</p>
                        </td>
                        <td className="py-3 px-4">{getStatusBadge(quiz.status)}</td>
                        <td className="py-3 px-4 text-xs text-gray-600">
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                            <span className="inline-flex items-center gap-1">
                              <Clock size={13} /> {quiz.duration_minutes}m
                            </span>
                            <span>
                              {quiz.is_dynamic_draw && Number(quiz.draw_question_count) > 0
                                ? `${quiz.draw_question_count} Qs drawn from bank`
                                : `${quiz.fixed_question_count ?? '-'} Qs (${quiz.total_marks} marks)`}
                            </span>
                          </div>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              onClick={() => handleQuickQuizBroadsheet(quiz, 'csv')}
                              disabled={exportingQuizId === quiz.id}
                              title="Export Official Broadsheet (CSV)"
                              className="p-1.5 text-gray-500 hover:text-emerald-700 hover:bg-emerald-50 rounded-lg transition-colors"
                            >
                              <Download size={15} />
                            </button>
                            <button
                              onClick={() => handleQuickQuizBroadsheet(quiz, 'print')}
                              disabled={exportingQuizId === quiz.id}
                              title="Print / Save Official Grade Dossier (PDF)"
                              className="p-1.5 text-gray-500 hover:text-blue-700 hover:bg-blue-50 rounded-lg transition-colors"
                            >
                              <Printer size={15} />
                            </button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => openQuizSubmissions(quiz)}
                            >
                              <Users size={14} className="mr-1.5" />
                              View Submissions
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
            {filteredQuizzes.length > 0 && (
              <div className="px-4 py-3 border-t border-gray-200">
                <Pagination
                  currentPage={quizPage}
                  totalPages={quizTotalPages}
                  onPageChange={setQuizPage}
                  totalItems={filteredQuizzes.length}
                  itemsPerPage={quizPageSize}
                  onItemsPerPageChange={(size) => {
                    setQuizPageSize(size);
                    setQuizPage(1);
                  }}
                />
              </div>
            )}
          </Card>
        </>
      ) : (
        <>
          {/* Selected Quiz Submissions View */}
          <Card className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <Button variant="outline" size="sm" onClick={() => setSelectedQuiz(null)}>
                <ArrowLeft size={15} className="mr-1" />
                Back to Quizzes
              </Button>
              <div>
                <h2 className="font-semibold text-gray-900">{selectedQuiz.title}</h2>
                <p className="text-xs text-gray-500">
                  {selectedQuiz.lecturer_name} •{' '}
                  {selectedQuiz.is_dynamic_draw && Number(selectedQuiz.draw_question_count) > 0
                    ? `${selectedQuiz.draw_question_count} questions to answer`
                    : `${selectedQuiz.fixed_question_count ?? '-'} questions to answer`}{' '}
                  • {attempts.length} attempt(s)
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                size="sm"
                onClick={() => handleExportSelectedQuizBroadsheet('csv')}
                disabled={filteredAttempts.length === 0}
                className="bg-emerald-600 hover:bg-emerald-700 text-white"
                title="Download Official Broadsheet CSV for this quiz"
              >
                <Download size={14} className="mr-1.5" />
                Broadsheet CSV
              </Button>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => handleExportSelectedQuizBroadsheet('print')}
                disabled={filteredAttempts.length === 0}
                title="Generate Printable Official Academic Dossier (PDF)"
              >
                <Printer size={14} className="mr-1.5" />
                Print Dossier
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => handleExportSelectedQuizDetailed('csv')}
                disabled={filteredAttempts.length === 0}
                title="Download detailed student submissions with raw marks and proctoring metrics"
              >
                <FileSpreadsheet size={14} className="mr-1.5" />
                Detailed CSV
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => handleExportSelectedQuizDetailed('json')}
                disabled={filteredAttempts.length === 0}
                title="Download student submissions as JSON"
              >
                <FileJson size={14} className="mr-1.5" />
                JSON
              </Button>
              <div className="w-full sm:w-56 relative">
                <Search size={15} className="absolute left-3 top-3 text-gray-400" />
                <Input
                  value={attemptSearch}
                  onChange={(e) => setAttemptSearch(e.target.value)}
                  placeholder="Filter students..."
                  className="pl-9"
                />
              </div>
            </div>
          </Card>

          {/* Graphical Pass/Fail, Grade Distribution & Score Histogram */}
          {!attemptsLoading && attempts.length > 0 && (
            <QuizPerformanceCharts
              attempts={attempts}
              standingFilter={attemptStandingFilter}
              onStandingFilterChange={setAttemptStandingFilter}
            />
          )}

          <Card className="overflow-hidden">
            {attemptsLoading ? (
              <div className="py-12 text-center text-sm text-gray-500">Loading submissions...</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-gray-50 border-b border-gray-200 text-xs font-semibold text-gray-600 uppercase tracking-wider">
                      <th className="py-3 px-4">Student</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4">Questions</th>
                      <th className="py-3 px-4">Raw Marks</th>
                      <th className="py-3 px-4">Percentage</th>
                      <th className="py-3 px-4">Integrity</th>
                      <th className="py-3 px-4 text-right">Inspect</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 text-sm">
                    {paginatedAttempts.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-12 text-center text-gray-500">
                          No submissions found for this quiz.
                        </td>
                      </tr>
                    ) : (
                      paginatedAttempts.map((attempt) => {
                        const requiredQuestions =
                          Number(attempt.drawn_question_count) > 0
                            ? Number(attempt.drawn_question_count)
                            : selectedQuiz.is_dynamic_draw && Number(selectedQuiz.draw_question_count) > 0
                              ? Number(selectedQuiz.draw_question_count)
                              : selectedQuiz.fixed_question_count ?? '-';
                        const isCompleted =
                          attempt.status === 'submitted' ||
                          attempt.status === 'graded' ||
                          (attempt.score !== null && attempt.score !== undefined);
                        const totalMarks =
                          attempt.total_possible_marks ??
                          (Number(attempt.computed_total_marks) > 0
                            ? Number(attempt.computed_total_marks)
                            : null) ??
                          (!selectedQuiz.is_dynamic_draw ? selectedQuiz.total_marks : null);
                        const rawMarks =
                          attempt.raw_score !== null && attempt.raw_score !== undefined
                            ? attempt.raw_score
                            : isCompleted &&
                                attempt.computed_raw_score !== null &&
                                attempt.computed_raw_score !== undefined
                              ? Number(attempt.computed_raw_score)
                              : isCompleted &&
                                  attempt.score !== null &&
                                  attempt.score !== undefined &&
                                  totalMarks
                                ? Math.round((Number(attempt.score) / 100) * Number(totalMarks) * 100) / 100
                                : null;

                        return (
                        <tr key={attempt.id} className="hover:bg-gray-50/70">
                          <td className="py-3 px-4">
                            <p className="font-medium text-gray-900">{attempt.student_name}</p>
                            <p className="text-xs text-gray-500">
                              {attempt.student_index ? `${attempt.student_index} • ` : ''}
                              {attempt.student_email}
                            </p>
                          </td>
                          <td className="py-3 px-4">
                            <Badge
                              variant={
                                attempt.status === 'submitted' || attempt.status === 'graded'
                                  ? 'success'
                                  : 'warning'
                              }
                            >
                              {attempt.status}
                            </Badge>
                          </td>
                          <td className="py-3 px-4 text-xs text-gray-700 font-medium">
                            {requiredQuestions} Qs
                          </td>
                          <td className="py-3 px-4 text-xs font-semibold text-gray-900">
                            {rawMarks !== null && totalMarks ? (
                              <span>
                                {rawMarks} / {totalMarks}
                              </span>
                            ) : rawMarks !== null ? (
                              <span>{rawMarks}</span>
                            ) : (
                              <span className="text-gray-400">Pending</span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-xs font-semibold text-blue-700">
                            {attempt.score !== null && attempt.score !== undefined ? (
                              <span>{attempt.score}%</span>
                            ) : (
                              <span className="text-gray-400">Pending</span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-xs">
                            {attempt.cheated ? (
                              <span className="inline-flex items-center gap-1 text-red-700 font-medium">
                                <AlertTriangle size={14} /> Flagged
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-green-700">
                                <CheckCircle size={14} /> Clean
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-right">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => openInspector(attempt)}
                            >
                              <Eye size={14} className="mr-1" />
                              Inspect
                            </Button>
                          </td>
                        </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            )}
            {!attemptsLoading && filteredAttempts.length > 0 && (
              <div className="px-4 py-3 border-t border-gray-200">
                <Pagination
                  currentPage={attemptPage}
                  totalPages={attemptTotalPages}
                  onPageChange={setAttemptPage}
                  totalItems={filteredAttempts.length}
                  itemsPerPage={attemptPageSize}
                  onItemsPerPageChange={(size) => {
                    setAttemptPageSize(size);
                    setAttemptPage(1);
                  }}
                />
              </div>
            )}
          </Card>
        </>
      )}

      {/* Read-Only Submission Inspector Modal */}
      <Modal
        isOpen={Boolean(inspectedAttempt)}
        onClose={() => setInspectedAttempt(null)}
        title={`Submission Inspector — ${inspectedAttempt?.student_name || ''}`}
        size="lg"
      >
        <div className="space-y-4">
          <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg text-xs text-blue-900 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Shield size={15} className="text-blue-600 flex-shrink-0" />
              <span>
                Read-only audit view. Answer editing and grade overrides are restricted to Lecturers and Academic Officers.
              </span>
            </div>
            {!inspectorLoading && inspectedAttempt && attemptQuestions.length > 0 && (
              <Button
                size="sm"
                onClick={handleExportInspectedStudentPDF}
                className="bg-blue-600 hover:bg-blue-700 text-white flex-shrink-0"
              >
                <Download size={13} className="mr-1.5" />
                Download Script (PDF)
              </Button>
            )}
          </div>

          {!inspectorLoading && inspectedAttempt && (
            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="p-2.5 bg-gray-50 border border-gray-200 rounded-lg">
                <p className="text-[11px] uppercase font-semibold text-gray-500">Questions</p>
                <p className="text-sm font-bold text-gray-900 mt-0.5">
                  {studentAnswers.length} / {attemptQuestions.length || (selectedQuiz?.is_dynamic_draw ? selectedQuiz.draw_question_count : selectedQuiz?.fixed_question_count ?? '-')}
                </p>
              </div>
              <div className="p-2.5 bg-gray-50 border border-gray-200 rounded-lg">
                <p className="text-[11px] uppercase font-semibold text-gray-500">Marks Obtained</p>
                <p className="text-sm font-bold text-gray-900 mt-0.5">
                  {inspectedAttempt.raw_score ?? studentAnswers.reduce((s, a) => s + Number(a.marks_obtained || 0), 0)}{' '}
                  / {inspectedAttempt.total_possible_marks || attemptQuestions.reduce((s, q) => s + Number(q.marks || 1), 0) || (!selectedQuiz?.is_dynamic_draw ? selectedQuiz?.total_marks : undefined) || '-'}
                </p>
              </div>
              <div className="p-2.5 bg-gray-50 border border-gray-200 rounded-lg">
                <p className="text-[11px] uppercase font-semibold text-gray-500">Percentage</p>
                <p className="text-sm font-bold text-blue-700 mt-0.5">
                  {inspectedAttempt.score !== null && inspectedAttempt.score !== undefined ? `${inspectedAttempt.score}%` : 'Pending'}
                </p>
              </div>
            </div>
          )}

          {inspectorLoading ? (
            <div className="py-8 text-center text-sm text-gray-500">Loading attempt details...</div>
          ) : attemptQuestions.length === 0 ? (
            <div className="py-8 text-center text-sm text-gray-500">
              No recorded questions found for this attempt.
            </div>
          ) : (
            <div className="space-y-3 max-h-[60vh] overflow-y-auto pr-1">
              {attemptQuestions.map((q, idx) => {
                const key = q.question_bank_id || q.question_id || q.id;
                const ans = answerMap.get(key) || answerMap.get(q.question_id) || answerMap.get(q.question_bank_id);
                return (
                  <div key={key || idx} className="p-3.5 border border-gray-200 rounded-lg bg-gray-50/50 space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-medium text-gray-900">
                        {idx + 1}. {sanitizeQuestionText(q.question_text)}
                      </p>
                      <Badge variant={ans?.is_correct ? 'success' : 'secondary'}>
                        {ans?.marks_obtained ?? 0} / {q.marks ?? 1}
                      </Badge>
                    </div>
                    <p className="text-xs text-gray-600">
                      <span className="font-semibold">Student Answer:</span>{' '}
                      {ans?.answer_text ? sanitizeQuestionText(ans.answer_text) : <span className="italic text-gray-400">No answer recorded</span>}
                    </p>
                    {q.correct_answer && (
                      <p className="text-xs text-green-700">
                        <span className="font-semibold">Correct Answer:</span> {q.correct_answer}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
}

