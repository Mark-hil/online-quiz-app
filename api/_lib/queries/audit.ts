import { sql } from '../db.js';

export type AuditDomainCategory =
  | 'all'
  | 'auth'
  | 'users'
  | 'courses_bank'
  | 'quizzes_moderation'
  | 'exams_proctoring'
  | 'system';

export type AuditSeverity = 'all' | 'critical' | 'warning' | 'info';

export interface AuditLogFilterOptions {
  page?: number;
  pageSize?: number;
  search?: string;
  category?: AuditDomainCategory;
  role?: string;
  severity?: AuditSeverity;
  dateFrom?: string;
  dateTo?: string;
}

export interface LoginAttemptsFilterOptions {
  page?: number;
  pageSize?: number;
  search?: string;
  status?: 'all' | 'success' | 'failed';
  dateFrom?: string;
  dateTo?: string;
}

export function classifyAuditAction(action: string, entityType?: string): {
  category: Exclude<AuditDomainCategory, 'all'>;
  severity: Exclude<AuditSeverity, 'all'>;
  label: string;
} {
  const act = (action || '').toUpperCase().trim();
  const ent = (entityType || '').toLowerCase().trim();

  // Severity classification
  let severity: Exclude<AuditSeverity, 'all'> = 'info';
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
    severity = 'critical';
  } else if (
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
    severity = 'warning';
  }

  // Domain category classification
  let category: Exclude<AuditDomainCategory, 'all'> = 'system';
  if (
    act === 'LOGIN' ||
    act === 'LOGOUT' ||
    act === 'USER_LOGOUT' ||
    act === 'SIGNUP' ||
    act.includes('PASSWORD') ||
    act.includes('SESSION_PIN_FAILED') ||
    act.includes('AUTH')
  ) {
    category = 'auth';
  } else if (
    ent === 'user' ||
    ent === 'profile' ||
    act.startsWith('USER_')
  ) {
    category = 'users';
  } else if (
    ent.includes('course') ||
    ent.includes('bank') ||
    ent.includes('category') ||
    act.startsWith('COURSE_') ||
    act.startsWith('COURSES_') ||
    act.startsWith('BANK_') ||
    act.startsWith('CATEGORY_')
  ) {
    category = 'courses_bank';
  } else if (
    ent === 'quiz' ||
    ent === 'quiz_moderation' ||
    ent === 'quiz_session' ||
    ent === 'exam_results_transmission' ||
    act.startsWith('QUIZ_') ||
    act.startsWith('QUIZZES_') ||
    act.startsWith('COHORT_') ||
    act.startsWith('EXAM_RESULTS_') ||
    act.startsWith('EXAM_TRANSMISSION_')
  ) {
    if (act === 'QUIZ_SUBMITTED' || act === 'QUIZ_TIME_EXTENDED') {
      category = 'exams_proctoring';
    } else {
      category = 'quizzes_moderation';
    }
  } else if (
    ent === 'quiz_attempt' ||
    ent === 'student_answer' ||
    ent === 'extension_request' ||
    act.startsWith('EXAM_') ||
    act.startsWith('ATTEMPT_') ||
    act.startsWith('TIME_EXTENSION_') ||
    act.startsWith('STUDENT_ANSWER_') ||
    act.includes('PROCTOR')
  ) {
    category = 'exams_proctoring';
  }

  // Friendly human-readable label
  const labelMap: Record<string, string> = {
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

  const label =
    labelMap[act] ||
    act
      .split('_')
      .filter(Boolean)
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
      .join(' ');

  return { category, severity, label };
}

export async function createAuditLog(
  userId: string | null,
  action: string,
  entityType: string,
  entityId: string,
  details: any = {},
  ipAddress?: string | null,
  userAgent?: string | null
) {
  const safeDetails =
    details && typeof details === 'object' ? JSON.stringify(details) : JSON.stringify({ note: details || '' });
  return await sql`
    INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details, ip_address, user_agent)
    VALUES (${userId || null}, ${action}, ${entityType}, ${entityId || null}, ${safeDetails}, ${ipAddress || null}, ${userAgent || null})
    RETURNING id
  `;
}

export async function getAuditLogs(limit: number = 100, offset: number = 0) {
  return await sql`
    SELECT al.*, p.name, p.email, p.role
    FROM audit_logs al
    LEFT JOIN profiles p ON al.user_id = p.id
    ORDER BY al.created_at DESC
    LIMIT ${limit} OFFSET ${offset}
  `;
}

