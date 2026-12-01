import bcrypt from 'bcryptjs';
import { sql } from '../db.js';
import { HttpError } from '../http.js';

export type UserRole = 'lecturer' | 'student' | 'moderator' | 'admin' | 'super_admin';

export interface ActorContext {
  id: string;
  role: string;
  email?: string;
  ipAddress?: string | null;
  userAgent?: string | null;
}

const VALID_ROLES: readonly UserRole[] = ['student', 'lecturer', 'moderator', 'admin', 'super_admin'];

/**
 * Pure server-side role-update policy check. Mirrors frontend `rolePolicy.ts`
 * so direct `/api/db` RPC calls cannot bypass UI restrictions.
 */
export function validateRoleUpdate(
  actor: ActorContext,
  target: { id: string; role: string },
  newRole: string,
  superAdminCount: number
): void {
  if (!VALID_ROLES.includes(newRole as UserRole)) {
    throw new HttpError(400, `Invalid role '${newRole}'.`);
  }
  if (actor.id === target.id) {
    throw new HttpError(403, 'Security restriction: You cannot modify your own role.');
  }
  if (target.role === 'super_admin' && newRole !== 'super_admin') {
    throw new HttpError(403, 'Protected account: Super Admin accounts cannot be demoted.');
  }
  if (target.role === 'super_admin' && newRole !== 'super_admin' && superAdminCount <= 1) {
    throw new HttpError(403, 'System integrity violation: Cannot demote the last remaining Super Admin.');
  }
  if (newRole === 'super_admin' && actor.role !== 'super_admin') {
    throw new HttpError(403, 'Privilege restriction: Only a Super Admin can promote a user to Super Admin.');
  }
}

/**
 * Pure server-side user-deletion policy check.
 */
export function validateUserDeletion(
  actor: ActorContext,
  target: { id: string; role: string }
): void {
  if (actor.id === target.id) {
    throw new HttpError(403, 'Security restriction: You cannot delete your own account.');
  }
  if (target.role === 'super_admin') {
    throw new HttpError(403, 'Protected account: Super Admin accounts cannot be deleted.');
  }
  if (actor.role === 'admin' && target.role !== 'student') {
    throw new HttpError(403, 'Privilege restriction: Academic Officers can only delete student accounts.');
  }
  if (actor.role !== 'super_admin' && actor.role !== 'admin') {
    throw new HttpError(403, 'Privilege restriction: Only Admin or Super Admin can delete user accounts.');
  }
}

/**
 * Pure server-side password-reset policy check for Admin and Super Admin actors.
 */
export function validatePasswordReset(
  actor: ActorContext,
  target: { id: string; role: string }
): void {
  if (actor.role !== 'admin' && actor.role !== 'super_admin') {
    throw new HttpError(403, 'Privilege restriction: Only Admin or Super Admin can reset user passwords.');
  }
  if (target.role === 'super_admin' && actor.id !== target.id) {
    throw new HttpError(403, 'Protected account: Super Admin passwords cannot be reset by another user.');
  }
  if (actor.role === 'admin' && (target.role === 'admin' || target.role === 'super_admin') && actor.id !== target.id) {
    throw new HttpError(403, 'Privilege restriction: Academic Officers can only reset passwords for students, lecturers, and moderators.');
  }
}

async function recordUserAuditLog(
  actorId: string,
  action: string,
  entityId: string,
  details: Record<string, any>,
  ipAddress?: string | null,
  userAgent?: string | null
) {
  try {
    await sql`
      INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details, ip_address, user_agent)
      VALUES (${actorId}, ${action}, 'user', ${entityId}, ${JSON.stringify(details)}, ${ipAddress || null}, ${userAgent || null})
    `;
  } catch (auditErr) {
    console.warn(`Failed to record audit log (${action}):`, auditErr);
  }
}

export async function getProfile(id: string) {
  try {
    const result = await sql`
      SELECT id, email, name, index_number, role, created_at, updated_at 
      FROM profiles 
      WHERE id = ${id}
    `;
    return result[0] || null;
  } catch (error) {
    console.error('Error in getProfile:', error);
    return null;
  }
}

export async function getProfiles() {
  return await sql`
    SELECT id, email, name, index_number, role, created_at, updated_at 
    FROM profiles 
    ORDER BY created_at DESC
  `;
}

export async function getProfilesByIds(ids: string[]) {
  if (!ids || ids.length === 0) return [];
  try {
    const all = await getProfiles();
    const idSet = new Set(ids);
    return all.filter((p: any) => idSet.has(p.id));
  } catch (error) {
    console.error('Error in getProfilesByIds:', error);
    return [];
  }
}

