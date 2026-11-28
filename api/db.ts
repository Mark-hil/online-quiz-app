import { jsonHandler, HttpError, readJsonBody } from './_lib/http.js';
import { requireUser } from './_lib/session.js';
import { registry } from './_lib/registry.js';
import { getClientIp } from './_lib/rateLimit.js';
import { createAuditLog } from './_lib/queries/audit.js';
import type { ApiRequest, ApiResponse, SessionUser } from './_lib/types.js';

interface RpcAuditRule {
  action: string;
  entityType: string;
  extractEntityId?: (args: any[], result: any) => string;
  extractDetails?: (args: any[], result: any) => Record<string, any>;
}

const RPC_AUDIT_RULES: Record<string, RpcAuditRule> = {
  // Courses
  createCourse: {
    action: 'COURSE_CREATED',
    entityType: 'course',
    extractEntityId: (_args, res) => String(res?.id || ''),
    extractDetails: (args, res) => ({
      code: res?.code || args[0]?.code,
      title: res?.title || args[0]?.title,
    }),
  },
  updateCourse: {
    action: 'COURSE_UPDATED',
    entityType: 'course',
    extractEntityId: (args) => String(args[0] || ''),
    extractDetails: (args) => ({ updatedFields: Object.keys(args[1] || {}), ...(args[1] || {}) }),
  },
  deleteCourse: {
    action: 'COURSE_DELETED',
    entityType: 'course',
    extractEntityId: (args) => String(args[0] || ''),
  },
  assignCourseLecturer: {
    action: 'COURSE_LECTURER_ASSIGNED',
    entityType: 'course',
    extractEntityId: (args) => String(args[0] || ''),
    extractDetails: (args) => ({ courseId: args[0], lecturerId: args[1] }),
  },
  bulkInsertCourses: {
    action: 'COURSES_BULK_IMPORTED',
    entityType: 'course',
    extractDetails: (args, res) => ({
      importedCount: Array.isArray(res) ? res.length : Array.isArray(args[0]) ? args[0].length : 0,
    }),
  },

  // Question Bank & Delegations
  createQuestionBankItem: {
    action: 'BANK_QUESTION_CREATED',
    entityType: 'question_bank',
    extractEntityId: (_args, res) => String(res?.id || ''),
    extractDetails: (args) => ({
      courseId: args[0]?.course_id,
      topic: args[0]?.topic,
      category: args[0]?.category,
      difficulty: args[0]?.difficulty,
      questionType: args[0]?.question_type,
    }),
  },
  updateQuestionBankItem: {
    action: 'BANK_QUESTION_UPDATED',
    entityType: 'question_bank',
    extractEntityId: (args) => String(args[0] || ''),
    extractDetails: (args) => ({ updatedFields: Object.keys(args[1] || {}), status: args[1]?.status }),
  },
  deleteQuestionBankItem: {
    action: 'BANK_QUESTION_DELETED',
    entityType: 'question_bank',
    extractEntityId: (args) => String(args[0] || ''),
  },
  bulkInsertQuestionBank: {
    action: 'BANK_QUESTIONS_BULK_IMPORTED',
    entityType: 'question_bank',
    extractEntityId: (args) => String(args[0] || ''),
    extractDetails: (args, res) => ({
      courseId: args[0],
      importedCount: Array.isArray(res) ? res.length : Array.isArray(args[1]) ? args[1].length : 0,
    }),
  },
  retirePreviousTermQuestions: {
    action: 'BANK_QUESTIONS_RETIRED',
    entityType: 'question_bank',
    extractEntityId: (args) => String(args[0] || ''),
    extractDetails: (args, res) => ({
      courseId: args[0],
      retiredCount: Array.isArray(res) ? res.length : 0,
    }),
  },
  bulkUpdateQuestionBankCategory: {
    action: 'BANK_CATEGORY_BULK_UPDATED',
    entityType: 'question_bank',
    extractDetails: (args) => ({
      questionCount: Array.isArray(args[0]) ? args[0].length : 0,
      category: args[1],
      categoryPrefix: args[2],
    }),
  },
  requestBankAccess: {
    action: 'BANK_ACCESS_REQUESTED',
    entityType: 'question_bank_access',
    extractEntityId: (args) => String(args[0]?.course_id || ''),
    extractDetails: (args) => ({
      courseId: args[0]?.course_id,
      accessLevel: args[0]?.access_level,
      durationDays: args[0]?.duration_days,
      reason: args[0]?.reason,
    }),
  },
  reviewBankAccessRequest: {
    action: 'BANK_ACCESS_REVIEWED',
    entityType: 'question_bank_access',
    extractEntityId: (args) => String(args[0] || ''),
    extractDetails: (args) => ({ requestId: args[0], decision: args[2] }),
  },
  grantBankAccessDirectly: {
    action: 'BANK_ACCESS_GRANTED',
    entityType: 'question_bank_access',
    extractEntityId: (args) => String(args[0]?.course_id || ''),
    extractDetails: (args) => ({
      courseId: args[0]?.course_id,
      granteeId: args[0]?.requester_id,
      accessLevel: args[0]?.access_level,
      durationDays: args[0]?.duration_days,
    }),
  },
  revokeBankAccess: {
    action: 'BANK_ACCESS_REVOKED',
    entityType: 'question_bank_access',
    extractEntityId: (args) => String(args[0]?.request_id || ''),
    extractDetails: (args) => ({ requestId: args[0]?.request_id, reason: args[0]?.reason }),
  },
  extendBankAccess: {
    action: 'BANK_ACCESS_EXTENDED',
    entityType: 'question_bank_access',
    extractEntityId: (args) => String(args[0]?.request_id || ''),
    extractDetails: (args) => ({
      requestId: args[0]?.request_id,
      additionalDays: args[0]?.additional_days,
      accessLevel: args[0]?.access_level,
    }),
  },

  // Assessment Categories
  createAssessmentCategory: {
    action: 'CATEGORY_CREATED',
    entityType: 'assessment_category',
    extractEntityId: (_args, res) => String(res?.id || ''),
    extractDetails: (args) => ({
      courseId: args[0]?.course_id,
      prefix: args[0]?.prefix,
      name: args[0]?.name,
    }),
  },
  updateAssessmentCategory: {
    action: 'CATEGORY_UPDATED',
    entityType: 'assessment_category',
    extractEntityId: (args) => String(args[0] || ''),
    extractDetails: (args) => ({ ...(args[1] || {}) }),
  },
  deleteAssessmentCategory: {
    action: 'CATEGORY_DELETED',
    entityType: 'assessment_category',
    extractEntityId: (args) => String(args[0] || ''),
  },

  // Quizzes & Moderation
  createQuiz: {
    action: 'QUIZ_CREATED',
    entityType: 'quiz',
    extractEntityId: (_args, res) => String(res?.id || ''),
    extractDetails: (args, res) => ({
      title: res?.title || args[0]?.title,
      subject: res?.subject || args[0]?.subject,
      status: res?.status || args[0]?.status,
      isDynamicDraw: Boolean(args[0]?.is_dynamic_draw),
      totalMarks: args[0]?.total_marks,
    }),
  },
  updateQuiz: {
    action: 'QUIZ_UPDATED',
    entityType: 'quiz',
    extractEntityId: (args) => String(args[0] || ''),
    extractDetails: (args, res) => ({
      title: res?.title || args[1]?.title,
      status: res?.status || args[1]?.status,
      updatedFields: Object.keys(args[1] || {}),
    }),
  },
  deleteQuiz: {
    action: 'QUIZ_DELETED',
    entityType: 'quiz',
    extractEntityId: (args) => String(args[0] || ''),
  },
  submitForApproval: {
    action: 'QUIZ_SUBMITTED_FOR_MODERATION',
    entityType: 'quiz',
    extractEntityId: (args) => String(args[0] || ''),
    extractDetails: (_args, res) => ({ title: res?.title, status: res?.status }),
  },
  moderateQuiz: {
    action: 'QUIZ_MODERATED',
    entityType: 'quiz',
    extractEntityId: (args) => String(args[0] || ''),
    extractDetails: (args) => ({ quizId: args[0], decision: args[2], notes: args[3] || null }),
  },
  publishQuiz: {
    action: 'QUIZ_PUBLISHED',
    entityType: 'quiz',
    extractEntityId: (args) => String(args[0] || ''),
    extractDetails: (_args, res) => ({ title: res?.title, publishedAt: res?.published_at }),
  },
  unpublishQuiz: {
    action: 'QUIZ_UNPUBLISHED',
    entityType: 'quiz',
    extractEntityId: (args) => String(args[0] || ''),
    extractDetails: (_args, res) => ({ title: res?.title, status: res?.status }),
  },
  archiveQuizzes: {
    action: 'QUIZZES_ARCHIVED',
    entityType: 'quiz',
    extractDetails: (args, res) => ({
      archivedCount: Array.isArray(res) ? res.length : 0,
      options: args[0] || {},
    }),
  },

  // Cohort Sessions & PINs
  createQuizSession: {
    action: 'COHORT_SESSION_CREATED',
    entityType: 'quiz_session',
    extractEntityId: (_args, res) => String(res?.id || ''),
    extractDetails: (args, res) => ({
      quizId: args[0]?.quiz_id,
      sessionName: res?.session_name || args[0]?.session_name,
      startTime: args[0]?.start_time,
      endTime: args[0]?.end_time,
      hasPin: Boolean(args[0]?.access_pin),
    }),
  },
  updateQuizSession: {
    action: 'COHORT_SESSION_UPDATED',
    entityType: 'quiz_session',
    extractEntityId: (args) => String(args[0] || ''),
    extractDetails: (args) => ({
      sessionName: args[1]?.session_name,
      updatedFields: Object.keys(args[1] || {}),
    }),
  },
  deleteQuizSession: {
    action: 'COHORT_SESSION_DELETED',
    entityType: 'quiz_session',
    extractEntityId: (args) => String(args[0] || ''),
  },
  assignStudentsToSession: {
    action: 'COHORT_STUDENTS_ASSIGNED',
    entityType: 'quiz_session',
    extractEntityId: (args) => String(args[0] || ''),
    extractDetails: (args) => ({
      sessionId: args[0],
      studentsCount: Array.isArray(args[1]) ? args[1].length : 0,
    }),
  },
  removeStudentFromSession: {
    action: 'COHORT_STUDENT_REMOVED',
    entityType: 'quiz_session',
    extractEntityId: (args) => String(args[0] || ''),
    extractDetails: (args) => ({ sessionId: args[0], studentId: args[1] }),
  },

  // Grading, Time Extensions & Transmissions
  extendQuizTime: {
    action: 'QUIZ_TIME_EXTENDED',
    entityType: 'quiz_attempt',
    extractEntityId: (args) => String(args[0] || ''),
    extractDetails: (args) => ({ attemptId: args[0], addedMinutes: args[1] }),
  },
  updateExtensionRequestStatus: {
    action: 'TIME_EXTENSION_PROCESSED',
    entityType: 'extension_request',
    extractEntityId: (args) => String(args[0] || ''),
    extractDetails: (args) => ({ requestId: args[0], status: args[1] }),
  },
  createExamTransmission: {
    action: 'EXAM_RESULTS_TRANSMITTED',
    entityType: 'exam_results_transmission',
    extractEntityId: (_args, res) => String(res?.id || ''),
    extractDetails: (args) => ({
      quizId: args[0]?.quiz_id,
      academicYear: args[0]?.academic_year,
      semester: args[0]?.semester,
      totalCandidates: args[0]?.total_candidates,
      averageScore: args[0]?.average_score,
    }),
  },
  updateExamTransmissionStatus: {
    action: 'EXAM_TRANSMISSION_REVIEWED',
    entityType: 'exam_results_transmission',
    extractEntityId: (args) => String(args[0] || ''),
    extractDetails: (args) => ({
      transmissionId: args[0],
      status: args[1],
      reviewNotes: args[3] || null,
    }),
  },
  getAllQuizAttemptsForExport: {
    action: 'MASTER_RESULTS_EXPORTED',
    entityType: 'system',
    extractDetails: (_args, res) => ({
      exportedRows: Array.isArray(res) ? res.length : 0,
    }),
  },
  setSystemSetting: {
    action: 'SYSTEM_SETTING_UPDATED',
    entityType: 'system_setting',
    extractEntityId: (args) => String(args[0] || ''),
    extractDetails: (args) => ({
      settingKey: args[0],
      newValue: args[1],
      description: args[2] || null,
    }),
  },
};

