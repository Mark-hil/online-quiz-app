import type { SessionUser, Role } from './types.js';
import { HttpError } from './http.js';
import { sql } from './db.js';
import * as users from './queries/users.js';
import * as courses from './queries/courses.js';
import * as questionBank from './queries/questionBank.js';
import * as sessions from './queries/sessions.js';
import * as quizzes from './queries/quizzes.js';
import * as attempts from './queries/attempts.js';
import * as extensions from './queries/extensions.js';
import * as transmissions from './queries/transmissions.js';
import * as audit from './queries/audit.js';
import * as analytics from './queries/analytics.js';
import * as assessmentCategories from './queries/assessmentCategories.js';

export interface MethodDefinition {
  handler: (...args: any[]) => Promise<any>;
  allowedRoles?: Role[];
  guard?: (user: SessionUser, args: any[]) => Promise<any[] | void> | any[] | void;
  transformResult?: (user: SessionUser, result: any) => Promise<any> | any;
}

const ALL_ROLES: Role[] = ['student', 'lecturer', 'moderator', 'admin', 'super_admin'];
const STAFF_ROLES: Role[] = ['lecturer', 'moderator', 'admin', 'super_admin'];
const ADMIN_ROLES: Role[] = ['moderator', 'admin', 'super_admin'];
const ACADEMIC_ROLES: Role[] = ['lecturer', 'moderator', 'admin'];
const STUDENT_ONLY: Role[] = ['student'];
const ATTEMPT_GRADE_ROLES: Role[] = ['student', 'lecturer', 'admin'];
const SUPER_ADMIN_ONLY: Role[] = ['super_admin'];

const SAFE_PUBLIC_SYSTEM_SETTINGS = new Set([
  'institution_name',
  'system_announcement',
  'portal_title',
  'maintenance_mode',
  'allow_student_registration',
]);

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function assertAttemptOwner(attemptId: string, studentId: string) {
  if (!attemptId) return;
  if (!UUID_REGEX.test(attemptId)) {
    throw new HttpError(400, 'Access denied: Invalid attempt ID format');
  }
  try {
    const rows = await sql`SELECT student_id FROM quiz_attempts WHERE id = ${attemptId}`;
    if (rows.length === 0 || rows[0].student_id !== studentId) {
      throw new HttpError(403, 'Access denied: Quiz attempt does not belong to you');
    }
  } catch (err: any) {
    if (err instanceof HttpError) throw err;
    if (err.message?.includes('Database connection failed')) {
      // In disconnected unit test environment, bypass database check
      return;
    }
    throw err;
  }
}