export async function createProfile(id: string, name: string, role: 'lecturer' | 'student') {
  const result = await sql`
    INSERT INTO profiles (id, name, role)
    VALUES (${id}, ${name}, ${role})
    RETURNING id, name, role, email, created_at
  `;
  return result[0];
}

export async function getUsersByRole(role: string) {
  return await sql`
    SELECT id, name, email, index_number, role, created_at
    FROM profiles
    WHERE role = ${role}
    ORDER BY created_at DESC
  `;
}

export async function getAllUsers() {
  return await sql`
    SELECT id, name, email, index_number, role, created_at
    FROM profiles
    ORDER BY created_at DESC
    LIMIT 1000
  `;
}

export async function updateUserRole(
  userId: string,
  newRole: UserRole,
  actor?: ActorContext
) {
  const existing = await sql`
    SELECT id, name, email, role
    FROM profiles
    WHERE id = ${userId}
    LIMIT 1
  `;
  const target = existing[0];
  if (!target) {
    throw new HttpError(404, 'User not found');
  }

  if (actor) {
    const countRows = await sql`
      SELECT COUNT(*)::int AS count
      FROM profiles
      WHERE role = 'super_admin'
    `;
    const superAdminCount = Number(countRows[0]?.count || 0);
    validateRoleUpdate(actor, target, newRole, superAdminCount);
  }

  const updated = await sql`
    UPDATE profiles
    SET role = ${newRole}, updated_at = NOW()
    WHERE id = ${userId}
    RETURNING id, name, email, role
  `;

  if (actor?.id && target.role !== newRole) {
    await recordUserAuditLog(
      actor.id,
      'USER_ROLE_CHANGED',
      userId,
      {
        targetUserName: target.name,
        targetUserEmail: target.email,
        previousRole: target.role,
        newRole,
        modifiedBy: actor.email || actor.id,
      },
      actor.ipAddress,
      actor.userAgent
    );
  }

  return updated;
}

async function ensureQuizAttemptSnapshotSchema() {
  try {
    await sql`
      ALTER TABLE quiz_attempts
      ADD COLUMN IF NOT EXISTS student_name_snapshot text,
      ADD COLUMN IF NOT EXISTS student_email_snapshot text,
      ADD COLUMN IF NOT EXISTS student_index_snapshot text
    `;
    await sql`
      ALTER TABLE quiz_attempts
      ALTER COLUMN student_id DROP NOT NULL
    `;
    await sql`
      DO $$
      DECLARE
        fk_name text;
      BEGIN
        FOR fk_name IN
          SELECT tc.constraint_name
          FROM information_schema.table_constraints tc
          JOIN information_schema.key_column_usage kcu
            ON tc.constraint_name = kcu.constraint_name
           AND tc.table_schema = kcu.table_schema
          WHERE tc.table_name = 'quiz_attempts'
            AND tc.constraint_type = 'FOREIGN KEY'
            AND kcu.column_name = 'student_id'
        LOOP
          EXECUTE format('ALTER TABLE quiz_attempts DROP CONSTRAINT IF EXISTS %I', fk_name);
        END LOOP;
      END $$;
    `;
    await sql`
      ALTER TABLE quiz_attempts
      ADD CONSTRAINT quiz_attempts_student_id_fkey
      FOREIGN KEY (student_id) REFERENCES profiles(id) ON DELETE SET NULL
    `;
  } catch {
    // Non-fatal if already altered or in disconnected unit test
  }
}