export async function getAuditLogsPaginated(options: AuditLogFilterOptions = {}) {
  const page = Math.max(1, Math.floor(Number(options.page) || 1));
  const pageSize = Math.min(500, Math.max(1, Math.floor(Number(options.pageSize) || 25)));
  const offset = (page - 1) * pageSize;

  const search =
    typeof options.search === 'string' && options.search.trim()
      ? `%${options.search.trim().toLowerCase()}%`
      : null;

  const roleFilter = options.role && options.role !== 'all' ? options.role : null;
  const categoryFilter = options.category && options.category !== 'all' ? options.category : null;
  const severityFilter = options.severity && options.severity !== 'all' ? options.severity : null;
  const dateFrom = options.dateFrom && options.dateFrom.trim() ? options.dateFrom.trim() : null;
  const dateTo = options.dateTo && options.dateTo.trim() ? options.dateTo.trim() : null;

  const rows = await sql`
    WITH enriched AS (
      SELECT
        al.id,
        al.user_id,
        al.action,
        al.entity_type,
        al.entity_id,
        al.details,
        al.ip_address,
        al.user_agent,
        al.created_at,
        p.name,
        p.email,
        p.role,
        CASE
          WHEN UPPER(al.action) IN ('LOGIN', 'LOGOUT', 'USER_LOGOUT', 'SIGNUP')
            OR UPPER(al.action) LIKE '%PASSWORD%'
            OR UPPER(al.action) LIKE '%SESSION_PIN_FAILED%'
            OR UPPER(al.action) LIKE '%AUTH%'
            THEN 'auth'
          WHEN LOWER(COALESCE(al.entity_type, '')) IN ('user', 'profile')
            OR UPPER(al.action) LIKE 'USER_%'
            THEN 'users'
          WHEN LOWER(COALESCE(al.entity_type, '')) LIKE '%course%'
            OR LOWER(COALESCE(al.entity_type, '')) LIKE '%bank%'
            OR LOWER(COALESCE(al.entity_type, '')) LIKE '%category%'
            OR UPPER(al.action) LIKE 'COURSE%'
            OR UPPER(al.action) LIKE 'BANK_%'
            OR UPPER(al.action) LIKE 'CATEGORY_%'
            THEN 'courses_bank'
          WHEN UPPER(al.action) IN ('QUIZ_SUBMITTED', 'QUIZ_TIME_EXTENDED')
            OR LOWER(COALESCE(al.entity_type, '')) IN ('quiz_attempt', 'student_answer', 'extension_request')
            OR UPPER(al.action) LIKE 'EXAM_STARTED%'
            OR UPPER(al.action) LIKE 'EXAM_TERMINATED%'
            OR UPPER(al.action) LIKE 'ATTEMPT_%'
            OR UPPER(al.action) LIKE 'TIME_EXTENSION_%'
            OR UPPER(al.action) LIKE 'STUDENT_ANSWER_%'
            THEN 'exams_proctoring'
          WHEN LOWER(COALESCE(al.entity_type, '')) IN ('quiz', 'quiz_moderation', 'quiz_session', 'exam_results_transmission')
            OR UPPER(al.action) LIKE 'QUIZ%'
            OR UPPER(al.action) LIKE 'COHORT_%'
            OR UPPER(al.action) LIKE 'EXAM_RESULTS_%'
            OR UPPER(al.action) LIKE 'EXAM_TRANSMISSION_%'
            OR UPPER(al.action) = 'ACADEMIC_SEMESTER_ARCHIVED'
            THEN 'quizzes_moderation'
          ELSE 'system'
        END AS computed_category,
        CASE
          WHEN UPPER(al.action) LIKE '%DELETE%'
            OR UPPER(al.action) LIKE '%PURGE%'
            OR UPPER(al.action) LIKE '%TERMINATE%'
            OR UPPER(al.action) LIKE '%VIOLATION%'
            OR UPPER(al.action) LIKE '%UNAUTHORIZED%'
            OR UPPER(al.action) LIKE '%FAILED%'
            OR UPPER(al.action) LIKE '%REVOKE%'
            OR UPPER(al.action) LIKE '%ROLE_CHANGED%'
            OR UPPER(al.action) LIKE '%PASSWORD_RESET%'
            OR UPPER(al.action) LIKE '%REJECT%'
            OR UPPER(al.action) LIKE '%UNPUBLISH%'
            THEN 'critical'
          WHEN UPPER(al.action) LIKE '%UPDATE%'
            OR UPPER(al.action) LIKE '%EDIT%'
            OR UPPER(al.action) LIKE '%EXTEND%'
            OR UPPER(al.action) LIKE '%ARCHIVE%'
            OR UPPER(al.action) LIKE '%RETIRE%'
            OR UPPER(al.action) LIKE '%ASSIGN%'
            OR UPPER(al.action) LIKE '%MODERATE%'
            OR UPPER(al.action) LIKE '%PUBLISH%'
            OR UPPER(al.action) LIKE '%SETTING%'
            OR UPPER(al.action) LIKE '%EXPORT%'
            THEN 'warning'
          ELSE 'info'
        END AS computed_severity
      FROM audit_logs al
      LEFT JOIN profiles p ON al.user_id = p.id
    )
    SELECT
      *,
      COUNT(*) OVER()::int AS total_count
    FROM enriched
    WHERE
      (${roleFilter}::text IS NULL OR role = ${roleFilter})
      AND (${categoryFilter}::text IS NULL OR computed_category = ${categoryFilter})
      AND (${severityFilter}::text IS NULL OR computed_severity = ${severityFilter})
      AND (${dateFrom}::timestamptz IS NULL OR created_at >= ${dateFrom}::timestamptz)
      AND (${dateTo}::timestamptz IS NULL OR created_at <= ${dateTo}::timestamptz)
      AND (${search}::text IS NULL
        OR LOWER(COALESCE(action, '')) LIKE ${search}
        OR LOWER(COALESCE(name, '')) LIKE ${search}
        OR LOWER(COALESCE(email, '')) LIKE ${search}
        OR LOWER(COALESCE(entity_type, '')) LIKE ${search}
        OR LOWER(COALESCE(entity_id, '')) LIKE ${search}
        OR LOWER(COALESCE(ip_address, '')) LIKE ${search}
        OR LOWER(COALESCE(details::text, '')) LIKE ${search})
    ORDER BY created_at DESC
    LIMIT ${pageSize} OFFSET ${offset}
  `;

  const total = rows.length > 0 ? Number(rows[0].total_count || 0) : 0;
  const logs = rows.map(({ total_count: _tc, ...rest }: any) => rest);
  return { logs, total, page, pageSize };
}