async function safeRecordRpcAudit(
  user: SessionUser,
  method: string,
  args: any[],
  result: any,
  clientIp: string,
  userAgent: string | null
) {
  try {
    // Staff score/status override on quiz_attempts (skip student telemetry heartbeats)
    if (method === 'updateQuizAttempt' && user.role !== 'student') {
      const updates = args[1] || {};
      if (updates.score !== undefined || updates.status !== undefined || updates.cheated !== undefined) {
        await createAuditLog(
          user.id,
          'ATTEMPT_GRADE_UPDATED',
          'quiz_attempt',
          String(args[0] || ''),
          {
            attemptId: args[0],
            score: updates.score,
            status: updates.status,
            cheated: updates.cheated,
          },
          clientIp,
          userAgent
        );
      }
      return;
    }

    const rule = RPC_AUDIT_RULES[method];
    if (!rule) return;

    const entityId = rule.extractEntityId ? rule.extractEntityId(args, result) : '';
    const details = rule.extractDetails ? rule.extractDetails(args, result) : {};

    await createAuditLog(
      user.id,
      rule.action,
      rule.entityType,
      entityId,
      details,
      clientIp,
      userAgent
    );
  } catch (err) {
    console.warn(`[RPC Audit Interceptor Warning] (${method}):`, err);
  }
}