async function cleanupUserDependencies(
  userIds: string[],
  options: { preserveCompletedSubmissions?: boolean } = {}
) {
  if (!userIds || userIds.length === 0) return;
  const preserveSubmissions = options.preserveCompletedSubmissions !== false;

  // 1. Preserve historical audit logs while unlinking the foreign key
  try {
    await sql`
      UPDATE audit_logs
      SET user_id = NULL
      WHERE user_id = ANY(${userIds}::uuid[])
    `;
  } catch (e) {
    console.warn('Note unlinking audit_logs.user_id:', e);
  }

  // 2. Unlink system_settings updated_by if applicable
  try {
    await sql`
      UPDATE system_settings
      SET updated_by = NULL
      WHERE updated_by = ANY(${userIds}::uuid[])
    `;
  } catch {
    // Ignore if table/column does not exist
  }

  // 3. Delete password reset tokens
  try {
    await sql`
      DELETE FROM password_reset_tokens
      WHERE user_id = ANY(${userIds}::uuid[])
    `;
  } catch {
    // Ignore if column/table not present
  }

  // 4. Delete extension requests made by or processed for these users' attempts
  try {
    await sql`
      DELETE FROM extension_requests
      WHERE requested_by = ANY(${userIds}::uuid[])
         OR attempt_id IN (
           SELECT id FROM quiz_attempts WHERE student_id = ANY(${userIds}::uuid[])
         )
    `;
    await sql`
      UPDATE extension_requests
      SET processed_by = NULL
      WHERE processed_by = ANY(${userIds}::uuid[])
    `;
  } catch (e) {
    console.warn('Note cleaning extension_requests:', e);
  }

  // 5. Remove cohort session student assignments
  try {
    await sql`
      DELETE FROM quiz_session_students
      WHERE student_id = ANY(${userIds}::uuid[])
    `;
  } catch (e) {
    console.warn('Note cleaning quiz_session_students:', e);
  }

  // 6. Preserve completed/submitted/graded quiz attempts (snapshotting student name/email/index)
  // while cleaning up abandoned in_progress attempts so lecturers never lose historical submissions!
  if (preserveSubmissions) {
    await ensureQuizAttemptSnapshotSchema();
    try {
      await sql`
        UPDATE quiz_attempts qa
        SET
          student_name_snapshot = COALESCE(qa.student_name_snapshot, p.name),
          student_email_snapshot = COALESCE(qa.student_email_snapshot, p.email),
          student_index_snapshot = COALESCE(qa.student_index_snapshot, p.index_number),
          student_id = NULL
        FROM profiles p
        WHERE qa.student_id = p.id
          AND qa.student_id = ANY(${userIds}::uuid[])
          AND (qa.status IN ('submitted', 'graded', 'expired') OR qa.score IS NOT NULL)
      `;
    } catch (e) {
      console.warn('Note snapshotting completed quiz_attempts before user deletion:', e);
    }
  }

  // Delete remaining unsubmitted (in_progress) attempts for these users
  try {
    await sql`
      DELETE FROM student_answers
      WHERE attempt_id IN (
        SELECT id FROM quiz_attempts WHERE student_id = ANY(${userIds}::uuid[])
      )
    `;
  } catch (e) {
    console.warn('Note cleaning student_answers:', e);
  }

  try {
    await sql`
      DELETE FROM quiz_attempt_questions
      WHERE attempt_id IN (
        SELECT id FROM quiz_attempts WHERE student_id = ANY(${userIds}::uuid[])
      )
    `;
  } catch (e) {
    console.warn('Note cleaning quiz_attempt_questions:', e);
  }

  try {
    await sql`
      DELETE FROM quiz_attempts
      WHERE student_id = ANY(${userIds}::uuid[])
    `;
  } catch (e) {
    console.warn('Note cleaning quiz_attempts:', e);
  }

  // 7. Clean question bank access requests if any
  try {
    await sql`
      DELETE FROM question_bank_access_requests
      WHERE requester_id = ANY(${userIds}::uuid[])
    `;
  } catch {
    // Ignore if table not present
  }
}

export async function deleteUser(userId: string, actor?: ActorContext) {
  const existing = await sql`
    SELECT id, name, email, index_number, role
    FROM profiles
    WHERE id = ${userId}
    LIMIT 1
  `;
  const target = existing[0];
  if (!target) {
    throw new HttpError(404, 'User not found');
  }

  if (actor) {
    validateUserDeletion(actor, target);
  }

  await cleanupUserDependencies([userId]);

  const deleted = await sql`
    DELETE FROM profiles
    WHERE id = ${userId}
    RETURNING id
  `;

  if (actor?.id) {
    await recordUserAuditLog(
      actor.id,
      'USER_DELETED',
      userId,
      {
        deletedUserName: target.name,
        deletedUserEmail: target.email,
        deletedUserIndexNumber: target.index_number || null,
        deletedUserRole: target.role,
        deletedBy: actor.email || actor.id,
      },
      actor.ipAddress,
      actor.userAgent
    );
  }

  return deleted;
}

