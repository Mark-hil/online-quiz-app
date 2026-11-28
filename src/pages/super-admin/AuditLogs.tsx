import { useEffect, useState, useCallback } from 'react';
import {
  Shield,
  AlertTriangle,
  Activity,
  Clock,
  Search,
  RefreshCw,
  Download,
  FileJson,
  Eye,
  Globe,
  Monitor,
  UserCheck,
  Filter,
  Copy,
  CheckCircle2,
  X,
  Lock,
} from 'lucide-react';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import Badge from '../../components/ui/Badge';
import Modal from '../../components/ui/Modal';
import Pagination from '../../components/ui/Pagination';
import { db } from '../../lib/database';

export type AuditDomainCategory =
  | 'all'
  | 'auth'
  | 'users'
  | 'courses_bank'
  | 'quizzes_moderation'
  | 'exams_proctoring'
  | 'system';

export type AuditSeverity = 'all' | 'critical' | 'warning' | 'info';

export interface AuditLog {
  id: string;
  user_id: string | null;
  action: string;
  entity_type: string;
  entity_id: string;
  details: any;
  ip_address: string | null;
  user_agent: string | null;
  created_at: string;
  name?: string;
  email?: string;
  role?: string;
  computed_category?: string;
  computed_severity?: string;
}

export interface LoginAttempt {
  id: string;
  email: string;
  success: boolean;
  ip_address: string | null;
  user_agent: string | null;
  error_message: string | null;
  created_at: string;
}

export interface AuditSummaryStats {
  totalEvents: number;
  events24h: number;
  activeActors24h: number;
  uniqueIps24h: number;
  criticalEventsTotal: number;
  criticalEvents24h: number;
  totalLogins: number;
  successfulLogins: number;
  failedLogins: number;
  failedLogins24h: number;
  failedIps24h: number;
}

const ACTION_LABELS: Record<string, string> = {
  LOGIN: 'User Login',
  USER_LOGOUT: 'User Logout',
  SIGNUP: 'Account Signup',
  PASSWORD_RESET_REQUESTED: 'Password Reset Requested',
  PASSWORD_RESET_COMPLETED: 'Password Reset Completed',
  USER_CREATED_BY_ADMIN: 'User Account Created',
  USER_ROLE_CHANGED: 'User Role Modified',
  USER_DELETED: 'User Account Deleted',
  USER_PASSWORD_RESET_BY_ADMIN: 'Admin Password Reset',
  COURSE_CREATED: 'Course Created',
  COURSE_UPDATED: 'Course Updated',
  COURSE_DELETED: 'Course Deleted',
  COURSE_LECTURER_ASSIGNED: 'Course Lecturer Assigned',
  COURSES_BULK_IMPORTED: 'Courses Bulk Imported',
  BANK_QUESTION_CREATED: 'Bank Question Created',
  BANK_QUESTION_UPDATED: 'Bank Question Updated',
  BANK_QUESTION_DELETED: 'Bank Question Deleted',
  BANK_QUESTIONS_BULK_IMPORTED: 'Bank Questions Imported',
  BANK_QUESTIONS_RETIRED: 'Term Questions Retired',
  BANK_CATEGORY_BULK_UPDATED: 'Bank Category Assigned',
  BANK_ACCESS_REQUESTED: 'Bank Access Requested',
  BANK_ACCESS_REVIEWED: 'Bank Access Reviewed',
  BANK_ACCESS_GRANTED: 'Bank Access Delegated',
  BANK_ACCESS_REVOKED: 'Bank Access Revoked',
  BANK_ACCESS_EXTENDED: 'Bank Access Extended',
  CATEGORY_CREATED: 'Assessment Category Created',
  CATEGORY_UPDATED: 'Assessment Category Updated',
  CATEGORY_DELETED: 'Assessment Category Deleted',
  QUIZ_CREATED: 'Exam / Quiz Created',
  QUIZ_UPDATED: 'Exam / Quiz Updated',
  QUIZ_DELETED: 'Exam / Quiz Deleted',
  QUIZ_SUBMITTED_FOR_MODERATION: 'Submitted for Moderation',
  QUIZ_MODERATED: 'Exam Moderated',
  QUIZ_PUBLISHED: 'Exam Published',
  QUIZ_UNPUBLISHED: 'Exam Unpublished',
  QUIZZES_ARCHIVED: 'Exams Archived',
  ACADEMIC_SEMESTER_ARCHIVED: 'Academic Semester Archived',
  COHORT_SESSION_CREATED: 'Cohort Session Created',
  COHORT_SESSION_UPDATED: 'Cohort Session Updated',
  COHORT_SESSION_DELETED: 'Cohort Session Deleted',
  COHORT_STUDENTS_ASSIGNED: 'Cohort Students Assigned',
  COHORT_STUDENT_REMOVED: 'Cohort Student Removed',
  EXAM_STARTED: 'Candidate Started Exam',
  QUIZ_SUBMITTED: 'Candidate Submitted Exam',
  EXAM_TERMINATED_FOR_VIOLATION: 'Exam Terminated (Violation)',
  EXAM_SESSION_PIN_FAILED: 'Invalid Session PIN Entered',
  ATTEMPT_GRADE_UPDATED: 'Attempt Grade / Status Updated',
  STUDENT_ANSWER_GRADED: 'Student Answer Graded',
  QUIZ_TIME_EXTENDED: 'Exam Time Extended',
  TIME_EXTENSION_REQUESTED: 'Time Extension Requested',
  TIME_EXTENSION_PROCESSED: 'Time Extension Processed',
  EXAM_RESULTS_TRANSMITTED: 'Results Transmitted to Registry',
  EXAM_RESULTS_VERIFIED: 'Official Results Verified',
  EXAM_RESULTS_REVISION_REQUESTED: 'Result Revision Requested',
  EXAM_RESULTS_REVIEWED: 'Official Results Reviewed',
  EXAM_TRANSMISSION_REVIEWED: 'Result Transmission Updated',
  MASTER_RESULTS_EXPORTED: 'Master Student Results Exported',
  SYSTEM_SETTING_UPDATED: 'System Configuration Updated',
  PRE_LAUNCH_TEST_DATA_PURGE: 'Pre-Launch Test Data Purged',
  UNAUTHORIZED_RPC_ATTEMPT: 'Unauthorized Action Blocked',
};

