import { jsonHandler, HttpError, readJsonBody } from '../../http.js';
import { requireUser } from '../../session.js';
import { sql } from '../../db.js';
import { computeBridgedExtensionMinutes } from '../../queries/extensions.js';
import type { ApiRequest, ApiResponse } from '../../types.js';

function extractSettingString(raw: any): string | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed) return null;
    // Unwrap JSON-encoded string values if stored as `"1234"`
    if (trimmed.startsWith('"') && trimmed.endsWith('"')) {
      try {
        const parsed = JSON.parse(trimmed);
        return typeof parsed === 'string' && parsed.trim() ? parsed.trim() : trimmed;
      } catch {
        return trimmed;
      }
    }
    return trimmed;
  }
  if (typeof raw === 'number') return String(raw);
  if (typeof raw === 'object' && typeof raw.pin === 'string') return raw.pin.trim() || null;
  if (typeof raw === 'object' && typeof raw.value === 'string') return raw.value.trim() || null;
  return null;
}

export default jsonHandler(async (req: ApiRequest, _res: ApiResponse) => {
  if (req.method !== 'POST') {
    throw new HttpError(405, 'Method not allowed. Use POST.');
  }

  const user = await requireUser(req);
  const body = await readJsonBody(req);
  const {
    attempt_id,
    pin,
    compensation_minutes = 0,
    reason = 'Technical Interruption',
  } = body || {};

  if (!attempt_id || !pin) {
    throw new HttpError(400, 'Missing attempt_id or pin');
  }

  // 1. Fetch attempt directly (no fan-out joins across other quizzes' sessions)
  const rows = await sql`
    SELECT 
      qa.*, 
      q.id as quiz_id,
      q.duration_minutes,
      CURRENT_TIMESTAMP as current_db_time
    FROM quiz_attempts qa
    JOIN quizzes q ON qa.quiz_id = q.id
    WHERE qa.id = ${attempt_id}
    LIMIT 1
  `;

  if (rows.length === 0) {
    throw new HttpError(404, 'Attempt not found');
  }

  const attempt = rows[0] as any;
  if (user.role === 'student' && attempt.student_id !== user.id) {
    throw new HttpError(403, 'Access denied: attempt does not belong to you');
  }

  // 2. Validate PIN: Match any session PIN for this quiz OR master override PIN in system_settings
  const cleanPin = String(pin).trim();
  const normalizedCleanPin = cleanPin.toUpperCase();

  const [quizSessionPins, masterPinRows] = await Promise.all([
    sql`
      SELECT id, access_pin
      FROM quiz_sessions
      WHERE quiz_id = ${attempt.quiz_id}
        AND access_pin IS NOT NULL
        AND TRIM(access_pin) <> ''
    `,
    sql`
      SELECT setting_value
      FROM system_settings
      WHERE setting_key = 'proctor_master_pin'
      LIMIT 1
    `.catch(() => []),
  ]);

  const matchedSession = (quizSessionPins as any[]).find(
    (s) => String(s.access_pin || '').trim().toUpperCase() === normalizedCleanPin
  );

  const masterPin =
    extractSettingString((masterPinRows as any[])?.[0]?.setting_value) ||
    (process.env.PROCTOR_MASTER_PIN ? process.env.PROCTOR_MASTER_PIN.trim() : null);

  const isValidPin =
    Boolean(matchedSession) ||
    Boolean(masterPin && masterPin.toUpperCase() === normalizedCleanPin);

  if (!isValidPin) {
    throw new HttpError(
      401,
      'Invalid Invigilator Authorization PIN. Please enter the active Session Access PIN for this exam.'
    );
  }

  // 3. Apply compensation minutes (bridging any expired clock deficit so the exam doesn't immediately re-expire)
  const comp = Math.min(30, Math.max(0, Math.floor(Number(compensation_minutes) || 0)));

  const serverNowMs = attempt.current_db_time
    ? new Date(attempt.current_db_time).getTime()
    : Date.now();
  const startedAtMs = attempt.started_at ? new Date(attempt.started_at).getTime() : serverNowMs;
  const elapsedMinutes = Math.max(0, Math.ceil((serverNowMs - startedAtMs) / (60 * 1000)));

  const newTimeRemaining =
    comp > 0
      ? computeBridgedExtensionMinutes({
          durationMinutes: Number(attempt.duration_minutes) || 0,
          currentExtensionMinutes: Number(attempt.time_remaining) || 0,
          elapsedMinutes,
          addedMinutes: comp,
        })
      : Number(attempt.time_remaining || 0);

  const [updated] = await sql`
    UPDATE quiz_attempts
    SET
      status = 'in_progress',
      submitted_at = NULL,
      graded_at = NULL,
      time_remaining = ${newTimeRemaining},
      extensions_applied = COALESCE(extensions_applied, 0) + (CASE WHEN ${comp} > 0 THEN 1 ELSE 0 END),
      last_activity = NOW()
    WHERE id = ${attempt_id}
    RETURNING *
  `;

  // 4. Log to extension_requests (non-blocking if logging fails)
  if (comp > 0) {
    try {
      await sql`
        INSERT INTO extension_requests (attempt_id, requested_by, extension_minutes, reason, status, processed_at)
        VALUES (${attempt_id}, ${user.id}, ${comp}, ${reason}, 'approved', NOW())
      `;
    } catch (logErr) {
      console.warn('Non-blocking extension_requests log error during resume-pin:', logErr);
    }
  }

  return {
    success: true,
    authorized: true,
    compensation_minutes: comp,
    new_time_remaining: updated.time_remaining,
    attempt: updated,
  };
});