export async function bulkDeleteUsers(userIds: string[], actor?: ActorContext) {
  if (!Array.isArray(userIds) || userIds.length === 0) {
    throw new HttpError(400, 'Please select at least one user to delete.');
  }

  const uniqueIds = Array.from(new Set(userIds.filter((id) => typeof id === 'string' && id.trim())));
  if (uniqueIds.length === 0) {
    throw new HttpError(400, 'No valid user IDs provided.');
  }

  const targets = await sql`
    SELECT id, name, email, index_number, role
    FROM profiles
    WHERE id = ANY(${uniqueIds}::uuid[])
  `;

  if (targets.length === 0) {
    throw new HttpError(404, 'No matching users found to delete.');
  }

  if (actor) {
    for (const target of targets) {
      validateUserDeletion(actor, target);
    }
  }

  const validIds = targets.map((t: any) => t.id);
  await cleanupUserDependencies(validIds);

  const deleted = await sql`
    DELETE FROM profiles
    WHERE id = ANY(${validIds}::uuid[])
    RETURNING id, name, email, index_number, role
  `;

  if (actor?.id) {
    await recordUserAuditLog(
      actor.id,
      'BULK_USERS_DELETED',
      `${deleted.length}_users`,
      {
        deletedCount: deleted.length,
        deletedUsers: deleted.slice(0, 30).map((u: any) => ({
          id: u.id,
          name: u.name,
          email: u.email,
          index_number: u.index_number || null,
          role: u.role,
        })),
        deletedBy: actor.email || actor.id,
      },
      actor.ipAddress,
      actor.userAgent
    );
  }

  return {
    deletedCount: deleted.length,
    deletedIds: deleted.map((d: any) => d.id),
  };
}

export async function createUserByAdmin(
  payload: {
    name: string;
    email: string;
    role: UserRole;
    password: string;
    indexNumber?: string;
  },
  actor?: ActorContext
) {
  const cleanName = typeof payload?.name === 'string' ? payload.name.trim() : '';
  const cleanEmail = typeof payload?.email === 'string' ? payload.email.trim().toLowerCase() : '';
  const role = payload?.role;
  const password = typeof payload?.password === 'string' ? payload.password : '';
  const cleanIndex =
    typeof payload?.indexNumber === 'string' && payload.indexNumber.trim()
      ? payload.indexNumber.trim()
      : null;

  if (!cleanName) throw new HttpError(400, 'Full name is required.');
  if (!cleanEmail || !cleanEmail.includes('@')) throw new HttpError(400, 'Valid email is required.');
  if (!VALID_ROLES.includes(role)) throw new HttpError(400, `Invalid role '${role}'.`);
  if (password.length < 8) throw new HttpError(400, 'Temporary password must be at least 8 characters.');
  if (role === 'super_admin' && actor && actor.role !== 'super_admin') {
    throw new HttpError(403, 'Only a Super Admin can create a Super Admin account.');
  }

  if (role === 'student' && cleanIndex) {
    const collisions = await sql`
      SELECT email, index_number
      FROM profiles
      WHERE LOWER(email) = ${cleanEmail}
         OR LOWER(index_number) = LOWER(${cleanIndex})
      LIMIT 1
    `;
    if (collisions.length > 0) {
      const hit = collisions[0];
      if (typeof hit.email === 'string' && hit.email.toLowerCase() === cleanEmail) {
        throw new HttpError(409, 'A user with this email already exists.');
      }
      throw new HttpError(409, 'A student with this index number already exists.');
    }
  } else {
    const existing = await sql`
      SELECT id FROM profiles WHERE LOWER(email) = ${cleanEmail} LIMIT 1
    `;
    if (existing.length > 0) {
      throw new HttpError(409, 'A user with this email already exists.');
    }
  }

  const passwordHash = await bcrypt.hash(password, 10);
  let inserted;
  try {
    inserted = await sql`
      INSERT INTO profiles (email, password_hash, password_algo, name, index_number, role)
      VALUES (${cleanEmail}, ${passwordHash}, 'bcrypt', ${cleanName}, ${cleanIndex}, ${role})
      RETURNING id, email, name, index_number, role, created_at
    `;
  } catch {
    inserted = await sql`
      INSERT INTO profiles (email, password_hash, name, role)
      VALUES (${cleanEmail}, ${passwordHash}, ${cleanName}, ${role})
      RETURNING id, email, name, role, created_at
    `;
  }

  const created = inserted[0];
  if (actor?.id && created?.id) {
    await recordUserAuditLog(
      actor.id,
      'USER_CREATED_BY_ADMIN',
      created.id,
      {
        createdUserName: created.name,
        createdUserEmail: created.email,
        createdUserRole: created.role,
        createdBy: actor.email || actor.id,
      },
      actor.ipAddress,
      actor.userAgent
    );
  }

  return created;
}