export async function getLoginAttemptsPaginated(options: LoginAttemptsFilterOptions = {}) {
  const page = Math.max(1, Math.floor(Number(options.page) || 1));
  const pageSize = Math.min(500, Math.max(1, Math.floor(Number(options.pageSize) || 25)));
  const offset = (page - 1) * pageSize;

  const search =
    typeof options.search === 'string' && options.search.trim()
      ? `%${options.search.trim().toLowerCase()}%`
      : null;
  const status = options.status || 'all';
  const dateFrom = options.dateFrom && options.dateFrom.trim() ? options.dateFrom.trim() : null;
  const dateTo = options.dateTo && options.dateTo.trim() ? options.dateTo.trim() : null;

  const rows = await sql`
    SELECT
      *,
      COUNT(*) OVER()::int AS total_count
    FROM login_attempts
    WHERE
      (${status} = 'all'
        OR (${status} = 'success' AND success = true)
        OR (${status} = 'failed' AND success = false))
      AND (${dateFrom}::timestamptz IS NULL OR created_at >= ${dateFrom}::timestamptz)
      AND (${dateTo}::timestamptz IS NULL OR created_at <= ${dateTo}::timestamptz)
      AND (${search}::text IS NULL
        OR LOWER(COALESCE(email, '')) LIKE ${search}
        OR LOWER(COALESCE(ip_address, '')) LIKE ${search}
        OR LOWER(COALESCE(error_message, '')) LIKE ${search}
        OR LOWER(COALESCE(user_agent, '')) LIKE ${search})
    ORDER BY created_at DESC
    LIMIT ${pageSize} OFFSET ${offset}
  `;

  const total = rows.length > 0 ? Number(rows[0].total_count || 0) : 0;
  const attempts = rows.map(({ total_count: _tc, ...rest }: any) => rest);
  return { attempts, total, page, pageSize };
}

