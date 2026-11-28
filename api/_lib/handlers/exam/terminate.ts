import { jsonHandler, HttpError, readJsonBody } from '../../http.js';
import { requireUser } from '../../session.js';
import { sql } from '../../db.js';
import { getClientIp } from '../../rateLimit.js';
import { gradeAttemptFromDb } from './gradeAttempt.js';
import type { ApiRequest, ApiResponse } from '../../types.js';

export default jsonHandler(async (req: ApiRequest, _res: ApiResponse) => {
  if (req.method !== 'POST') {
    throw new HttpError(405, 'Method not allowed. Use POST.');
  }

  const user = await requireUser(req);
  const body = await readJsonBody(req);
  const { attempt_id, reason = 'Academic integrity violation detected' } = body || {};

  if (!attempt_id) {
    throw new HttpError(400, 'Missing attempt_id');
  }

  const rows = await sql`
    SELECT qa.*, q.is_dynamic_draw, q.draw_question_count
    FROM quiz_attempts qa
    JOIN quizzes q ON qa.quiz_id = q.id
    WHERE qa.id = ${attempt_id}
  `;

  if (rows.length === 0) {
    throw new HttpError(404, 'Attempt not found');
  }

  const attempt = rows[0] as any;
  // Either student self-triggering violation trap or staff terminating
  if (user.role === 'student' && attempt.student_id !== user.id) {
    throw new HttpError(403, 'Access denied: attempt does not belong to you');
  }

  const { scorePercentage } = await gradeAttemptFromDb(attempt_id, attempt.quiz_id, {
    isDynamicDraw: attempt.is_dynamic_draw,
    drawQuestionCount: attempt.draw_question_count,
    runCalibration: false,
  });

  const [updated] = await sql`
    UPDATE quiz_attempts
    SET
      cheated = true,
      cheating_reason = ${reason},
      status = 'submitted',
      score = ${scorePercentage},
      submitted_at = NOW(),
      last_activity = NOW()
    WHERE id = ${attempt_id}
    RETURNING *
  `;

  const clientIp = getClientIp(req);
  const userAgent = (req.headers['user-agent'] as string) || null;

  await sql`
    INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details, ip_address, user_agent)
    VALUES (
      ${user.id},
      'EXAM_TERMINATED_FOR_VIOLATION',
      'quiz_attempt',
      ${attempt_id},
      ${JSON.stringify({
        student_id: attempt.student_id,
        quiz_id: attempt.quiz_id,
        reason,
        score: scorePercentage,
        terminated_by: user.id,
      })},
      ${clientIp},
      ${userAgent}
    )
  `;

  return {
    success: true,
    terminated: true,
    attempt: updated,
  };
});