export function formatActionLabel(action: string): string {
  const upper = (action || '').toUpperCase().trim();
  if (ACTION_LABELS[upper]) return ACTION_LABELS[upper];
  return upper
    .split('_')
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(' ');
}

export function getEventSeverity(log: Pick<AuditLog, 'action' | 'computed_severity'>): 'critical' | 'warning' | 'info' {
  if (log.computed_severity === 'critical' || log.computed_severity === 'warning' || log.computed_severity === 'info') {
    return log.computed_severity;
  }
  const act = (log.action || '').toUpperCase();
  if (
    act.includes('DELETE') ||
    act.includes('PURGE') ||
    act.includes('TERMINATE') ||
    act.includes('VIOLATION') ||
    act.includes('UNAUTHORIZED') ||
    act.includes('FAILED') ||
    act.includes('REVOKE') ||
    act.includes('ROLE_CHANGED') ||
    act.includes('PASSWORD_RESET') ||
    act.includes('REJECT') ||
    act.includes('UNPUBLISH')
  ) {
    return 'critical';
  }
  if (
    act.includes('UPDATE') ||
    act.includes('EDIT') ||
    act.includes('EXTEND') ||
    act.includes('ARCHIVE') ||
    act.includes('RETIRE') ||
    act.includes('ASSIGN') ||
    act.includes('MODERATE') ||
    act.includes('PUBLISH') ||
    act.includes('SETTING') ||
    act.includes('EXPORT')
  ) {
    return 'warning';
  }
  return 'info';
}

export function parseDetailsObject(details: any): Record<string, any> {
  if (!details) return {};
  if (typeof details === 'object') return details;
  if (typeof details === 'string') {
    try {
      const parsed = JSON.parse(details);
      return typeof parsed === 'object' && parsed !== null ? parsed : { note: details };
    } catch {
      return { note: details };
    }
  }
  return {};
}

export function summarizeAuditDetails(action: string, detailsRaw: any): string {
  const d = parseDetailsObject(detailsRaw);
  const act = (action || '').toUpperCase();

  if (act === 'USER_ROLE_CHANGED' && d.targetUserEmail) {
    return `${d.targetUserName || d.targetUserEmail}: ${d.previousRole} → ${d.newRole}`;
  }
  if (act === 'USER_CREATED_BY_ADMIN') {
    return `Created ${d.createdUserName || ''} (${d.createdUserEmail || ''}) as ${d.createdUserRole || 'user'}`;
  }
  if (act === 'USER_DELETED') {
    return `Deleted ${d.deletedUserName || ''} (${d.deletedUserEmail || ''}) [${d.deletedUserRole || ''}]`;
  }
  if (act === 'USER_PASSWORD_RESET_BY_ADMIN') {
    return `Reset password for ${d.targetUserName || d.targetUserEmail || 'user'}${d.targetUserIndexNumber ? ` (${d.targetUserIndexNumber})` : ''}`;
  }
  if (act === 'QUIZ_SUBMITTED') {
    return `${d.quiz_title ? `${d.quiz_title} • ` : ''}Score: ${d.score ?? 0}% (${d.total_marks ?? 0}/${d.possible_marks ?? 0} marks)`;
  }
  if (act === 'EXAM_STARTED') {
    return `Started "${d.quiz_title || 'Exam'}" (${d.session_name || 'Main Cohort'})`;
  }
  if (act === 'EXAM_TERMINATED_FOR_VIOLATION') {
    return `Reason: ${d.reason || 'Academic integrity violation'}${d.score !== undefined ? ` • Score: ${d.score}%` : ''}`;
  }
  if (act === 'EXAM_SESSION_PIN_FAILED') {
    return `Invalid PIN on "${d.quiz_title || 'Exam'}" (${d.session_name || 'Session'})`;
  }
  if (act === 'QUIZ_CREATED' || act === 'QUIZ_UPDATED' || act === 'QUIZ_PUBLISHED') {
    return `${d.title || 'Assessment'}${d.status ? ` [${d.status}]` : ''}`;
  }
  if (act === 'QUIZ_MODERATED') {
    return `Decision: ${String(d.decision || '').toUpperCase()}${d.notes ? ` — "${d.notes}"` : ''}`;
  }
  if (act === 'COURSE_CREATED' || act === 'COURSE_UPDATED') {
    return `${d.code ? `[${d.code}] ` : ''}${d.title || ''}`.trim() || 'Course modified';
  }
  if (act === 'BANK_QUESTIONS_BULK_IMPORTED' || act === 'COURSES_BULK_IMPORTED') {
    return `Imported ${d.importedCount ?? 0} item(s)`;
  }
  if (act === 'SYSTEM_SETTING_UPDATED') {
    return `Key: ${d.settingKey} → ${typeof d.newValue === 'object' ? JSON.stringify(d.newValue) : String(d.newValue ?? '')}`;
  }
  if (act === 'QUIZ_TIME_EXTENDED') {
    return `Extended attempt by +${d.addedMinutes || d.minutes || 0} mins`;
  }
  if (act === 'EXAM_RESULTS_TRANSMITTED') {
    return `${d.academicYear || ''} ${d.semester || ''} • ${d.totalCandidates ?? 0} candidates (Avg: ${d.averageScore ?? 0}%)`;
  }
  if (act === 'EXAM_RESULTS_VERIFIED' || act === 'EXAM_RESULTS_REVISION_REQUESTED' || act === 'EXAM_TRANSMISSION_REVIEWED') {
    return `${d.quiz_title ? `${d.quiz_title} • ` : ''}Status: ${d.status || ''}${d.review_notes || d.reviewNotes ? ` ("${d.review_notes || d.reviewNotes}")` : ''}`;
  }
  if (act === 'PRE_LAUNCH_TEST_DATA_PURGE') {
    return `Purged ${d.attemptsDeleted ?? 0} attempts, ${d.transmissionsDeleted ?? 0} transmissions`;
  }
  if (act === 'UNAUTHORIZED_RPC_ATTEMPT') {
    return `Blocked role '${d.actorRole}' from calling '${d.attemptedMethod}'`;
  }

  const keys = Object.keys(d);
  if (keys.length === 0) return 'Standard system telemetry recorded';
  return keys
    .slice(0, 3)
    .map((k) => {
      const v = d[k];
      const str = typeof v === 'object' ? JSON.stringify(v) : String(v ?? '');
      return `${k}: ${str.length > 35 ? str.slice(0, 35) + '…' : str}`;
    })
    .join(' • ');
}