export async function getAuditSummaryStats() {
  const [auditTotals, loginTotals] = await Promise.all([
    sql`
      SELECT
        COUNT(*)::int AS total_events,
        COUNT(*) FILTER (WHERE created_at >= NOW() - INTERVAL '24 hours')::int AS events_24h,
        COUNT(DISTINCT user_id) FILTER (WHERE created_at >= NOW() - INTERVAL '24 hours')::int AS active_actors_24h,
        COUNT(DISTINCT ip_address) FILTER (WHERE ip_address IS NOT NULL AND created_at >= NOW() - INTERVAL '24 hours')::int AS unique_ips_24h,
        COUNT(*) FILTER (
          WHERE UPPER(action) LIKE '%DELETE%'
            OR UPPER(action) LIKE '%PURGE%'
            OR UPPER(action) LIKE '%TERMINATE%'
            OR UPPER(action) LIKE '%VIOLATION%'
            OR UPPER(action) LIKE '%UNAUTHORIZED%'
            OR UPPER(action) LIKE '%FAILED%'
            OR UPPER(action) LIKE '%REVOKE%'
            OR UPPER(action) LIKE '%ROLE_CHANGED%'
            OR UPPER(action) LIKE '%PASSWORD_RESET%'
        )::int AS critical_events_total,
        COUNT(*) FILTER (
          WHERE created_at >= NOW() - INTERVAL '24 hours'
            AND (
              UPPER(action) LIKE '%DELETE%'
              OR UPPER(action) LIKE '%PURGE%'
              OR UPPER(action) LIKE '%TERMINATE%'
              OR UPPER(action) LIKE '%VIOLATION%'
              OR UPPER(action) LIKE '%UNAUTHORIZED%'
              OR UPPER(action) LIKE '%FAILED%'
              OR UPPER(action) LIKE '%REVOKE%'
              OR UPPER(action) LIKE '%ROLE_CHANGED%'
              OR UPPER(action) LIKE '%PASSWORD_RESET%'
            )
        )::int AS critical_events_24h
      FROM audit_logs
    `,
    sql`
      SELECT
        COUNT(*)::int AS total_logins,
        COUNT(*) FILTER (WHERE success = true)::int AS successful_logins,
        COUNT(*) FILTER (WHERE success = false)::int AS failed_logins,
        COUNT(*) FILTER (WHERE success = false AND created_at >= NOW() - INTERVAL '24 hours')::int AS failed_logins_24h,
        COUNT(DISTINCT ip_address) FILTER (WHERE success = false AND created_at >= NOW() - INTERVAL '24 hours')::int AS failed_ips_24h
      FROM login_attempts
    `,
  ]);

  const a = auditTotals[0] || {};
  const l = loginTotals[0] || {};

  return {
    totalEvents: Number(a.total_events || 0),
    events24h: Number(a.events_24h || 0),
    activeActors24h: Number(a.active_actors_24h || 0),
    uniqueIps24h: Number(a.unique_ips_24h || 0),
    criticalEventsTotal: Number(a.critical_events_total || 0),
    criticalEvents24h: Number(a.critical_events_24h || 0),
    totalLogins: Number(l.total_logins || 0),
    successfulLogins: Number(l.successful_logins || 0),
    failedLogins: Number(l.failed_logins || 0),
    failedLogins24h: Number(l.failed_logins_24h || 0),
    failedIps24h: Number(l.failed_ips_24h || 0),
  };
}

export async function getLoginAttempts(limit: number = 100, offset: number = 0) {
  return await sql`
    SELECT * FROM login_attempts
    ORDER BY created_at DESC
    LIMIT ${limit} OFFSET ${offset}
  `;
}

export async function getFailedLoginAttempts(limit: number = 50) {
  return await sql`
    SELECT * FROM login_attempts
    WHERE success = false
    ORDER BY created_at DESC
    LIMIT ${limit}
  `;
}

export async function getSystemSetting(key: string) {
  const result = await sql`
    SELECT setting_value FROM system_settings
    WHERE setting_key = ${key}
  `;
  return result[0]?.setting_value || null;
}

export async function setSystemSetting(key: string, value: any, description?: string, updatedBy?: string) {
  return await sql`
    INSERT INTO system_settings (setting_key, setting_value, description, updated_by)
    VALUES (${key}, ${JSON.stringify(value)}, ${description || null}, ${updatedBy || null})
    ON CONFLICT (setting_key)
    DO UPDATE SET
      setting_value = ${JSON.stringify(value)},
      description = ${description || null},
      updated_by = ${updatedBy || null},
      updated_at = now()
    RETURNING id
  `;
}

export async function getAllSystemSettings() {
  return await sql`
    SELECT ss.*, p.name as updated_by_name
    FROM system_settings ss
    LEFT JOIN profiles p ON ss.updated_by = p.id
    ORDER BY ss.setting_key
  `;
}

export async function recordHealthMetric(metricName: string, metricValue: string, status: string) {
  return await sql`
    INSERT INTO system_health (metric_name, metric_value, status)
    VALUES (${metricName}, ${metricValue}, ${status})
    RETURNING id
  `;
}

export async function getRecentHealthMetrics(metricName?: string, limit: number = 50) {
  if (metricName) {
    return await sql`
      SELECT * FROM system_health
      WHERE metric_name = ${metricName}
      ORDER BY checked_at DESC
      LIMIT ${limit}
    `;
  }
  return await sql`
    SELECT * FROM system_health
    ORDER BY checked_at DESC
    LIMIT ${limit}
  `;
}