export default jsonHandler(async (req: ApiRequest, _res: ApiResponse) => {
  if (req.method !== 'POST') {
    throw new HttpError(405, 'Method not allowed. Use POST for RPC calls.');
  }

  const user = await requireUser(req);
  const body = await readJsonBody(req);
  const clientIp = getClientIp(req);
  const userAgent = (req.headers['user-agent'] as string) || null;

  const { method, args = [] } = body || {};

  if (!method || typeof method !== 'string') {
    throw new HttpError(400, 'Missing or invalid RPC method');
  }

  if (!Array.isArray(args)) {
    throw new HttpError(400, 'Invalid RPC args: must be an array');
  }

  const entry = registry[method];
  if (!entry) {
    throw new HttpError(404, `Unknown RPC method: ${method}`);
  }

  // Safe backwards-compatible fallback if a student device with a cached bundle calls getQuestionBankQuestions:
  // Forces status='active' and strictly strips correct_answer and explanation so answers are never exposed.
  if (user.role === 'student' && method === 'getQuestionBankQuestions') {
    const rawItems = await entry.handler(args[0], { ...(args[1] || {}), status: 'active' });
    const sanitized = Array.isArray(rawItems)
      ? rawItems.map((q: any) => {
          if (!q || typeof q !== 'object') return q;
          const { correct_answer, explanation, ...safe } = q;
          return safe;
        })
      : [];
    return { data: sanitized };
  }

  // Check role authorization
  if (entry.allowedRoles && !entry.allowedRoles.includes(user.role)) {
    createAuditLog(
      user.id,
      'UNAUTHORIZED_RPC_ATTEMPT',
      'security',
      method,
      {
        attemptedMethod: method,
        actorRole: user.role,
        actorEmail: user.email,
      },
      clientIp,
      userAgent
    ).catch(() => {});

    throw new HttpError(
      403,
      `Forbidden: Role '${user.role}' is not authorized to call '${method}'`
    );
  }

  // Execute guard (can inspect, mutate args, or throw)
  if (entry.guard) {
    await entry.guard(user, args);
  }

  // Inject server-verified clientIp & userAgent into createAuditLog and user management actors
  if (method === 'createAuditLog') {
    if (!args[5]) args[5] = clientIp;
    if (!args[6]) args[6] = userAgent;
  } else if (
    (method === 'updateUserRole' || method === 'adminResetUserPassword') &&
    args[2] &&
    typeof args[2] === 'object'
  ) {
    args[2].ipAddress = clientIp;
    args[2].userAgent = userAgent;
  } else if (
    (method === 'deleteUser' ||
      method === 'bulkDeleteUsers' ||
      method === 'archiveAndDeleteAllStudents' ||
      method === 'createUserByAdmin') &&
    args[1] &&
    typeof args[1] === 'object'
  ) {
    args[1].ipAddress = clientIp;
    args[1].userAgent = userAgent;
  }

  // Execute implementation handler
  let result = await entry.handler(...args);

  // Transform / sanitize output if configured
  if (entry.transformResult) {
    result = await entry.transformResult(user, result);
  }

  // Record server-side audit telemetry for state-changing operations
  await safeRecordRpcAudit(user, method, args, result, clientIp, userAgent);

  return { data: result };
});