export function parseUserAgentSummary(ua?: string | null): string {
  if (!ua) return 'System / Direct API';
  let browser = 'Browser';
  if (ua.includes('SEB') || ua.includes('SafeExamBrowser')) browser = 'Safe Exam Browser';
  else if (ua.includes('Edg/')) browser = 'Edge';
  else if (ua.includes('Chrome/')) browser = 'Chrome';
  else if (ua.includes('Firefox/')) browser = 'Firefox';
  else if (ua.includes('Safari/') && !ua.includes('Chrome')) browser = 'Safari';

  let os = '';
  if (ua.includes('Windows')) os = 'Windows';
  else if (ua.includes('Mac OS X') || ua.includes('Macintosh')) os = 'macOS';
  else if (ua.includes('Android')) os = 'Android';
  else if (ua.includes('iPhone') || ua.includes('iPad')) os = 'iOS';
  else if (ua.includes('Linux')) os = 'Linux';

  return os ? `${browser} (${os})` : browser;
}

export default function AuditLogs() {
  const [activeTab, setActiveTab] = useState<'activity' | 'login' | 'failed'>('activity');
  const [summaryStats, setSummaryStats] = useState<AuditSummaryStats>({
    totalEvents: 0,
    events24h: 0,
    activeActors24h: 0,
    uniqueIps24h: 0,
    criticalEventsTotal: 0,
    criticalEvents24h: 0,
    totalLogins: 0,
    successfulLogins: 0,
    failedLogins: 0,
    failedLogins24h: 0,
    failedIps24h: 0,
  });

  // Paginated rows
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [loginAttempts, setLoginAttempts] = useState<LoginAttempt[]>([]);
  const [totalItems, setTotalItems] = useState(0);
  const [loading, setLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<AuditDomainCategory>('all');
  const [roleFilter, setRoleFilter] = useState('all');
  const [severityFilter, setSeverityFilter] = useState<AuditSeverity>('all');
  const [timePreset, setTimePreset] = useState<'all' | '24h' | '7d' | '30d'>('all');

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);

  // Forensic Inspector Modal
  const [inspectedLog, setInspectedLog] = useState<AuditLog | null>(null);
  const [copiedJson, setCopiedJson] = useState(false);
  const [isExporting, setIsExporting] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchTerm);
      setCurrentPage(1);
    }, 250);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  const computeDateFrom = useCallback((): string | undefined => {
    if (timePreset === 'all') return undefined;
    const now = Date.now();
    if (timePreset === '24h') return new Date(now - 24 * 3600 * 1000).toISOString();
    if (timePreset === '7d') return new Date(now - 7 * 24 * 3600 * 1000).toISOString();
    if (timePreset === '30d') return new Date(now - 30 * 24 * 3600 * 1000).toISOString();
    return undefined;
  }, [timePreset]);

  const loadData = useCallback(async () => {
    setIsRefreshing(true);
    try {
      const dateFrom = computeDateFrom();
      const statsPromise = db.getAuditSummaryStats().catch(() => null);

      if (activeTab === 'activity') {
        const [pageData, statsData] = await Promise.all([
          db.getAuditLogsPaginated({
            page: currentPage,
            pageSize,
            search: debouncedSearch,
            category: categoryFilter,
            role: roleFilter,
            severity: severityFilter,
            dateFrom,
          }),
          statsPromise,
        ]);
        setAuditLogs((pageData?.logs as AuditLog[]) || []);
        setTotalItems(Number(pageData?.total || 0));
        if (statsData) setSummaryStats(statsData as AuditSummaryStats);
      } else {
        const status = activeTab === 'failed' ? 'failed' : 'all';
        const [pageData, statsData] = await Promise.all([
          db.getLoginAttemptsPaginated({
            page: currentPage,
            pageSize,
            search: debouncedSearch,
            status,
            dateFrom,
          }),
          statsPromise,
        ]);
        setLoginAttempts((pageData?.attempts as LoginAttempt[]) || []);
        setTotalItems(Number(pageData?.total || 0));
        if (statsData) setSummaryStats(statsData as AuditSummaryStats);
      }
    } catch (error) {
      console.error('Error loading audit logs:', error);
    } finally {
      setLoading(false);
      setIsRefreshing(false);
    }
  }, [
    activeTab,
    currentPage,
    pageSize,
    debouncedSearch,
    categoryFilter,
    roleFilter,
    severityFilter,
    computeDateFrom,
  ]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleResetFilters = () => {
    setSearchTerm('');
    setDebouncedSearch('');
    setCategoryFilter('all');
    setRoleFilter('all');
    setSeverityFilter('all');
    setTimePreset('all');
    setCurrentPage(1);
  };

  const hasActiveFilters =
    Boolean(searchTerm.trim()) ||
    categoryFilter !== 'all' ||
    roleFilter !== 'all' ||
    severityFilter !== 'all' ||
    timePreset !== 'all';

  const handleExportCompliance = async (format: 'csv' | 'json') => {
    setIsExporting(true);
    try {
      const dateFrom = computeDateFrom();
      const timestamp = new Date().toISOString().slice(0, 10);

      if (activeTab === 'activity') {
        const res = await db.getAuditLogsPaginated({
          page: 1,
          pageSize: 500,
          search: debouncedSearch,
          category: categoryFilter,
          role: roleFilter,
          severity: severityFilter,
          dateFrom,
        });
        const rowsData: AuditLog[] = (res?.logs as AuditLog[]) || auditLogs;
        if (rowsData.length === 0) {
          alert('No audit log records match the current filters to export.');
          return;
        }

        const formatted = rowsData.map((log) => ({
          'Event ID': log.id,
          'Timestamp (ISO)': log.created_at,
          'Timestamp (Local)': new Date(log.created_at).toLocaleString(),
          'Actor Name': log.name || 'System',
          'Actor Email': log.email || 'N/A',
          'Actor Role': (log.role || 'system').toUpperCase(),
          'Action Code': log.action,
          'Action Label': formatActionLabel(log.action),
          'Severity': getEventSeverity(log).toUpperCase(),
          'Domain Category': log.computed_category || 'system',
          'Entity Type': log.entity_type || 'N/A',
          'Entity ID': log.entity_id || 'N/A',
          'Summary': summarizeAuditDetails(log.action, log.details),
          'Client IP': log.ip_address || 'N/A',
          'Device / Browser': parseUserAgentSummary(log.user_agent),
          'User Agent': log.user_agent || 'N/A',
          'Details JSON': JSON.stringify(parseDetailsObject(log.details)),
        }));

        if (format === 'json') {
          const blob = new Blob([JSON.stringify(formatted, null, 2)], { type: 'application/json' });
          const url = URL.createObjectURL(blob);
          const link = document.createElement('a');
          link.href = url;
          link.download = `Compliance_Audit_Trail_${timestamp}.json`;
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
          URL.revokeObjectURL(url);
          return;
        }

        const headers = Object.keys(formatted[0]);
        const csvContent =
          '\uFEFF' +
          [
            headers.join(','),
            ...formatted.map((r) =>
              headers
                .map((h) => `"${String(r[h as keyof typeof r] ?? '').replace(/"/g, '""')}"`)
                .join(',')
            ),
          ].join('\n');

        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `Compliance_Audit_Trail_${timestamp}.csv`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
      } else {
        const status = activeTab === 'failed' ? 'failed' : 'all';
        const res = await db.getLoginAttemptsPaginated({
          page: 1,
          pageSize: 500,
          search: debouncedSearch,
          status,
          dateFrom,
        });
        const rowsData: LoginAttempt[] = (res?.attempts as LoginAttempt[]) || loginAttempts;
        if (rowsData.length === 0) {
          alert('No login attempt records match the current filters to export.');
          return;
        }

        const formatted = rowsData.map((a) => ({
          'Attempt ID': a.id,
          'Timestamp': new Date(a.created_at).toLocaleString(),
          'Identifier / Email': a.email,
          'Outcome': a.success ? 'SUCCESS' : 'FAILED',
          'Failure Reason': a.error_message || 'None',
          'Client IP': a.ip_address || 'N/A',
          'Device / Browser': parseUserAgentSummary(a.user_agent),
          'Raw User Agent': a.user_agent || 'N/A',
        }));

        if (format === 'json') {
          const blob = new Blob([JSON.stringify(formatted, null, 2)], { type: 'application/json' });
          const url = URL.createObjectURL(blob);
          const link = document.createElement('a');
          link.href = url;
          link.download = `Security_Login_Audit_${status}_${timestamp}.json`;
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
          URL.revokeObjectURL(url);
          return;
        }

        const headers = Object.keys(formatted[0]);
        const csvContent =
          '\uFEFF' +
          [
            headers.join(','),
            ...formatted.map((r) =>
              headers
                .map((h) => `"${String(r[h as keyof typeof r] ?? '').replace(/"/g, '""')}"`)
                .join(',')
            ),
          ].join('\n');

        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `Security_Login_Audit_${status}_${timestamp}.csv`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
      }
    } catch (err) {
      console.error('Error exporting audit logs:', err);
      alert('Failed to export audit report.');
    } finally {
      setIsExporting(false);
    }
  };

  const getSeverityBadge = (log: AuditLog) => {
    const sev = getEventSeverity(log);
    if (sev === 'critical') {
      return <Badge variant="danger">Critical</Badge>;
    }
    if (sev === 'warning') {
      return <Badge variant="warning">Modify</Badge>;
    }
    return <Badge variant="success">Standard</Badge>;
  };

  const getRoleBadgeClass = (role?: string) => {
    switch (role) {
      case 'super_admin':
        return 'bg-purple-100 text-purple-800 border-purple-200';
      case 'admin':
        return 'bg-indigo-100 text-indigo-800 border-indigo-200';
      case 'moderator':
        return 'bg-amber-100 text-amber-800 border-amber-200';
      case 'lecturer':
        return 'bg-blue-100 text-blue-800 border-blue-200';
      case 'student':
        return 'bg-emerald-100 text-emerald-800 border-emerald-200';
      default:
        return 'bg-gray-100 text-gray-700 border-gray-200';
    }
  };

  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const loginSuccessRate =
    summaryStats.totalLogins > 0
      ? Math.round((summaryStats.successfulLogins / summaryStats.totalLogins) * 100)
      : 100;

  return (
    <div className="space-y-6 pb-12">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-blue-950 rounded-2xl p-6 text-white shadow-lg border border-slate-800">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="p-1.5 rounded-lg bg-blue-500/20 text-blue-300 border border-blue-400/30">
                <Shield size={16} />
              </span>
              <span className="text-xs font-bold uppercase tracking-widest text-blue-300">
                Institutional Governance & Security Forensics
              </span>
              <Badge variant="primary" className="bg-emerald-500/20 text-emerald-200 border-emerald-400/30 text-[10px]">
                Tamper-Evident Ledger
              </Badge>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
              Audit & Security Forensics Console
            </h1>
            <p className="text-xs sm:text-sm text-blue-200/80 max-w-2xl">
              Complete real-time telemetry across authentication, user role governance, question bank delegations, exam moderation, CBT proctoring, and system configuration changes.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto">
            <Button
              size="sm"
              variant="secondary"
              onClick={loadData}
              disabled={isRefreshing}
              className="bg-white/10 text-white hover:bg-white/20 border-white/20"
            >
              <RefreshCw size={14} className={`mr-1.5 ${isRefreshing ? 'animate-spin' : ''}`} />
              Sync Ledger
            </Button>
            <Button
              size="sm"
              onClick={() => handleExportCompliance('csv')}
              disabled={isExporting || totalItems === 0}
              className="bg-emerald-600 hover:bg-emerald-500 text-white"
            >
              <Download size={14} className="mr-1.5" />
              {isExporting ? 'Exporting...' : 'Export CSV'}
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => handleExportCompliance('json')}
              disabled={isExporting || totalItems === 0}
              className="bg-white/10 text-white hover:bg-white/20 border-white/20"
            >
              <FileJson size={14} className="mr-1.5" />
              Export JSON
            </Button>
          </div>
        </div>
      </div>

      {/* Executive KPI Ribbon */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-4 border border-slate-200 shadow-xs">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-gray-500">
                Total Audit Events
              </p>
              <p className="text-2xl font-extrabold text-gray-900 mt-1">
                {summaryStats.totalEvents.toLocaleString()}
              </p>
              <p className="text-xs text-blue-600 font-semibold mt-0.5">
                +{summaryStats.events24h.toLocaleString()} in last 24h • {summaryStats.activeActors24h} active users
              </p>
            </div>
            <div className="p-2.5 bg-blue-50 text-blue-600 rounded-xl">
              <Activity size={20} />
            </div>
          </div>
        </Card>

        <Card className="p-4 border border-slate-200 shadow-xs">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-gray-500">
                Critical & Governance Events
              </p>
              <p className="text-2xl font-extrabold text-rose-700 mt-1">
                {summaryStats.criticalEventsTotal.toLocaleString()}
              </p>
              <p className="text-xs text-rose-600 font-semibold mt-0.5">
                {summaryStats.criticalEvents24h} high-severity actions in last 24h
              </p>
            </div>
            <div className="p-2.5 bg-rose-50 text-rose-600 rounded-xl">
              <Lock size={20} />
            </div>
          </div>
        </Card>

        <Card className="p-4 border border-slate-200 shadow-xs">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-gray-500">
                Authentication Health
              </p>
              <p className="text-2xl font-extrabold text-emerald-700 mt-1">
                {loginSuccessRate}%
              </p>
              <p className="text-xs text-emerald-600 font-semibold mt-0.5">
                {summaryStats.successfulLogins.toLocaleString()} successful of {summaryStats.totalLogins.toLocaleString()} logins
              </p>
            </div>
            <div className="p-2.5 bg-emerald-50 text-emerald-600 rounded-xl">
              <UserCheck size={20} />
            </div>
          </div>
        </Card>

        <Card className="p-4 border border-slate-200 shadow-xs">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-gray-500">
                Failed Logins & IP Footprint
              </p>
              <p className="text-2xl font-extrabold text-amber-700 mt-1">
                {summaryStats.failedLogins.toLocaleString()}
              </p>
              <p className="text-xs text-amber-700 font-semibold mt-0.5">
                {summaryStats.failedLogins24h} failed (24h) • {summaryStats.uniqueIps24h} unique IPs active
              </p>
            </div>
            <div className="p-2.5 bg-amber-50 text-amber-600 rounded-xl">
              <AlertTriangle size={20} />
            </div>
          </div>
        </Card>
      </div>

      {/* Navigation Tabs & Time Window Selector */}
      <Card className="p-4 border border-gray-200">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => {
                setActiveTab('activity');
                setCurrentPage(1);
              }}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                activeTab === 'activity'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              <Activity size={16} />
              System & User Activity Ledger
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] ${
                  activeTab === 'activity' ? 'bg-blue-800 text-white' : 'bg-gray-200 text-gray-700'
                }`}
              >
                {summaryStats.totalEvents}
              </span>
            </button>

            <button
              onClick={() => {
                setActiveTab('login');
                setCurrentPage(1);
              }}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                activeTab === 'login'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              <Shield size={16} />
              All Login Attempts
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] ${
                  activeTab === 'login' ? 'bg-blue-800 text-white' : 'bg-gray-200 text-gray-700'
                }`}
              >
                {summaryStats.totalLogins}
              </span>
            </button>

            <button
              onClick={() => {
                setActiveTab('failed');
                setCurrentPage(1);
              }}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                activeTab === 'failed'
                  ? 'bg-rose-600 text-white shadow-xs'
                  : 'bg-rose-50 text-rose-700 hover:bg-rose-100'
              }`}
            >
              <AlertTriangle size={16} />
              Failed Logins & Security Alerts
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] ${
                  activeTab === 'failed' ? 'bg-rose-800 text-white' : 'bg-rose-200 text-rose-800'
                }`}
              >
                {summaryStats.failedLogins}
              </span>
            </button>
          </div>

          {/* Time Window Presets */}
          <div className="flex items-center gap-1.5 bg-gray-100 p-1 rounded-xl self-start md:self-auto">
            {(
              [
                { id: 'all', label: 'All Time' },
                { id: '24h', label: 'Last 24h' },
                { id: '7d', label: '7 Days' },
                { id: '30d', label: '30 Days' },
              ] as const
            ).map((preset) => (
              <button
                key={preset.id}
                onClick={() => {
                  setTimePreset(preset.id);
                  setCurrentPage(1);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                  timePreset === preset.id
                    ? 'bg-white text-blue-700 shadow-2xs'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        {/* Multi-Dimensional Filter Bar */}
        <div className="mt-4 pt-4 border-t border-gray-100 grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
          <div className={`${activeTab === 'activity' ? 'md:col-span-5' : 'md:col-span-10'} relative`}>
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
            <Input
              placeholder={
                activeTab === 'activity'
                  ? 'Search actor, email, action, entity ID, IP address, or JSON details...'
                  : 'Search by email, IP address, browser, or error message...'
              }
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-9 pr-8 text-xs"
            />
            {searchTerm && (
              <button
                onClick={() => setSearchTerm('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
              >
                <X size={14} />
              </button>
            )}
          </div>

          {activeTab === 'activity' && (
            <>
              <div className="md:col-span-3">
                <select
                  value={categoryFilter}
                  onChange={(e) => {
                    setCategoryFilter(e.target.value as AuditDomainCategory);
                    setCurrentPage(1);
                  }}
                  className="w-full px-3 py-2 text-xs font-medium border border-gray-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="all">All System Domains</option>
                  <option value="auth">🔐 Auth & Sessions</option>
                  <option value="users">👥 User & Role Governance</option>
                  <option value="courses_bank">📚 Courses & Question Bank</option>
                  <option value="quizzes_moderation">📝 Quizzes, Cohorts & Results</option>
                  <option value="exams_proctoring">🛡️ CBT Delivery & Proctoring</option>
                  <option value="system">⚙️ System Config & Exports</option>
                </select>
              </div>

              <div className="md:col-span-2">
                <select
                  value={roleFilter}
                  onChange={(e) => {
                    setRoleFilter(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="w-full px-3 py-2 text-xs font-medium border border-gray-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="all">All Actor Roles</option>
                  <option value="super_admin">Super Admin</option>
                  <option value="admin">Admin / Officer</option>
                  <option value="moderator">Moderator</option>
                  <option value="lecturer">Lecturer</option>
                  <option value="student">Student</option>
                </select>
              </div>

              <div className="md:col-span-2">
                <select
                  value={severityFilter}
                  onChange={(e) => {
                    setSeverityFilter(e.target.value as AuditSeverity);
                    setCurrentPage(1);
                  }}
                  className="w-full px-3 py-2 text-xs font-medium border border-gray-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="all">All Severities</option>
                  <option value="critical">🔴 Critical / Security</option>
                  <option value="warning">🟡 Modification / Config</option>
                  <option value="info">🟢 Standard / Info</option>
                </select>
              </div>
            </>
          )}

          {hasActiveFilters && (
            <div className="md:col-span-12 flex items-center justify-between pt-1 text-xs">
              <span className="text-gray-500 flex items-center gap-1.5">
                <Filter size={13} className="text-blue-600" />
                Showing <b>{totalItems}</b> matching forensic record(s)
              </span>
              <button
                onClick={handleResetFilters}
                className="text-blue-600 hover:text-blue-800 font-bold underline"
              >
                Reset All Filters
              </button>
            </div>
          )}
        </div>
      </Card>

      {/* Main Content Table */}
      {loading ? (
        <Card className="py-20 text-center space-y-3">
          <div className="w-8 h-8 border-3 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-sm font-medium text-gray-500">Loading forensic audit ledger...</p>
        </Card>
      ) : activeTab === 'activity' ? (
        <Card className="p-0 overflow-hidden border border-gray-200">
          <div className="px-4 py-3 bg-gray-50/80 border-b border-gray-200 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-gray-900">
                Forensic Activity Ledger ({totalItems.toLocaleString()} Events)
              </h2>
              <p className="text-xs text-gray-500">
                Click &quot;Inspect&quot; on any event to view the complete JSON payload, entity metadata, and network signature.
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-200 text-[11px] font-bold text-gray-600 uppercase tracking-wider">
                  <th className="py-3 px-4">Timestamp</th>
                  <th className="py-3 px-4">Actor & Role</th>
                  <th className="py-3 px-4">Event & Severity</th>
                  <th className="py-3 px-4">Target Entity & Forensic Summary</th>
                  <th className="py-3 px-4">Network & Device</th>
                  <th className="py-3 px-4 text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 text-xs">
                {auditLogs.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="text-center py-12 text-gray-500">
                      <Shield size={32} className="mx-auto mb-2 text-gray-300" />
                      No audit activity logs match your current filters.
                    </td>
                  </tr>
                ) : (
                  auditLogs.map((log) => {
                    const summary = summarizeAuditDetails(log.action, log.details);
                    const uaSummary = parseUserAgentSummary(log.user_agent);

                    return (
                      <tr key={log.id} className="hover:bg-blue-50/30 transition-colors">
                        <td className="py-3.5 px-4 whitespace-nowrap text-gray-600">
                          <div className="font-semibold text-gray-900 flex items-center gap-1">
                            <Clock size={12} className="text-gray-400" />
                            {new Date(log.created_at).toLocaleDateString()}
                          </div>
                          <div className="text-[11px] text-gray-500 font-mono">
                            {new Date(log.created_at).toLocaleTimeString()}
                          </div>
                        </td>

                        <td className="py-3.5 px-4">
                          <div className="font-bold text-gray-900">{log.name || 'System Engine'}</div>
                          <div className="text-[11px] text-gray-500 truncate max-w-[180px]">
                            {log.email || 'Automated Process'}
                          </div>
                          {log.role && (
                            <span
                              className={`inline-block mt-1 px-2 py-0.5 rounded text-[10px] font-bold uppercase border ${getRoleBadgeClass(
                                log.role
                              )}`}
                            >
                              {log.role.replace('_', ' ')}
                            </span>
                          )}
                        </td>

                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            {getSeverityBadge(log)}
                            <span className="font-bold text-gray-900">
                              {formatActionLabel(log.action)}
                            </span>
                          </div>
                          <div className="text-[10px] font-mono text-gray-400 mt-0.5">
                            {log.action}
                          </div>
                        </td>

                        <td className="py-3.5 px-4 max-w-md">
                          <div className="flex items-center gap-1.5 mb-0.5">
                            {log.entity_type && (
                              <span className="px-1.5 py-0.5 bg-slate-100 text-slate-700 border border-slate-200 rounded font-mono text-[10px] font-semibold">
                                {log.entity_type}
                              </span>
                            )}
                            {log.entity_id && (
                              <span className="text-[10px] font-mono text-gray-400 truncate max-w-[140px]" title={log.entity_id}>
                                #{log.entity_id.slice(0, 12)}
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-gray-700 font-medium line-clamp-2">
                            {summary}
                          </p>
                        </td>

                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <div className="flex items-center gap-1 text-gray-800 font-mono text-[11px] font-semibold">
                            <Globe size={12} className="text-blue-500" />
                            {log.ip_address || 'Internal'}
                          </div>
                          <div
                            className="flex items-center gap-1 text-[11px] text-gray-500 mt-0.5"
                            title={log.user_agent || ''}
                          >
                            <Monitor size={11} className="text-gray-400" />
                            {uaSummary}
                          </div>
                        </td>

                        <td className="py-3.5 px-4 text-right">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setInspectedLog(log);
                              setCopiedJson(false);
                            }}
                          >
                            <Eye size={13} className="mr-1" />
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

          {totalItems > 0 && (
            <div className="px-4 py-3 border-t border-gray-200">
              <Pagination
                currentPage={currentPage}
                totalPages={totalPages}
                onPageChange={setCurrentPage}
                totalItems={totalItems}
                itemsPerPage={pageSize}
                onItemsPerPageChange={(size) => {
                  setPageSize(size);
                  setCurrentPage(1);
                }}
              />
            </div>
          )}
        </Card>
      ) : (
        /* Login & Failed Login Attempts Table */
        <Card className="p-0 overflow-hidden border border-gray-200">
          <div className="px-4 py-3 bg-gray-50/80 border-b border-gray-200 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-gray-900">
                {activeTab === 'failed'
                  ? `Failed Login Attempts & Brute-Force Telemetry (${totalItems.toLocaleString()})`
                  : `Authentication Access Log (${totalItems.toLocaleString()})`}
              </h2>
              <p className="text-xs text-gray-500">
                Tracks every credential verification attempt, client IP address, and browser user-agent signature.
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-200 text-[11px] font-bold text-gray-600 uppercase tracking-wider">
                  <th className="py-3 px-4">Timestamp</th>
                  <th className="py-3 px-4">Identifier / Email</th>
                  <th className="py-3 px-4">Outcome</th>
                  <th className="py-3 px-4">IP Address</th>
                  <th className="py-3 px-4">Browser & OS</th>
                  <th className="py-3 px-4">Diagnostic / Failure Reason</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 text-xs">
                {loginAttempts.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="text-center py-12 text-gray-500">
                      No login attempts match your current filters.
                    </td>
                  </tr>
                ) : (
                  loginAttempts.map((attempt) => (
                    <tr
                      key={attempt.id}
                      className={`transition-colors ${
                        attempt.success ? 'hover:bg-gray-50' : 'bg-rose-50/20 hover:bg-rose-50/50'
                      }`}
                    >
                      <td className="py-3.5 px-4 whitespace-nowrap text-gray-600">
                        <div className="font-semibold text-gray-900">
                          {new Date(attempt.created_at).toLocaleDateString()}
                        </div>
                        <div className="text-[11px] text-gray-500 font-mono">
                          {new Date(attempt.created_at).toLocaleTimeString()}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 font-bold text-gray-900">{attempt.email}</td>
                      <td className="py-3.5 px-4">
                        <Badge variant={attempt.success ? 'success' : 'danger'}>
                          {attempt.success ? 'Authenticated' : 'Blocked / Failed'}
                        </Badge>
                      </td>
                      <td className="py-3.5 px-4 font-mono text-gray-800 font-semibold">
                        <span className="inline-flex items-center gap-1">
                          <Globe size={12} className="text-blue-500" />
                          {attempt.ip_address || 'N/A'}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-gray-600" title={attempt.user_agent || ''}>
                        <span className="inline-flex items-center gap-1">
                          <Monitor size={12} className="text-gray-400" />
                          {parseUserAgentSummary(attempt.user_agent)}
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        {attempt.error_message ? (
                          <span className="text-rose-700 font-semibold">{attempt.error_message}</span>
                        ) : (
                          <span className="text-emerald-700 font-medium">Credentials verified</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {totalItems > 0 && (
            <div className="px-4 py-3 border-t border-gray-200">
              <Pagination
                currentPage={currentPage}
                totalPages={totalPages}
                onPageChange={setCurrentPage}
                totalItems={totalItems}
                itemsPerPage={pageSize}
                onItemsPerPageChange={(size) => {
                  setPageSize(size);
                  setCurrentPage(1);
                }}
              />
            </div>
          )}
        </Card>
      )}

      {/* Forensic Event Inspector Modal */}
      <Modal
        isOpen={Boolean(inspectedLog)}
        onClose={() => setInspectedLog(null)}
        title="Forensic Audit Event Inspector"
        size="lg"
      >
        {inspectedLog && (
          <div className="space-y-4 text-xs">
            <div className="p-4 bg-slate-900 text-white rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  {getSeverityBadge(inspectedLog)}
                  <span className="text-base font-bold text-white">
                    {formatActionLabel(inspectedLog.action)}
                  </span>
                </div>
                <p className="text-[11px] font-mono text-slate-300 mt-1">
                  Event ID: {inspectedLog.id} • Code: {inspectedLog.action}
                </p>
              </div>
              <div className="text-left sm:text-right text-[11px] text-slate-300 font-mono">
                <div>{new Date(inspectedLog.created_at).toLocaleString()}</div>
                <div>{new Date(inspectedLog.created_at).toISOString()}</div>
              </div>
            </div>

            {/* Metadata Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="p-3 bg-gray-50 border border-gray-200 rounded-xl space-y-1">
                <span className="text-[10px] font-bold uppercase text-gray-500">Actor Identity</span>
                <p className="text-sm font-bold text-gray-900">{inspectedLog.name || 'System Engine'}</p>
                <p className="text-xs text-gray-600">{inspectedLog.email || 'Automated System Task'}</p>
                <p className="text-[11px] font-mono text-gray-500">
                  Role: {(inspectedLog.role || 'system').toUpperCase()} • User ID: {inspectedLog.user_id || 'N/A'}
                </p>
              </div>

              <div className="p-3 bg-gray-50 border border-gray-200 rounded-xl space-y-1">
                <span className="text-[10px] font-bold uppercase text-gray-500">Target Entity & Network</span>
                <p className="text-sm font-bold text-gray-900">
                  Entity Type: <span className="font-mono">{inspectedLog.entity_type || 'system'}</span>
                </p>
                <p className="text-xs font-mono text-gray-600 break-all">
                  Entity ID: {inspectedLog.entity_id || 'N/A'}
                </p>
                <p className="text-xs font-mono text-blue-700 font-semibold">
                  Client IP: {inspectedLog.ip_address || 'Internal / Not Recorded'}
                </p>
              </div>
            </div>

            {/* User Agent */}
            <div className="p-3 bg-gray-50 border border-gray-200 rounded-xl space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase text-gray-500">
                  Client Device & Browser Signature
                </span>
                <span className="font-bold text-gray-800">
                  {parseUserAgentSummary(inspectedLog.user_agent)}
                </span>
              </div>
              <p className="text-[11px] font-mono text-gray-600 break-all">
                {inspectedLog.user_agent || 'No browser user-agent header attached'}
              </p>
            </div>

            {/* Structured Payload */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase text-gray-700">
                  Event Context & Forensic Payload
                </span>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    navigator.clipboard.writeText(
                      JSON.stringify(
                        {
                          id: inspectedLog.id,
                          action: inspectedLog.action,
                          actor: {
                            id: inspectedLog.user_id,
                            name: inspectedLog.name,
                            email: inspectedLog.email,
                            role: inspectedLog.role,
                          },
                          entity_type: inspectedLog.entity_type,
                          entity_id: inspectedLog.entity_id,
                          ip_address: inspectedLog.ip_address,
                          user_agent: inspectedLog.user_agent,
                          created_at: inspectedLog.created_at,
                          details: parseDetailsObject(inspectedLog.details),
                        },
                        null,
                        2
                      )
                    );
                    setCopiedJson(true);
                    setTimeout(() => setCopiedJson(false), 2500);
                  }}
                >
                  {copiedJson ? (
                    <>
                      <CheckCircle2 size={13} className="mr-1 text-emerald-600" />
                      Copied JSON
                    </>
                  ) : (
                    <>
                      <Copy size={13} className="mr-1" />
                      Copy Event JSON
                    </>
                  )}
                </Button>
              </div>

              <pre className="p-3.5 bg-slate-950 text-emerald-300 rounded-xl overflow-x-auto text-[11px] font-mono max-h-64 leading-relaxed">
                {JSON.stringify(parseDetailsObject(inspectedLog.details), null, 2)}
              </pre>
            </div>

            <div className="flex justify-end pt-2 border-t border-gray-200">
              <Button variant="secondary" size="sm" onClick={() => setInspectedLog(null)}>
                Close Inspector
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