export async function adminResetUserPassword(
  userId: string,
  newPassword: string,
  actor?: ActorContext
) {
  if (!userId || typeof userId !== 'string') {
    throw new HttpError(400, 'Target user ID is required.');
  }
  const cleanPassword = typeof newPassword === 'string' ? newPassword.trim() : '';
  if (cleanPassword.length < 6) {
    throw new HttpError(400, 'New password must be at least 6 characters.');
  }

  const existing = await sql`
    SELECT id, name, email, index_number, role
    FROM profiles
    WHERE id = ${userId}
    LIMIT 1
  `;
  const target = existing[0];
  if (!target) {
    throw new HttpError(404, 'User not found.');
  }

  if (actor) {
    validatePasswordReset(actor, target);
  }

  const passwordHash = await bcrypt.hash(cleanPassword, 10);
  try {
    await sql`
      UPDATE profiles
      SET password_hash = ${passwordHash},
          password_algo = 'bcrypt',
          updated_at = NOW()
      WHERE id = ${userId}
    `;
  } catch {
    await sql`
      UPDATE profiles
      SET password_hash = ${passwordHash},
          updated_at = NOW()
      WHERE id = ${userId}
    `;
  }

  try {
    await sql`
      DELETE FROM password_reset_tokens
      WHERE user_id = ${userId}
    `;
  } catch {
    // Ignore if password_reset_tokens table is not present
  }

  if (actor?.id) {
    await recordUserAuditLog(
      actor.id,
      'USER_PASSWORD_RESET_BY_ADMIN',
      userId,
      {
        targetUserName: target.name,
        targetUserEmail: target.email,
        targetUserIndexNumber: target.index_number || null,
        targetUserRole: target.role,
        resetBy: actor.email || actor.id,
        resetByRole: actor.role,
      },
      actor.ipAddress,
      actor.userAgent
    );
  }

  return {
    id: target.id,
    name: target.name,
    email: target.email,
    index_number: target.index_number || null,
    role: target.role,
  };
}

export async function getUserRoleStats() {
  const rows = await sql`
    SELECT
      COUNT(*)::int AS total,
      COUNT(*) FILTER (WHERE role = 'student')::int AS students,
      COUNT(*) FILTER (WHERE role = 'lecturer')::int AS lecturers,
      COUNT(*) FILTER (WHERE role IN ('moderator', 'admin', 'super_admin'))::int AS staff,
      COUNT(*) FILTER (WHERE role = 'moderator')::int AS moderators,
      COUNT(*) FILTER (WHERE role = 'admin')::int AS admins,
      COUNT(*) FILTER (WHERE role = 'super_admin')::int AS super_admins
    FROM profiles
  `;
  return (
    rows[0] || {
      total: 0,
      students: 0,
      lecturers: 0,
      staff: 0,
      moderators: 0,
      admins: 0,
      super_admins: 0,
    }
  );
}