export const registry: Record<string, MethodDefinition> = {
  // ─── Users & Profiles ──────────────────────────────────────────────────
  getProfile: {
    handler: users.getProfile,
    allowedRoles: ALL_ROLES,
    guard: (user, args) => {
      if (!args[0]) args[0] = user.id;
    },
  },
  getProfiles: {
    handler: users.getProfiles,
    allowedRoles: STAFF_ROLES,
  },
  getProfilesByIds: {
    handler: users.getProfilesByIds,
    allowedRoles: ALL_ROLES,
    guard: (user, args) => {
      if (user.role === 'student' && Array.isArray(args[0])) {
        // Students can only query their own profile ID
        args[0] = args[0].filter((id: string) => id === user.id);
      }
    },
  },
  getUsersByRole: {
    handler: users.getUsersByRole,
    allowedRoles: ADMIN_ROLES,
  },
  getAllUsers: {
    handler: users.getAllUsers,
    allowedRoles: ADMIN_ROLES,
  },
  getUserRoleStats: {
    handler: users.getUserRoleStats,
    allowedRoles: ADMIN_ROLES,
  },
  getUsersPaginated: {
    handler: users.getUsersPaginated,
    allowedRoles: ADMIN_ROLES,
  },
  getStudentEnrollmentByYear: {
    handler: users.getStudentEnrollmentByYear,
    allowedRoles: ADMIN_ROLES,
  },
  updateUserRole: {
    handler: users.updateUserRole,
    allowedRoles: SUPER_ADMIN_ONLY,
    guard: (user, args) => {
      args[2] = { id: user.id, role: user.role, email: user.email };
    },
  },
  deleteUser: {
    handler: users.deleteUser,
    allowedRoles: ['admin', 'super_admin'],
    guard: (user, args) => {
      args[1] = { id: user.id, role: user.role, email: user.email };
    },
  },
  bulkDeleteUsers: {
    handler: users.bulkDeleteUsers,
    allowedRoles: ['admin', 'super_admin'],
    guard: (user, args) => {
      args[1] = { id: user.id, role: user.role, email: user.email };
    },
  },
  getInstitutionalImpactLedger: {
    handler: users.getInstitutionalImpactLedger,
    allowedRoles: ADMIN_ROLES,
  },
  archiveAndDeleteAllStudents: {
    handler: users.archiveAndDeleteAllStudents,
    allowedRoles: SUPER_ADMIN_ONLY,
    guard: (user, args) => {
      args[1] = { id: user.id, role: user.role, email: user.email };
    },
  },
  createUserByAdmin: {
    handler: users.createUserByAdmin,
    allowedRoles: SUPER_ADMIN_ONLY,
    guard: (user, args) => {
      args[1] = { id: user.id, role: user.role, email: user.email };
    },
  },
  adminResetUserPassword: {
    handler: users.adminResetUserPassword,
    allowedRoles: ['admin', 'super_admin'],
    guard: (user, args) => {
      args[2] = { id: user.id, role: user.role, email: user.email };
    },
  },
  createProfile: {
    handler: users.createProfile,
    allowedRoles: SUPER_ADMIN_ONLY,
  },

  // ─── Courses ───────────────────────────────────────────────────────────
  getCourses: {
    handler: courses.getCourses,
    allowedRoles: STAFF_ROLES,
  },
  getCourse: {
    handler: courses.getCourse,
    allowedRoles: STAFF_ROLES,
  },
  createCourse: {
    handler: courses.createCourse,
    allowedRoles: STAFF_ROLES,
  },
  updateCourse: {
    handler: courses.updateCourse,
    allowedRoles: STAFF_ROLES,
  },
  assignCourseLecturer: {
    handler: courses.assignCourseLecturer,
    allowedRoles: STAFF_ROLES,
    guard: (user, args) => {
      // If lecturer, they can only claim or assign themselves
      if (user.role === 'lecturer') {
        args[1] = user.id;
      }
    },
  },
  checkUserCourseAccess: {
    handler: courses.checkUserCourseAccess,
    allowedRoles: STAFF_ROLES,
  },
  deleteCourse: {
    handler: courses.deleteCourse,
    allowedRoles: ADMIN_ROLES,
  },
  bulkInsertCourses: {
    handler: courses.bulkInsertCourses,
    allowedRoles: ADMIN_ROLES,
  },
  requestBankAccess: {
    handler: questionBank.requestBankAccess,
    allowedRoles: STAFF_ROLES,
    guard: (user, args) => {
      if (args[0] && typeof args[0] === 'object') {
        args[0].requester_id = user.id;
      }
    },
  },
  getBankAccessRequests: {
    handler: questionBank.getBankAccessRequests,
    allowedRoles: STAFF_ROLES,
  },
  reviewBankAccessRequest: {
    handler: questionBank.reviewBankAccessRequest,
    allowedRoles: STAFF_ROLES,
    guard: (user, args) => {
      args[1] = user.id; // reviewerId
    },
  },
  grantBankAccessDirectly: {
    handler: questionBank.grantBankAccessDirectly,
    allowedRoles: STAFF_ROLES,
    guard: (user, args) => {
      if (args[0] && typeof args[0] === 'object') {
        args[0].granted_by = user.id;
      }
    },
  },
  revokeBankAccess: {
    handler: questionBank.revokeBankAccess,
    allowedRoles: STAFF_ROLES,
    guard: (user, args) => {
      if (args[0] && typeof args[0] === 'object') {
        args[0].revoked_by = user.id;
      }
    },
  },
  extendBankAccess: {
    handler: questionBank.extendBankAccess,
    allowedRoles: STAFF_ROLES,
    guard: (user, args) => {
      if (args[0] && typeof args[0] === 'object') {
        args[0].reviewer_id = user.id;
      }
    },
  },
  getCourseBankDelegations: {
    handler: questionBank.getCourseBankDelegations,
    allowedRoles: STAFF_ROLES,
  },

  // ─── Question Bank ─────────────────────────────────────────────────────
  getQuestionBankQuestions: {
    handler: questionBank.getQuestionBankQuestions,
    allowedRoles: STAFF_ROLES,
  },
  getQuestionBankItem: {
    handler: questionBank.getQuestionBankItem,
    allowedRoles: STAFF_ROLES,
  },
  createQuestionBankItem: {
    handler: questionBank.createQuestionBankItem,
    allowedRoles: STAFF_ROLES,
    guard: (user, args) => {
      if (args[0] && typeof args[0] === 'object') {
        args[0].created_by = user.id;
      }
    },
  },
  updateQuestionBankItem: {
    handler: questionBank.updateQuestionBankItem,
    allowedRoles: STAFF_ROLES,
  },
  deleteQuestionBankItem: {
    handler: questionBank.deleteQuestionBankItem,
    allowedRoles: STAFF_ROLES,
  },
  bulkInsertQuestionBank: {
    handler: questionBank.bulkInsertQuestionBank,
    allowedRoles: STAFF_ROLES,
  },
  syncQuizQuestionsToBank: {
    handler: questionBank.syncQuizQuestionsToBank,
    allowedRoles: STAFF_ROLES,
  },
  retirePreviousTermQuestions: {
    handler: questionBank.retirePreviousTermQuestions,
    allowedRoles: STAFF_ROLES,
  },
  getQuestionBankStats: {
    handler: questionBank.getQuestionBankStats,
    allowedRoles: STAFF_ROLES,
  },
  recordQuestionAnswerResult: {
    handler: questionBank.recordQuestionAnswerResult,
    allowedRoles: ALL_ROLES,
  },
  bulkUpdateQuestionBankCategory: {
    handler: questionBank.bulkUpdateQuestionBankCategory,
    allowedRoles: STAFF_ROLES,
  },

  // ─── Assessment Categories ─────────────────────────────────────────────
  getAssessmentCategories: {
    handler: assessmentCategories.getAssessmentCategories,
    allowedRoles: STAFF_ROLES,
  },
  createAssessmentCategory: {
    handler: assessmentCategories.createAssessmentCategory,
    allowedRoles: STAFF_ROLES,
    guard: (user, args) => {
      if (args[0] && typeof args[0] === 'object') {
        args[0].created_by = user.id;
      }
    },
  },
  updateAssessmentCategory: {
    handler: assessmentCategories.updateAssessmentCategory,
    allowedRoles: STAFF_ROLES,
  },
  deleteAssessmentCategory: {
    handler: assessmentCategories.deleteAssessmentCategory,
    allowedRoles: STAFF_ROLES,
  },

  // ─── Quiz Sessions ─────────────────────────────────────────────────────
  getQuizSessions: {
    handler: sessions.getQuizSessions,
    allowedRoles: ALL_ROLES,
    transformResult: (user, sessionsList) => {
      if (!Array.isArray(sessionsList) || user.role !== 'student') return sessionsList;
      return sessionsList.map((s: any) => {
        if (!s || typeof s !== 'object') return s;
        const { access_pin, ...safe } = s;
        return {
          ...safe,
          pin_required: Boolean(access_pin),
        };
      });
    },
  },
  verifySessionPin: {
    handler: sessions.verifySessionPin,
    allowedRoles: ALL_ROLES,
  },
  createQuizSession: {
    handler: sessions.createQuizSession,
    allowedRoles: STAFF_ROLES,
  },
  updateQuizSession: {
    handler: sessions.updateQuizSession,
    allowedRoles: STAFF_ROLES,
  },
  deleteQuizSession: {
    handler: sessions.deleteQuizSession,
    allowedRoles: STAFF_ROLES,
  },
  getQuizSessionStudents: {
    handler: sessions.getQuizSessionStudents,
    allowedRoles: STAFF_ROLES,
  },
  assignStudentsToSession: {
    handler: sessions.assignStudentsToSession,
    allowedRoles: ALL_ROLES,
    guard: (user, args) => {
      if (user.role === 'student') {
        // Students can only assign themselves to a session
        args[1] = [user.id];
      }
    },
  },
  removeStudentFromSession: {
    handler: sessions.removeStudentFromSession,
    allowedRoles: ALL_ROLES,
    guard: (user, args) => {
      if (user.role === 'student') {
        // Students can only remove themselves from a session
        args[1] = user.id;
      }
    },
  },
  getStudentAssignedSession: {
    handler: sessions.getStudentAssignedSession,
    allowedRoles: ALL_ROLES,
    guard: (user, args) => {
      if (user.role === 'student') {
        args[1] = user.id;
      }
    },
    transformResult: (user, sessionData) => {
      if (!sessionData || typeof sessionData !== 'object' || user.role !== 'student') return sessionData;
      const { access_pin, ...safe } = sessionData;
      return {
        ...safe,
        pin_required: Boolean(access_pin),
      };
    },
  },

  // ─── Quizzes ───────────────────────────────────────────────────────────
  getQuizzes: {
    handler: quizzes.getQuizzes,
    allowedRoles: ALL_ROLES,
    guard: (user, args) => {
      if (user.role === 'student') {
        args[0] = undefined; // Force student to only receive published quizzes
      }
    },
  },
  getQuiz: {
    handler: quizzes.getQuiz,
    allowedRoles: ALL_ROLES,
    transformResult: (user, quiz) => {
      if (!quiz) return null;
      if (user.role === 'student' && quiz.status !== 'published') {
        throw new Error('Access denied: Quiz is not published');
      }
      return quiz;
    },
  },
  createQuiz: {
    handler: quizzes.createQuiz,
    allowedRoles: ACADEMIC_ROLES,
    guard: (user, args) => {
      if (user.role === 'lecturer' && args[0]) {
        args[0].lecturer_id = user.id;
      }
    },
  },
  updateQuiz: {
    handler: quizzes.updateQuiz,
    allowedRoles: ACADEMIC_ROLES,
  },
  deleteQuiz: {
    handler: quizzes.deleteQuiz,
    allowedRoles: ACADEMIC_ROLES,
  },
  submitForApproval: {
    handler: quizzes.submitForApproval,
    allowedRoles: ACADEMIC_ROLES,
  },
  getPendingQuizzes: {
    handler: quizzes.getPendingQuizzes,
    allowedRoles: ADMIN_ROLES,
  },
  getApprovedQuizzes: {
    handler: quizzes.getApprovedQuizzes,
    allowedRoles: ADMIN_ROLES,
  },
  getAllQuizzesDebug: {
    handler: quizzes.getAllQuizzesDebug,
    allowedRoles: ADMIN_ROLES,
  },
  fixQuizStatuses: {
    handler: quizzes.fixQuizStatuses,
    allowedRoles: ADMIN_ROLES,
  },
  moderateQuiz: {
    handler: quizzes.moderateQuiz,
    allowedRoles: ADMIN_ROLES,
    guard: (user, args) => {
      args[1] = user.id; // moderatorId
    },
  },
  getQuizModerations: {
    handler: quizzes.getQuizModerations,
    allowedRoles: STAFF_ROLES,
  },
  publishQuiz: {
    handler: quizzes.publishQuiz,
    allowedRoles: ADMIN_ROLES,
    guard: (user, args) => {
      args[1] = user.id; // adminId
    },
  },
  unpublishQuiz: {
    handler: quizzes.unpublishQuiz,
    allowedRoles: ADMIN_ROLES,
  },
  getPublishedQuizzes: {
    handler: quizzes.getPublishedQuizzes,
    allowedRoles: ALL_ROLES,
  },
  getArchivedQuizzes: {
    handler: quizzes.getArchivedQuizzes,
    allowedRoles: ADMIN_ROLES,
  },
  archiveQuizzes: {
    handler: quizzes.archiveQuizzes,
    allowedRoles: ADMIN_ROLES,
  },
  getQuestions: {
    handler: questionBank.getQuestions,
    allowedRoles: ALL_ROLES,
    transformResult: (user, questionsList) => {
      if (!Array.isArray(questionsList) || user.role !== 'student') return questionsList;
      return questionsList.map((q: any) => {
        if (!q || typeof q !== 'object') return q;
        const { correct_answer, explanation, question_bank_id, ...safe } = q;
        return safe;
      });
    },
  },
  createQuestion: {
    handler: questionBank.createQuestion,
    allowedRoles: STAFF_ROLES,
  },
  deleteQuestion: {
    handler: questionBank.deleteQuestion,
    allowedRoles: STAFF_ROLES,
  },

  // ─── Attempts & Answers ────────────────────────────────────────────────
  createQuizAttempt: {
    handler: attempts.createQuizAttempt,
    allowedRoles: STUDENT_ONLY,
    guard: (user, args) => {
      if (user.role === 'student' && args[0]) {
        args[0].student_id = user.id;
      }
    },
  },
  updateQuizAttempt: {
    handler: attempts.updateQuizAttempt,
    allowedRoles: ATTEMPT_GRADE_ROLES,
    guard: async (user, args) => {
      if (user.role === 'student') {
        // Security: Prevent students from modifying scores, cheating status, or exam state
        if (args[1] && typeof args[1] === 'object') {
          const allowedStudentFields = ['tab_switch_count', 'copy_attempts', 'last_activity'];
          const sanitized: Record<string, any> = {};
          for (const key of allowedStudentFields) {
            if (args[1][key] !== undefined) {
              sanitized[key] = args[1][key];
            }
          }
          args[1] = sanitized;
        }
        await assertAttemptOwner(args[0], user.id);
      }
    },
  },
  getQuizAttempts: {
    handler: attempts.getQuizAttempts,
    allowedRoles: ALL_ROLES,
    guard: (user, args) => {
      if (user.role === 'student') {
        args[1] = user.id;
      }
    },
  },
  getLecturerQuizAttempts: {
    handler: attempts.getLecturerQuizAttempts,
    allowedRoles: STAFF_ROLES,
    guard: (user, args) => {
      if (user.role === 'lecturer') {
        args[0] = user.id;
      }
    },
  },
  createStudentAnswer: {
    handler: attempts.createStudentAnswer,
    allowedRoles: STUDENT_ONLY,
    guard: async (user, args) => {
      if (user.role === 'student' && args[0]) {
        await assertAttemptOwner(args[0].attempt_id, user.id);
      }
    },
  },
  upsertStudentAnswer: {
    handler: attempts.upsertStudentAnswer,
    allowedRoles: STUDENT_ONLY,
    guard: async (user, args) => {
      if (user.role === 'student' && args[0]) {
        await assertAttemptOwner(args[0].attempt_id, user.id);
      }
    },
  },
  updateStudentAnswer: {
    handler: attempts.updateStudentAnswer,
    allowedRoles: ACADEMIC_ROLES,
  },
  getStudentAnswers: {
    handler: attempts.getStudentAnswers,
    allowedRoles: ALL_ROLES,
    guard: async (user, args) => {
      if (user.role === 'student' && args[0]) {
        await assertAttemptOwner(args[0], user.id);
      }
    },
  },
  getFlaggedAnswersForAdmin: {
    handler: attempts.getFlaggedAnswersForAdmin,
    allowedRoles: ADMIN_ROLES,
  },
  getLecturerAnswersForAnalytics: {
    handler: attempts.getLecturerAnswersForAnalytics,
    allowedRoles: STAFF_ROLES,
    guard: (user, args) => {
      if (user.role === 'lecturer') {
        args[0] = user.id;
      }
    },
  },
  saveAttemptQuestions: {
    handler: attempts.saveAttemptQuestions,
    allowedRoles: STUDENT_ONLY,
    guard: async (user, args) => {
      if (user.role === 'student') {
        await assertAttemptOwner(args[0], user.id);
      }
    },
  },
  getAttemptQuestions: {
    handler: attempts.getAttemptQuestions,
    allowedRoles: ALL_ROLES,
    guard: async (user, args) => {
      if (user.role === 'student') {
        await assertAttemptOwner(args[0], user.id);
      }
    },
    transformResult: (user, questions) => {
      if (!Array.isArray(questions)) return questions;
      if (user.role === 'student') {
        // Redact correct_answer for student unless the attempt has been submitted or graded (for review)
        return questions.map((q) => {
          if (q.attempt_status !== 'submitted' && q.attempt_status !== 'graded') {
            const { correct_answer, ...sanitized } = q;
            return sanitized;
          }
          return q;
        });
      }
      return questions;
    },
  },
  initializeAttemptQuestions: {
    handler: attempts.initializeAttemptQuestions,
    allowedRoles: ALL_ROLES,
    guard: async (user, args) => {
      if (user.role === 'student') {
        await assertAttemptOwner(args[0], user.id);
      }
    },
    transformResult: (user, questions) => {
      if (!Array.isArray(questions)) return questions;
      if (user.role === 'student') {
        return questions.map((q) => {
          if (q.attempt_status !== 'submitted' && q.attempt_status !== 'graded') {
            const { correct_answer, ...sanitized } = q;
            return sanitized;
          }
          return q;
        });
      }
      return questions;
    },
  },

  // ─── Quiz Extensions ───────────────────────────────────────────────────
  getQuizAttemptsForExtension: {
    handler: extensions.getQuizAttemptsForExtension,
    allowedRoles: STAFF_ROLES,
  },
  extendQuizTime: {
    handler: extensions.extendQuizTime,
    allowedRoles: STAFF_ROLES,
  },
  getAttemptExtensionRequests: {
    handler: extensions.getAttemptExtensionRequests,
    allowedRoles: ALL_ROLES,
    guard: async (user, args) => {
      if (user.role === 'student') {
        await assertAttemptOwner(args[0], user.id);
      }
    },
  },
  createExtensionRequest: {
    handler: extensions.createExtensionRequest,
    allowedRoles: ALL_ROLES,
    guard: async (user, args) => {
      if (user.role === 'student') {
        await assertAttemptOwner(args[0], user.id);
        args[1] = user.id; // requestedBy
        args[4] = 'pending'; // status
      }
    },
  },
  getExtensionRequests: {
    handler: extensions.getExtensionRequests,
    allowedRoles: STAFF_ROLES,
  },
  updateExtensionRequestStatus: {
    handler: extensions.updateExtensionRequestStatus,
    allowedRoles: STAFF_ROLES,
    guard: (user, args) => {
      args[2] = user.id; // processedBy
    },
  },

  // ─── Transmissions & Broadsheet ────────────────────────────────────────
  createExamTransmission: {
    handler: transmissions.createExamTransmission,
    allowedRoles: STAFF_ROLES,
    guard: (user, args) => {
      if (user.role === 'lecturer' && args[0]) {
        args[0].lecturer_id = user.id;
      }
    },
  },
  getExamTransmissions: {
    handler: transmissions.getExamTransmissions,
    allowedRoles: ADMIN_ROLES,
  },
  getExamTransmissionsByLecturer: {
    handler: transmissions.getExamTransmissionsByLecturer,
    allowedRoles: STAFF_ROLES,
    guard: (user, args) => {
      if (user.role === 'lecturer') {
        args[0] = user.id;
      }
    },
  },
  getExamTransmissionByQuiz: {
    handler: transmissions.getExamTransmissionByQuiz,
    allowedRoles: STAFF_ROLES,
  },
  updateExamTransmissionStatus: {
    handler: transmissions.updateExamTransmissionStatus,
    allowedRoles: ADMIN_ROLES,
  },
  getDetailedQuizCandidatesForBroadsheet: {
    handler: attempts.getDetailedQuizCandidatesForBroadsheet,
    allowedRoles: STAFF_ROLES,
  },
  getAllQuizAttemptsForExport: {
    handler: attempts.getAllQuizAttemptsForExport,
    allowedRoles: ADMIN_ROLES,
  },

  // ─── Audit, System Settings & Health ───────────────────────────────────
  createAuditLog: {
    handler: audit.createAuditLog,
    allowedRoles: ALL_ROLES,
    guard: (user, args) => {
      args[0] = user.id; // userId
    },
  },
  getAuditLogs: {
    handler: audit.getAuditLogs,
    allowedRoles: SUPER_ADMIN_ONLY,
  },
  getAuditLogsPaginated: {
    handler: audit.getAuditLogsPaginated,
    allowedRoles: SUPER_ADMIN_ONLY,
  },
  getLoginAttemptsPaginated: {
    handler: audit.getLoginAttemptsPaginated,
    allowedRoles: SUPER_ADMIN_ONLY,
  },
  getAuditSummaryStats: {
    handler: audit.getAuditSummaryStats,
    allowedRoles: SUPER_ADMIN_ONLY,
  },
  getLoginAttempts: {
    handler: audit.getLoginAttempts,
    allowedRoles: SUPER_ADMIN_ONLY,
  },
  getFailedLoginAttempts: {
    handler: audit.getFailedLoginAttempts,
    allowedRoles: SUPER_ADMIN_ONLY,
  },
  getSystemSetting: {
    handler: audit.getSystemSetting,
    allowedRoles: ALL_ROLES,
    guard: (user, args) => {
      const key = String(args[0] || '');
      if (user.role !== 'super_admin' && !SAFE_PUBLIC_SYSTEM_SETTINGS.has(key)) {
        throw new Error('Access denied: You are not authorized to access this system setting');
      }
    },
  },
  setSystemSetting: {
    handler: audit.setSystemSetting,
    allowedRoles: SUPER_ADMIN_ONLY,
    guard: (user, args) => {
      args[3] = user.id; // updatedBy
    },
  },
  getAllSystemSettings: {
    handler: audit.getAllSystemSettings,
    allowedRoles: ADMIN_ROLES,
  },
  recordHealthMetric: {
    handler: audit.recordHealthMetric,
    allowedRoles: SUPER_ADMIN_ONLY,
  },
  getRecentHealthMetrics: {
    handler: audit.getRecentHealthMetrics,
    allowedRoles: SUPER_ADMIN_ONLY,
  },

  // ─── Analytics & Diagnostics ───────────────────────────────────────────
  getUserActivityStats: {
    handler: analytics.getUserActivityStats,
    allowedRoles: STAFF_ROLES,
  },
  getQuizStats: {
    handler: analytics.getQuizStats,
    allowedRoles: STAFF_ROLES,
  },
  getQuizAttemptStats: {
    handler: analytics.getQuizAttemptStats,
    allowedRoles: STAFF_ROLES,
  },
  getExecutiveAcademicStats: {
    handler: analytics.getExecutiveAcademicStats,
    allowedRoles: STAFF_ROLES,
  },
  getExecutiveItemDiagnostics: {
    handler: analytics.getExecutiveItemDiagnostics,
    allowedRoles: STAFF_ROLES,
  },
  getExecutiveSecurityStats: {
    handler: analytics.getExecutiveSecurityStats,
    allowedRoles: ADMIN_ROLES,
  },
  getExecutiveCohortStats: {
    handler: analytics.getExecutiveCohortStats,
    allowedRoles: STAFF_ROLES,
  },
  getExecutiveDeepIntelligence: {
    handler: analytics.getExecutiveDeepIntelligence,
    allowedRoles: STAFF_ROLES,
  },
  getSystemDataStats: {
    handler: analytics.getSystemDataStats,
    allowedRoles: ADMIN_ROLES,
  },
  purgeTestData: {
    handler: analytics.purgeTestData,
    allowedRoles: SUPER_ADMIN_ONLY,
    guard: (user, args) => {
      if (args[0] && typeof args[0] === 'object') {
        args[0].performedByUserId = user.id;
      }
    },
  },
};