export async function getUsersPaginated(options: {
  page?: number;
  pageSize?: number;
  tab?: 'all' | 'students' | 'lecturers' | 'staff';
  role?: string;
  search?: string;
  duplicatesOnly?: boolean;
  joinYear?: number | string | null;
} = {}) {
  const page = Math.max(1, Math.floor(Number(options.page) || 1));
  const pageSize = Math.min(200, Math.max(1, Math.floor(Number(options.pageSize) || 10)));
  const offset = (page - 1) * pageSize;
  const tab = options.tab || 'all';
  const roleFilter = options.role && options.role !== 'all' ? options.role : null;
  const duplicatesOnly = Boolean(options.duplicatesOnly);
  const parsedYear =
    options.joinYear && options.joinYear !== 'all'
      ? parseInt(String(options.joinYear), 10)
      : NaN;
  const joinYearFilter = Number.isFinite(parsedYear) && parsedYear >= 2000 && parsedYear <= 2100
    ? parsedYear
    : null;
  const search = typeof options.search === 'string' && options.search.trim()
    ? `%${options.search.trim().toLowerCase()}%`
    : null;

  const rows = await sql`
    WITH user_metrics AS (
      SELECT
        p.id,
        p.name,
        p.email,
        p.index_number,
        p.role,
        p.created_at,
        COALESCE(att.attempts_count, 0)::int AS attempts_count,
        COALESCE(att.completed_attempts_count, 0)::int AS completed_attempts_count,
        COUNT(*) FILTER (
          WHERE p.name IS NOT NULL AND TRIM(p.name) <> ''
        ) OVER (
          PARTITION BY p.role, LOWER(REGEXP_REPLACE(TRIM(COALESCE(p.name, '')), '\s+', ' ', 'g'))
        )::int AS same_name_count,
        CASE
          WHEN p.index_number IS NOT NULL AND TRIM(p.index_number) <> '' THEN
            COUNT(*) OVER (
              PARTITION BY LOWER(REGEXP_REPLACE(TRIM(p.index_number), '[^a-zA-Z0-9]', '', 'g'))
            )::int
          ELSE 1
        END AS same_index_count
      FROM profiles p
      LEFT JOIN (
        SELECT
          student_id,
          COUNT(*)::int AS attempts_count,
          COUNT(*) FILTER (WHERE status IN ('submitted', 'graded'))::int AS completed_attempts_count
        FROM quiz_attempts
        GROUP BY student_id
      ) att ON att.student_id = p.id
    ),
    flagged AS (
      SELECT
        *,
        (same_name_count > 1 OR same_index_count > 1) AS is_duplicate,
        GREATEST(same_name_count, same_index_count)::int AS duplicate_count
      FROM user_metrics
    )
    SELECT
      id,
      name,
      email,
      index_number,
      role,
      created_at,
      attempts_count,
      completed_attempts_count,
      is_duplicate,
      duplicate_count,
      COUNT(*) OVER()::int AS total_count,
      COUNT(*) FILTER (WHERE is_duplicate = true) OVER()::int AS duplicate_total_count
    FROM flagged
    WHERE
      (${tab} = 'all'
        OR (${tab} = 'students' AND role = 'student')
        OR (${tab} = 'lecturers' AND role = 'lecturer')
        OR (${tab} = 'staff' AND role IN ('moderator', 'admin', 'super_admin')))
      AND (${roleFilter}::text IS NULL OR role = ${roleFilter})
      AND (${joinYearFilter}::int IS NULL OR EXTRACT(YEAR FROM created_at)::int = ${joinYearFilter})
      AND (${duplicatesOnly} = false OR is_duplicate = true)
      AND (${search}::text IS NULL
        OR LOWER(COALESCE(name, '')) LIKE ${search}
        OR LOWER(COALESCE(email, '')) LIKE ${search}
        OR LOWER(COALESCE(index_number, '')) LIKE ${search})
    ORDER BY
      CASE WHEN ${duplicatesOnly} = true THEN LOWER(REGEXP_REPLACE(TRIM(COALESCE(name, '')), '\s+', ' ', 'g')) ELSE '' END ASC,
      CASE WHEN ${duplicatesOnly} = true THEN completed_attempts_count ELSE 0 END DESC,
      created_at DESC
    LIMIT ${pageSize} OFFSET ${offset}
  `;

  const total = rows.length > 0 ? Number(rows[0].total_count || 0) : 0;
  const duplicateTotal = rows.length > 0 ? Number(rows[0].duplicate_total_count || 0) : 0;
  const users = rows.map(({ total_count: _tc, duplicate_total_count: _dtc, ...rest }: any) => rest);
  return { users, total, duplicateTotal, page, pageSize };
}

export interface InstitutionalImpactCohortEntry {
  id: string;
  label: string;
  archivedAt: string;
  rawStudentsCount: number;
  uniqueStudentsCount: number;
  studentsCountAdded: number;
  attemptsCount: number;
  answersCount: number;
  archivedBy?: string;
}

export interface InstitutionalImpactLedger {
  activeStudents: number;
  activeUniqueStudents: number;
  activeAttempts: number;
  activeAnswers: number;
  archivedStudents: number;
  archivedUniqueStudents: number;
  archivedAttempts: number;
  archivedAnswers: number;
  lifetimeStudentsServed: number;
  lifetimeUniqueStudentsServed: number;
  lifetimeExamsDelivered: number;
  lifetimeAnswersGraded: number;
  cohortsCompleted: number;
  cohortHistory: InstitutionalImpactCohortEntry[];
}

const IMPACT_LEDGER_KEY = 'institutional_impact_ledger';

export async function getInstitutionalImpactLedger(): Promise<InstitutionalImpactLedger> {
  const [liveCounts, settingRows] = await Promise.all([
    sql`
      SELECT
        (SELECT COUNT(*)::int FROM profiles WHERE role = 'student') AS active_students,
        (
          SELECT COUNT(DISTINCT COALESCE(
            NULLIF(LOWER(REGEXP_REPLACE(TRIM(index_number), '[^a-zA-Z0-9]', '', 'g')), ''),
            LOWER(REGEXP_REPLACE(TRIM(name), '\s+', ' ', 'g'))
          ))::int
          FROM profiles
          WHERE role = 'student'
        ) AS active_unique_students,
        (SELECT COUNT(*)::int FROM quiz_attempts) AS active_attempts,
        (SELECT COUNT(*)::int FROM student_answers) AS active_answers
    `,
    sql`
      SELECT setting_value
      FROM system_settings
      WHERE setting_key = ${IMPACT_LEDGER_KEY}
      LIMIT 1
    `.catch(() => []),
  ]);

  const live = liveCounts[0] || {};
  const activeStudents = Number(live.active_students || 0);
  const activeUniqueStudents = Number(live.active_unique_students || 0);
  const activeAttempts = Number(live.active_attempts || 0);
  const activeAnswers = Number(live.active_answers || 0);

  let saved: any = {};
  const rawVal = settingRows[0]?.setting_value;
  if (rawVal) {
    if (typeof rawVal === 'object') {
      saved = rawVal;
    } else if (typeof rawVal === 'string') {
      try {
        saved = JSON.parse(rawVal);
      } catch {
        saved = {};
      }
    }
  }

  const archivedStudents = Number(saved.archivedStudents || 0);
  const archivedUniqueStudents = Number(saved.archivedUniqueStudents || archivedStudents);
  const archivedAttempts = Number(saved.archivedAttempts || 0);
  const archivedAnswers = Number(saved.archivedAnswers || 0);
  const cohortHistory: InstitutionalImpactCohortEntry[] = Array.isArray(saved.cohortHistory)
    ? saved.cohortHistory
    : [];
  const cohortsCompleted = Number(saved.cohortsCompleted || cohortHistory.length || 0);

  return {
    activeStudents,
    activeUniqueStudents,
    activeAttempts,
    activeAnswers,
    archivedStudents,
    archivedUniqueStudents,
    archivedAttempts,
    archivedAnswers,
    lifetimeStudentsServed: archivedStudents + activeStudents,
    lifetimeUniqueStudentsServed: archivedUniqueStudents + activeUniqueStudents,
    lifetimeExamsDelivered: archivedAttempts + activeAttempts,
    lifetimeAnswersGraded: archivedAnswers + activeAnswers,
    cohortsCompleted,
    cohortHistory,
  };
}

export interface StudentEnrollmentYearRow {
  year: number;
  activeStudents: number;
  uniqueActiveStudents: number;
  graduatedStudents: number;
}

export async function getStudentEnrollmentByYear(): Promise<{
  byYear: StudentEnrollmentYearRow[];
  availableYears: number[];
}> {
  const [activeRows, ledger] = await Promise.all([
    sql`
      SELECT
        EXTRACT(YEAR FROM created_at)::int AS year,
        COUNT(*)::int AS active_students,
        COUNT(DISTINCT COALESCE(
          NULLIF(LOWER(REGEXP_REPLACE(TRIM(index_number), '[^a-zA-Z0-9]', '', 'g')), ''),
          LOWER(REGEXP_REPLACE(TRIM(name), '\s+', ' ', 'g'))
        ))::int AS unique_active_students
      FROM profiles
      WHERE role = 'student' AND created_at IS NOT NULL
      GROUP BY EXTRACT(YEAR FROM created_at)::int
      ORDER BY year DESC
    `,
    getInstitutionalImpactLedger().catch(() => null),
  ]);

  const yearMap = new Map<number, StudentEnrollmentYearRow>();

  for (const r of (activeRows as any[]) || []) {
    const yr = Number(r.year);
    if (!Number.isFinite(yr)) continue;
    yearMap.set(yr, {
      year: yr,
      activeStudents: Number(r.active_students || 0),
      uniqueActiveStudents: Number(r.unique_active_students || 0),
      graduatedStudents: 0,
    });
  }

  if (ledger && Array.isArray(ledger.cohortHistory)) {
    for (const c of ledger.cohortHistory) {
      const archivedYear = c.archivedAt ? new Date(c.archivedAt).getFullYear() : NaN;
      const labelMatch = String(c.label || '').match(/\b(20\d{2})\b/);
      const yr = Number.isFinite(archivedYear)
        ? archivedYear
        : labelMatch
          ? parseInt(labelMatch[1], 10)
          : new Date().getFullYear();

      const existing = yearMap.get(yr) || {
        year: yr,
        activeStudents: 0,
        uniqueActiveStudents: 0,
        graduatedStudents: 0,
      };
      existing.graduatedStudents += Number(c.studentsCountAdded || c.rawStudentsCount || 0);
      yearMap.set(yr, existing);
    }
  }

  const byYear = Array.from(yearMap.values()).sort((a, b) => b.year - a.year);
  return {
    byYear,
    availableYears: byYear.map((row) => row.year),
  };
}

export async function archiveAndDeleteAllStudents(
  options: {
    cohortLabel?: string;
    saveToLifetimeLedger?: boolean;
    useUniqueCount?: boolean;
  } = {},
  actor?: ActorContext
) {
  if (actor && actor.role !== 'super_admin') {
    throw new HttpError(403, 'Privilege restriction: Only a Super Admin can reset the entire student roster.');
  }

  const currentLedger = await getInstitutionalImpactLedger();
  const studentRows = await sql`
    SELECT id, name, email, index_number
    FROM profiles
    WHERE role = 'student'
  `;

  if (studentRows.length === 0) {
    return {
      deletedCount: 0,
      addedToLifetimeCount: 0,
      ledger: currentLedger,
    };
  }

  const allStudentIds = studentRows.map((s: any) => s.id);
  const rawStudentsCount = studentRows.length;
  const uniqueStudentsCount = currentLedger.activeUniqueStudents || rawStudentsCount;
  const saveToLedger = options.saveToLifetimeLedger !== false;
  const useUnique = options.useUniqueCount !== false;
  const studentsToAdd = saveToLedger ? (useUnique ? uniqueStudentsCount : rawStudentsCount) : 0;

  if (saveToLedger) {
    const newCohortEntry: InstitutionalImpactCohortEntry = {
      id: `cohort_${Date.now()}`,
      label:
        (options.cohortLabel && options.cohortLabel.trim()) ||
        `Graduated Cohort (${new Date().toLocaleDateString()})`,
      archivedAt: new Date().toISOString(),
      rawStudentsCount,
      uniqueStudentsCount,
      studentsCountAdded: studentsToAdd,
      attemptsCount: currentLedger.activeAttempts,
      answersCount: currentLedger.activeAnswers,
      archivedBy: actor?.email || actor?.id || 'Super Admin',
    };

    const updatedLedgerPayload = {
      archivedStudents: currentLedger.archivedStudents + studentsToAdd,
      archivedUniqueStudents: currentLedger.archivedUniqueStudents + uniqueStudentsCount,
      archivedAttempts: currentLedger.archivedAttempts + currentLedger.activeAttempts,
      archivedAnswers: currentLedger.archivedAnswers + currentLedger.activeAnswers,
      cohortsCompleted: currentLedger.cohortsCompleted + 1,
      cohortHistory: [newCohortEntry, ...currentLedger.cohortHistory].slice(0, 50),
    };

    try {
      await sql`
        INSERT INTO system_settings (setting_key, setting_value, description, updated_by)
        VALUES (
          ${IMPACT_LEDGER_KEY},
          ${JSON.stringify(updatedLedgerPayload)},
          'Permanent cumulative institutional impact & traction ledger across all cohorts',
          ${actor?.id || null}
        )
        ON CONFLICT (setting_key)
        DO UPDATE SET
          setting_value = ${JSON.stringify(updatedLedgerPayload)},
          updated_by = ${actor?.id || null},
          updated_at = NOW()
      `;
    } catch (e) {
      console.warn('Note saving institutional_impact_ledger:', e);
    }
  }

  // Safely clean all dependent foreign keys and delete all student profiles
  await cleanupUserDependencies(allStudentIds);

  const deleted = await sql`
    DELETE FROM profiles
    WHERE role = 'student'
    RETURNING id
  `;

  if (actor?.id) {
    await recordUserAuditLog(
      actor.id,
      'STUDENT_ROSTER_GRADUATED_AND_CLEARED',
      'all_students',
      {
        deletedStudentAccounts: deleted.length,
        uniqueStudentsCount,
        savedToLifetimeLedger: saveToLedger,
        studentsAddedToLifetimeCounter: studentsToAdd,
        cohortLabel: options.cohortLabel || 'Graduated Cohort',
        clearedBy: actor.email || actor.id,
      },
      actor.ipAddress,
      actor.userAgent
    );
  }

  const updatedLedger = await getInstitutionalImpactLedger();

  return {
    deletedCount: deleted.length,
    addedToLifetimeCount: studentsToAdd,
    ledger: updatedLedger,
  };
}
