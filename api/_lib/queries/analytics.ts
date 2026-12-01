import { sql } from '../db.js';

export async function getUserActivityStats(days: number = 30, year?: number) {
  const windowDays = !year && days && days > 0 ? Math.floor(days) : null;
  const targetYear = year && year >= 2000 && year <= 2100 ? Math.floor(year) : null;
  return await sql`
    SELECT
      DATE(created_at)::text as date,
      COUNT(DISTINCT user_id) as active_users,
      COUNT(*) as total_actions
    FROM audit_logs
    WHERE (${windowDays}::int IS NULL OR created_at >= NOW() - (${windowDays} * INTERVAL '1 day'))
      AND (${targetYear}::int IS NULL OR EXTRACT(YEAR FROM created_at)::int = ${targetYear})
    GROUP BY DATE(created_at)
    ORDER BY date DESC
    LIMIT 365
  `;
}

export async function getQuizStats() {
  return await sql`
    SELECT
      COUNT(*) as total_quizzes,
      COUNT(CASE WHEN status = 'published' THEN 1 END) as published_quizzes,
      COUNT(CASE WHEN status = 'draft' THEN 1 END) as draft_quizzes,
      COUNT(CASE WHEN status = 'archived' THEN 1 END) as archived_quizzes
    FROM quizzes
  `;
}

export async function getQuizAttemptStats(days: number = 30, quizId?: string, year?: number) {
  const windowDays = !year && days && days > 0 ? Math.floor(days) : null;
  const targetQuizId = quizId && quizId !== 'all' ? quizId : null;
  const targetYear = year && year >= 2000 && year <= 2100 ? Math.floor(year) : null;
  return await sql`
    SELECT
      DATE(started_at)::text as date,
      COUNT(*) as total_attempts,
      COUNT(CASE WHEN status = 'submitted' THEN 1 END) as submitted,
      COUNT(CASE WHEN status = 'graded' THEN 1 END) as graded,
      ROUND(AVG(score)::numeric, 1) as avg_score,
      ROUND((COUNT(CASE WHEN score >= 50 THEN 1 END)::numeric / NULLIF(COUNT(CASE WHEN score IS NOT NULL THEN 1 END), 0) * 100), 1) as pass_rate
    FROM quiz_attempts
    WHERE (${windowDays}::int IS NULL OR started_at >= NOW() - (${windowDays} * INTERVAL '1 day'))
      AND (${targetQuizId}::uuid IS NULL OR quiz_id = ${targetQuizId}::uuid)
      AND (${targetYear}::int IS NULL OR EXTRACT(YEAR FROM started_at)::int = ${targetYear})
    GROUP BY DATE(started_at)
    ORDER BY date DESC
    LIMIT 365
  `;
}

export async function getExecutiveAcademicStats(days?: number, quizId?: string, year?: number) {
  const windowDays = !year && days && days > 0 ? Math.floor(days) : null;
  const targetQuizId = quizId && quizId !== 'all' ? quizId : null;
  const targetYear = year && year >= 2000 && year <= 2100 ? Math.floor(year) : null;
  try {
    const [benchmarks, distribution] = await Promise.all([
      sql`
        SELECT 
          q.id as quiz_id,
          q.title,
          q.subject,
          q.status,
          p.name as lecturer_name,
          COUNT(qa.id)::int as total_attempts,
          COUNT(CASE WHEN qa.status IN ('submitted', 'graded') THEN 1 END)::int as completed_attempts,
          ROUND(AVG(CASE WHEN qa.score IS NOT NULL THEN qa.score END)::numeric, 1) as avg_score,
          ROUND((PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY qa.score) FILTER (WHERE qa.score IS NOT NULL))::numeric, 1) as median_score,
          COUNT(CASE WHEN qa.score >= 80 THEN 1 END)::int as distinction_count,
          COUNT(CASE WHEN qa.score >= 50 THEN 1 END)::int as pass_count,
          COUNT(CASE WHEN qa.score < 50 AND qa.score IS NOT NULL THEN 1 END)::int as fail_count,
          ROUND((COUNT(CASE WHEN qa.score >= 50 THEN 1 END)::numeric / NULLIF(COUNT(CASE WHEN qa.score IS NOT NULL THEN 1 END), 0) * 100), 1) as pass_rate,
          MAX(qa.score) as highest_score,
          MIN(qa.score) as lowest_score,
          ROUND(AVG(CASE WHEN qa.submitted_at IS NOT NULL AND qa.started_at IS NOT NULL THEN EXTRACT(EPOCH FROM (qa.submitted_at - qa.started_at))/60 END)::numeric, 1) as avg_duration_minutes,
          COUNT(CASE WHEN qa.cheated = true OR COALESCE(qa.tab_switch_count, 0) > 0 OR COALESCE(qa.copy_attempts, 0) > 0 THEN 1 END)::int as flagged_attempts
        FROM quizzes q
        LEFT JOIN profiles p ON q.lecturer_id = p.id
        LEFT JOIN quiz_attempts qa
          ON q.id = qa.quiz_id
          AND (${windowDays}::int IS NULL OR qa.started_at >= NOW() - (${windowDays} * INTERVAL '1 day'))
          AND (${targetYear}::int IS NULL OR EXTRACT(YEAR FROM qa.started_at)::int = ${targetYear})
        WHERE (${targetQuizId}::uuid IS NULL OR q.id = ${targetQuizId}::uuid)
        GROUP BY q.id, q.title, q.subject, q.status, p.name
        ORDER BY total_attempts DESC
        LIMIT 100
      `,
      sql`
        SELECT
          COUNT(CASE WHEN score >= 80 THEN 1 END) as grade_a,
          COUNT(CASE WHEN score >= 70 AND score < 80 THEN 1 END) as grade_b,
          COUNT(CASE WHEN score >= 60 AND score < 70 THEN 1 END) as grade_c,
          COUNT(CASE WHEN score >= 50 AND score < 60 THEN 1 END) as grade_d,
          COUNT(CASE WHEN score < 50 AND score IS NOT NULL THEN 1 END) as grade_f,
          COUNT(CASE WHEN score IS NOT NULL THEN 1 END) as total_graded
        FROM quiz_attempts
        WHERE score IS NOT NULL
          AND (${windowDays}::int IS NULL OR started_at >= NOW() - (${windowDays} * INTERVAL '1 day'))
          AND (${targetQuizId}::uuid IS NULL OR quiz_id = ${targetQuizId}::uuid)
          AND (${targetYear}::int IS NULL OR EXTRACT(YEAR FROM started_at)::int = ${targetYear})
      `
    ]);

    const dist = (distribution && distribution[0]) ? (distribution[0] as any) : {};
    const totalGraded = Number(dist.total_graded || 0);
    const gradeTiers = [
      { grade: 'A (80-100%)', count: Number(dist.grade_a || 0), color: '#10b981' },
      { grade: 'B (70-79%)', count: Number(dist.grade_b || 0), color: '#3b82f6' },
      { grade: 'C (60-69%)', count: Number(dist.grade_c || 0), color: '#8b5cf6' },
      { grade: 'D (50-59%)', count: Number(dist.grade_d || 0), color: '#f59e0b' },
      { grade: 'F (<50%)', count: Number(dist.grade_f || 0), color: '#ef4444' },
    ];

    const passCount =
      Number(dist.grade_a || 0) +
      Number(dist.grade_b || 0) +
      Number(dist.grade_c || 0) +
      Number(dist.grade_d || 0);
    const failCount = Number(dist.grade_f || 0);

    return {
      benchmarks: benchmarks || [],
      gradeTiers,
      totalGraded,
      passCount,
      failCount,
      passRate: totalGraded > 0 ? Math.round((passCount / totalGraded) * 100) : 0,
    };
  } catch (err) {
    console.error('Error fetching executive academic stats:', err);
    return {
      benchmarks: [],
      gradeTiers: [
        { grade: 'A (80-100%)', count: 0, color: '#10b981' },
        { grade: 'B (70-79%)', count: 0, color: '#3b82f6' },
        { grade: 'C (60-69%)', count: 0, color: '#8b5cf6' },
        { grade: 'D (50-59%)', count: 0, color: '#f59e0b' },
        { grade: 'F (<50%)', count: 0, color: '#ef4444' },
      ],
      totalGraded: 0,
      passCount: 0,
      failCount: 0,
      passRate: 0,
    };
  }
}

export async function getExecutiveItemDiagnostics(days?: number, quizId?: string, year?: number) {
  const windowDays = !year && days && days > 0 ? Math.floor(days) : null;
  const targetQuizId = quizId && quizId !== 'all' ? quizId : null;
  const targetYear = year && year >= 2000 && year <= 2100 ? Math.floor(year) : null;
  try {
    const [itemFailureRates, completionOutliers] = await Promise.all([
      sql`
        SELECT
          sa.question_id,
          COALESCE(q.question_text, qb.question_text, 'Archived Question') as question_text,
          COALESCE(q.question_type, qb.question_type, 'mcq') as question_type,
          qz.title as quiz_title,
          qz.subject,
          COUNT(sa.id)::int as total_responses,
          COUNT(CASE WHEN sa.is_correct = true THEN 1 END)::int as correct_count,
          COUNT(CASE WHEN sa.is_correct = false THEN 1 END)::int as incorrect_count,
          ROUND((COUNT(CASE WHEN sa.is_correct = false THEN 1 END)::numeric / NULLIF(COUNT(sa.id), 0) * 100), 1) as failure_rate,
          ROUND((COUNT(CASE WHEN sa.is_correct = true THEN 1 END)::numeric / NULLIF(COUNT(sa.id), 0) * 100), 1) as success_rate
        FROM student_answers sa
        JOIN quiz_attempts qa ON sa.attempt_id = qa.id
        JOIN quizzes qz ON qa.quiz_id = qz.id
        LEFT JOIN questions q ON sa.question_id = q.id
        LEFT JOIN question_bank qb ON sa.question_id = qb.id
        WHERE (${windowDays}::int IS NULL OR qa.started_at >= NOW() - (${windowDays} * INTERVAL '1 day'))
          AND (${targetQuizId}::uuid IS NULL OR qa.quiz_id = ${targetQuizId}::uuid)
          AND (${targetYear}::int IS NULL OR EXTRACT(YEAR FROM qa.started_at)::int = ${targetYear})
        GROUP BY sa.question_id, COALESCE(q.question_text, qb.question_text, 'Archived Question'), COALESCE(q.question_type, qb.question_type, 'mcq'), qz.title, qz.subject
        HAVING COUNT(sa.id) > 0
        ORDER BY failure_rate DESC, total_responses DESC
        LIMIT 100
      `,
      sql`
        SELECT
          qa.id as attempt_id,
          COALESCE(p.name, qa.student_name_snapshot, 'Archived Student') as student_name,
          COALESCE(p.email, qa.student_email_snapshot, '') as student_email,
          q.title as quiz_title,
          q.duration_minutes as allowed_duration,
          ROUND((EXTRACT(EPOCH FROM (qa.submitted_at - qa.started_at))/60)::numeric, 1) as time_spent_minutes,
          qa.score,
          qa.started_at::text,
          qa.submitted_at::text
        FROM quiz_attempts qa
        LEFT JOIN profiles p ON qa.student_id = p.id
        JOIN quizzes q ON qa.quiz_id = q.id
        WHERE qa.submitted_at IS NOT NULL AND qa.started_at IS NOT NULL
          AND (${windowDays}::int IS NULL OR qa.started_at >= NOW() - (${windowDays} * INTERVAL '1 day'))
          AND (${targetQuizId}::uuid IS NULL OR qa.quiz_id = ${targetQuizId}::uuid)
          AND (${targetYear}::int IS NULL OR EXTRACT(YEAR FROM qa.started_at)::int = ${targetYear})
        ORDER BY qa.submitted_at DESC
        LIMIT 100
      `
    ]);

    return {
      itemFailureRates: itemFailureRates || [],
      completionOutliers: completionOutliers || [],
    };
  } catch (err) {
    console.error('Error fetching executive item diagnostics:', err);
    return { itemFailureRates: [], completionOutliers: [] };
  }
}

export async function getExecutiveSecurityStats(days?: number, quizId?: string, year?: number) {
  const windowDays = !year && days && days > 0 ? Math.floor(days) : null;
  const targetQuizId = quizId && quizId !== 'all' ? quizId : null;
  const targetYear = year && year >= 2000 && year <= 2100 ? Math.floor(year) : null;
  try {
    const [violations, failedLogins, extensionReqs, summary] = await Promise.all([
      sql`
        SELECT
          qa.id as attempt_id,
          COALESCE(p.name, qa.student_name_snapshot, 'Archived Student') as student_name,
          COALESCE(p.email, qa.student_email_snapshot, '') as student_email,
          q.title as quiz_title,
          COALESCE(qa.tab_switch_count, 0) as tab_switch_count,
          COALESCE(qa.copy_attempts, 0) as copy_attempts,
          COALESCE(qa.right_click_count, 0) as right_click_count,
          qa.cheated,
          qa.cheating_reason,
          qa.started_at::text,
          qa.score
        FROM quiz_attempts qa
        LEFT JOIN profiles p ON qa.student_id = p.id
        JOIN quizzes q ON qa.quiz_id = q.id
        WHERE (qa.tab_switch_count > 0 OR qa.copy_attempts > 0 OR qa.right_click_count > 0 OR qa.cheated = true)
          AND (${windowDays}::int IS NULL OR qa.started_at >= NOW() - (${windowDays} * INTERVAL '1 day'))
          AND (${targetQuizId}::uuid IS NULL OR qa.quiz_id = ${targetQuizId}::uuid)
          AND (${targetYear}::int IS NULL OR EXTRACT(YEAR FROM qa.started_at)::int = ${targetYear})
        ORDER BY (COALESCE(qa.tab_switch_count, 0) + COALESCE(qa.copy_attempts, 0) + COALESCE(qa.right_click_count, 0)) DESC, qa.started_at DESC
        LIMIT 100
      `,
      sql`
        SELECT id, email, ip_address, error_message, created_at::text
        FROM login_attempts
        WHERE success = false
          AND (${windowDays}::int IS NULL OR created_at >= NOW() - (${windowDays} * INTERVAL '1 day'))
          AND (${targetYear}::int IS NULL OR EXTRACT(YEAR FROM created_at)::int = ${targetYear})
        ORDER BY created_at DESC
        LIMIT 100
      `,
      sql`
        SELECT 
          er.id,
          er.extension_minutes,
          er.reason,
          er.status,
          er.created_at::text,
          COALESCE(p.name, qa.student_name_snapshot, 'Archived Student') as student_name,
          q.title as quiz_title
        FROM extension_requests er
        JOIN quiz_attempts qa ON er.attempt_id = qa.id
        LEFT JOIN profiles p ON qa.student_id = p.id
        JOIN quizzes q ON qa.quiz_id = q.id
        WHERE (${windowDays}::int IS NULL OR er.created_at >= NOW() - (${windowDays} * INTERVAL '1 day'))
          AND (${targetQuizId}::uuid IS NULL OR qa.quiz_id = ${targetQuizId}::uuid)
          AND (${targetYear}::int IS NULL OR EXTRACT(YEAR FROM er.created_at)::int = ${targetYear})
        ORDER BY er.created_at DESC
        LIMIT 50
      `,
      sql`
        SELECT
          COALESCE(SUM(tab_switch_count), 0) as total_tab_switches,
          COALESCE(SUM(copy_attempts), 0) as total_copy_attempts,
          COALESCE(SUM(right_click_count), 0) as total_right_clicks,
          COUNT(CASE WHEN cheated = true THEN 1 END) as total_flagged_cheated
        FROM quiz_attempts
        WHERE (${windowDays}::int IS NULL OR started_at >= NOW() - (${windowDays} * INTERVAL '1 day'))
          AND (${targetQuizId}::uuid IS NULL OR quiz_id = ${targetQuizId}::uuid)
          AND (${targetYear}::int IS NULL OR EXTRACT(YEAR FROM started_at)::int = ${targetYear})
      `
    ]);

    const sum = (summary && summary[0]) ? (summary[0] as any) : {};

    return {
      violations: violations || [],
      failedLogins: failedLogins || [],
      extensionRequests: extensionReqs || [],
      totalTabSwitches: Number(sum.total_tab_switches || 0),
      totalCopyAttempts: Number(sum.total_copy_attempts || 0),
      totalRightClicks: Number(sum.total_right_clicks || 0),
      totalFlaggedCheated: Number(sum.total_flagged_cheated || 0),
    };
  } catch (err) {
    console.error('Error fetching executive security stats:', err);
    return {
      violations: [],
      failedLogins: [],
      extensionRequests: [],
      totalTabSwitches: 0,
      totalCopyAttempts: 0,
      totalRightClicks: 0,
      totalFlaggedCheated: 0,
    };
  }
}

export async function getExecutiveCohortStats(days?: number, quizId?: string, year?: number) {
  const windowDays = !year && days && days > 0 ? Math.floor(days) : null;
  const targetQuizId = quizId && quizId !== 'all' ? quizId : null;
  const targetYear = year && year >= 2000 && year <= 2100 ? Math.floor(year) : null;
  try {
    const studentMetrics = await sql`
      SELECT
        COALESCE(qa.student_id::text, LOWER(COALESCE(NULLIF(qa.student_index_snapshot, ''), NULLIF(qa.student_email_snapshot, ''), NULLIF(qa.student_name_snapshot, ''), qa.id::text))) as student_id,
        MAX(COALESCE(p.name, qa.student_name_snapshot, 'Archived Student')) as student_name,
        MAX(COALESCE(p.email, qa.student_email_snapshot, '')) as student_email,
        MAX(COALESCE(p.index_number, qa.student_index_snapshot, 'N/A')) as index_number,
        COUNT(qa.id)::int as attempts_count,
        ROUND(AVG(qa.score)::numeric, 1) as avg_score,
        COUNT(CASE WHEN qa.score < 50 AND qa.score IS NOT NULL THEN 1 END)::int as failed_attempts,
        COUNT(CASE WHEN qa.score >= 80 THEN 1 END)::int as high_scores,
        MAX(qa.started_at)::text as last_attempt_date
      FROM quiz_attempts qa
      LEFT JOIN profiles p ON qa.student_id = p.id
      WHERE qa.score IS NOT NULL
        AND (${windowDays}::int IS NULL OR qa.started_at >= NOW() - (${windowDays} * INTERVAL '1 day'))
        AND (${targetQuizId}::uuid IS NULL OR qa.quiz_id = ${targetQuizId}::uuid)
        AND (${targetYear}::int IS NULL OR EXTRACT(YEAR FROM qa.started_at)::int = ${targetYear})
      GROUP BY COALESCE(qa.student_id::text, LOWER(COALESCE(NULLIF(qa.student_index_snapshot, ''), NULLIF(qa.student_email_snapshot, ''), NULLIF(qa.student_name_snapshot, ''), qa.id::text)))
      HAVING COUNT(qa.id) > 0
      ORDER BY avg_score ASC
    `;

    const list = (studentMetrics as any[]) || [];
    const atRisk = list.filter((s: any) => parseFloat(s.avg_score || '0') < 50 || parseInt(s.failed_attempts || '0', 10) >= 2);
    const honorRoll = list.filter((s: any) => parseFloat(s.avg_score || '0') >= 80).sort((a: any, b: any) => parseFloat(b.avg_score) - parseFloat(a.avg_score));

    return {
      allStudents: list,
      atRisk,
      honorRoll,
      totalEvaluated: list.length,
      atRiskCount: atRisk.length,
      honorRollCount: honorRoll.length,
    };
  } catch (err) {
    console.error('Error fetching executive cohort stats:', err);
    return {
      allStudents: [],
      atRisk: [],
      honorRoll: [],
      totalEvaluated: 0,
      atRiskCount: 0,
      honorRollCount: 0,
    };
  }
}

export async function getExecutiveDeepIntelligence(days?: number, quizId?: string, year?: number) {
  const windowDays = !year && days && days > 0 ? Math.floor(days) : null;
  const targetQuizId = quizId && quizId !== 'all' ? quizId : null;
  const targetYear = year && year >= 2000 && year <= 2100 ? Math.floor(year) : null;

  try {
    const [statsRes, histogramRes, subjectRes, lecturerRes, hourlyRes, dowRes, quizOptionsRes] =
      await Promise.all([
        sql`
          SELECT
            COUNT(*)::int as total_attempts,
            COUNT(CASE WHEN status IN ('submitted', 'graded') THEN 1 END)::int as completed_attempts,
            COUNT(CASE WHEN status = 'in_progress' THEN 1 END)::int as in_progress_count,
            COUNT(CASE WHEN score IS NOT NULL THEN 1 END)::int as total_graded,
            COUNT(DISTINCT COALESCE(student_id::text, LOWER(COALESCE(NULLIF(student_index_snapshot, ''), NULLIF(student_email_snapshot, ''), NULLIF(student_name_snapshot, ''), id::text))))::int as unique_students,
            ROUND(AVG(score)::numeric, 1) as mean_score,
            ROUND((PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY score) FILTER (WHERE score IS NOT NULL))::numeric, 1) as median_score,
            ROUND((PERCENTILE_CONT(0.25) WITHIN GROUP (ORDER BY score) FILTER (WHERE score IS NOT NULL))::numeric, 1) as p25_score,
            ROUND((PERCENTILE_CONT(0.75) WITHIN GROUP (ORDER BY score) FILTER (WHERE score IS NOT NULL))::numeric, 1) as p75_score,
            ROUND(STDDEV_POP(score)::numeric, 1) as std_dev,
            ROUND(MIN(score)::numeric, 1) as min_score,
            ROUND(MAX(score)::numeric, 1) as max_score,
            COUNT(CASE WHEN score >= 80 THEN 1 END)::int as distinction_count,
            COUNT(CASE WHEN score >= 50 THEN 1 END)::int as pass_count,
            COUNT(CASE WHEN score >= 40 AND score < 50 THEN 1 END)::int as borderline_count,
            COUNT(CASE WHEN score < 50 AND score IS NOT NULL THEN 1 END)::int as fail_count,
            ROUND(AVG(CASE WHEN submitted_at IS NOT NULL AND started_at IS NOT NULL THEN EXTRACT(EPOCH FROM (submitted_at - started_at))/60 END)::numeric, 1) as avg_duration_minutes,
            COUNT(CASE WHEN COALESCE(cheated, false) = false AND COALESCE(tab_switch_count, 0) = 0 AND COALESCE(copy_attempts, 0) = 0 AND COALESCE(right_click_count, 0) = 0 THEN 1 END)::int as clean_integrity_count
          FROM quiz_attempts
          WHERE (${windowDays}::int IS NULL OR started_at >= NOW() - (${windowDays} * INTERVAL '1 day'))
            AND (${targetQuizId}::uuid IS NULL OR quiz_id = ${targetQuizId}::uuid)
            AND (${targetYear}::int IS NULL OR EXTRACT(YEAR FROM started_at)::int = ${targetYear})
        `,
        sql`
          SELECT
            CASE
              WHEN score >= 90 THEN '90-100%'
              WHEN score >= 80 THEN '80-89%'
              WHEN score >= 70 THEN '70-79%'
              WHEN score >= 60 THEN '60-69%'
              WHEN score >= 50 THEN '50-59%'
              WHEN score >= 40 THEN '40-49%'
              WHEN score >= 30 THEN '30-39%'
              WHEN score >= 20 THEN '20-29%'
              WHEN score >= 10 THEN '10-19%'
              ELSE '0-9%'
            END as bucket,
            COUNT(*)::int as count
          FROM quiz_attempts
          WHERE score IS NOT NULL
            AND (${windowDays}::int IS NULL OR started_at >= NOW() - (${windowDays} * INTERVAL '1 day'))
            AND (${targetQuizId}::uuid IS NULL OR quiz_id = ${targetQuizId}::uuid)
            AND (${targetYear}::int IS NULL OR EXTRACT(YEAR FROM started_at)::int = ${targetYear})
          GROUP BY 1
        `,
        sql`
          SELECT
            COALESCE(NULLIF(TRIM(q.subject), ''), 'General') as subject,
            COUNT(DISTINCT q.id)::int as quiz_count,
            COUNT(qa.id)::int as total_attempts,
            COUNT(CASE WHEN qa.score IS NOT NULL THEN 1 END)::int as graded_attempts,
            ROUND(AVG(qa.score)::numeric, 1) as avg_score,
            ROUND((COUNT(CASE WHEN qa.score >= 50 THEN 1 END)::numeric / NULLIF(COUNT(CASE WHEN qa.score IS NOT NULL THEN 1 END), 0) * 100), 1) as pass_rate,
            ROUND((COUNT(CASE WHEN qa.score >= 80 THEN 1 END)::numeric / NULLIF(COUNT(CASE WHEN qa.score IS NOT NULL THEN 1 END), 0) * 100), 1) as distinction_rate,
            COUNT(CASE WHEN qa.cheated = true OR COALESCE(qa.tab_switch_count, 0) > 0 THEN 1 END)::int as flagged_count
          FROM quizzes q
          LEFT JOIN quiz_attempts qa
            ON q.id = qa.quiz_id
            AND (${windowDays}::int IS NULL OR qa.started_at >= NOW() - (${windowDays} * INTERVAL '1 day'))
            AND (${targetYear}::int IS NULL OR EXTRACT(YEAR FROM qa.started_at)::int = ${targetYear})
          WHERE (${targetQuizId}::uuid IS NULL OR q.id = ${targetQuizId}::uuid)
          GROUP BY COALESCE(NULLIF(TRIM(q.subject), ''), 'General')
          HAVING COUNT(qa.id) > 0
          ORDER BY total_attempts DESC
          LIMIT 20
        `,
        sql`
          SELECT
            p.id as lecturer_id,
            p.name as lecturer_name,
            p.email as lecturer_email,
            COUNT(DISTINCT q.id)::int as quizzes_created,
            COUNT(DISTINCT CASE WHEN q.status = 'published' THEN q.id END)::int as published_quizzes,
            COUNT(qa.id)::int as total_attempts,
            ROUND(AVG(qa.score)::numeric, 1) as avg_score,
            ROUND((COUNT(CASE WHEN qa.score >= 50 THEN 1 END)::numeric / NULLIF(COUNT(CASE WHEN qa.score IS NOT NULL THEN 1 END), 0) * 100), 1) as pass_rate
          FROM profiles p
          JOIN quizzes q ON q.lecturer_id = p.id
          LEFT JOIN quiz_attempts qa
            ON q.id = qa.quiz_id
            AND (${windowDays}::int IS NULL OR qa.started_at >= NOW() - (${windowDays} * INTERVAL '1 day'))
            AND (${targetYear}::int IS NULL OR EXTRACT(YEAR FROM qa.started_at)::int = ${targetYear})
          WHERE (${targetQuizId}::uuid IS NULL OR q.id = ${targetQuizId}::uuid)
          GROUP BY p.id, p.name, p.email
          ORDER BY total_attempts DESC, quizzes_created DESC
          LIMIT 25
        `,
        sql`
          SELECT
            EXTRACT(HOUR FROM started_at)::int as hour_of_day,
            COUNT(*)::int as attempts,
            ROUND(AVG(score)::numeric, 1) as avg_score
          FROM quiz_attempts
          WHERE started_at IS NOT NULL
            AND (${windowDays}::int IS NULL OR started_at >= NOW() - (${windowDays} * INTERVAL '1 day'))
            AND (${targetQuizId}::uuid IS NULL OR quiz_id = ${targetQuizId}::uuid)
            AND (${targetYear}::int IS NULL OR EXTRACT(YEAR FROM started_at)::int = ${targetYear})
          GROUP BY 1
          ORDER BY 1 ASC
        `,
        sql`
          SELECT
            EXTRACT(DOW FROM started_at)::int as day_index,
            COUNT(*)::int as attempts,
            ROUND(AVG(score)::numeric, 1) as avg_score
          FROM quiz_attempts
          WHERE started_at IS NOT NULL
            AND (${windowDays}::int IS NULL OR started_at >= NOW() - (${windowDays} * INTERVAL '1 day'))
            AND (${targetQuizId}::uuid IS NULL OR quiz_id = ${targetQuizId}::uuid)
            AND (${targetYear}::int IS NULL OR EXTRACT(YEAR FROM started_at)::int = ${targetYear})
          GROUP BY 1
          ORDER BY 1 ASC
        `,
        sql`
          SELECT
            q.id,
            q.title,
            COALESCE(NULLIF(TRIM(q.subject), ''), 'General') as subject,
            q.status,
            COUNT(qa.id)::int as attempt_count
          FROM quizzes q
          LEFT JOIN quiz_attempts qa ON qa.quiz_id = q.id
          GROUP BY q.id, q.title, q.subject, q.status
          ORDER BY attempt_count DESC, q.created_at DESC
          LIMIT 150
        `,
      ]);

    const s: any = (statsRes && statsRes[0]) || {};
    const totalAttempts = Number(s.total_attempts || 0);
    const totalGraded = Number(s.total_graded || 0);
    const completedAttempts = Number(s.completed_attempts || 0);
    const passCount = Number(s.pass_count || 0);
    const failCount = Number(s.fail_count || 0);
    const distinctionCount = Number(s.distinction_count || 0);
    const borderlineCount = Number(s.borderline_count || 0);
    const cleanIntegrityCount = Number(s.clean_integrity_count || 0);

    const bucketOrder = [
      '0-9%',
      '10-19%',
      '20-29%',
      '30-39%',
      '40-49%',
      '50-59%',
      '60-69%',
      '70-79%',
      '80-89%',
      '90-100%',
    ];
    const bucketMap = new Map<string, number>();
    for (const row of (histogramRes as any[]) || []) {
      bucketMap.set(row.bucket, Number(row.count || 0));
    }
    const scoreHistogram = bucketOrder.map((bucket) => ({
      bucket,
      count: bucketMap.get(bucket) || 0,
      isPassing: ['50-59%', '60-69%', '70-79%', '80-89%', '90-100%'].includes(bucket),
    }));

    const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const dowMap = new Map<number, { attempts: number; avgScore: number }>();
    for (const row of (dowRes as any[]) || []) {
      dowMap.set(Number(row.day_index), {
        attempts: Number(row.attempts || 0),
        avgScore: Number(row.avg_score || 0),
      });
    }
    const dayOfWeekTraffic = dayNames.map((day, idx) => ({
      day,
      attempts: dowMap.get(idx)?.attempts || 0,
      avgScore: dowMap.get(idx)?.avgScore || 0,
    }));

    const hourMap = new Map<number, { attempts: number; avgScore: number }>();
    for (const row of (hourlyRes as any[]) || []) {
      hourMap.set(Number(row.hour_of_day), {
        attempts: Number(row.attempts || 0),
        avgScore: Number(row.avg_score || 0),
      });
    }
    const hourlyTraffic = Array.from({ length: 24 }, (_, hr) => ({
      hour: `${String(hr).padStart(2, '0')}:00`,
      attempts: hourMap.get(hr)?.attempts || 0,
      avgScore: hourMap.get(hr)?.avgScore || 0,
    }));

    return {
      statistics: {
        totalAttempts,
        completedAttempts,
        inProgressCount: Number(s.in_progress_count || 0),
        totalGraded,
        uniqueStudents: Number(s.unique_students || 0),
        meanScore: Number(s.mean_score || 0),
        medianScore: Number(s.median_score || 0),
        p25Score: Number(s.p25_score || 0),
        p75Score: Number(s.p75_score || 0),
        stdDev: Number(s.std_dev || 0),
        minScore: s.min_score !== null && s.min_score !== undefined ? Number(s.min_score) : 0,
        maxScore: s.max_score !== null && s.max_score !== undefined ? Number(s.max_score) : 0,
        distinctionCount,
        distinctionRate: totalGraded > 0 ? Math.round((distinctionCount / totalGraded) * 1000) / 10 : 0,
        passCount,
        passRate: totalGraded > 0 ? Math.round((passCount / totalGraded) * 1000) / 10 : 0,
        borderlineCount,
        borderlineRate: totalGraded > 0 ? Math.round((borderlineCount / totalGraded) * 1000) / 10 : 0,
        failCount,
        failRate: totalGraded > 0 ? Math.round((failCount / totalGraded) * 1000) / 10 : 0,
        avgDurationMinutes: Number(s.avg_duration_minutes || 0),
        completionRate: totalAttempts > 0 ? Math.round((completedAttempts / totalAttempts) * 1000) / 10 : 0,
        cleanIntegrityCount,
        cleanIntegrityRate: totalAttempts > 0 ? Math.round((cleanIntegrityCount / totalAttempts) * 1000) / 10 : 100,
      },
      scoreHistogram,
      subjectBreakdown: subjectRes || [],
      lecturerPerformance: lecturerRes || [],
      hourlyTraffic,
      dayOfWeekTraffic,
      quizOptions: quizOptionsRes || [],
    };
  } catch (err) {
    console.error('Error fetching executive deep intelligence:', err);
    return {
      statistics: {
        totalAttempts: 0,
        completedAttempts: 0,
        inProgressCount: 0,
        totalGraded: 0,
        uniqueStudents: 0,
        meanScore: 0,
        medianScore: 0,
        p25Score: 0,
        p75Score: 0,
        stdDev: 0,
        minScore: 0,
        maxScore: 0,
        distinctionCount: 0,
        distinctionRate: 0,
        passCount: 0,
        passRate: 0,
        borderlineCount: 0,
        borderlineRate: 0,
        failCount: 0,
        failRate: 0,
        avgDurationMinutes: 0,
        completionRate: 0,
        cleanIntegrityCount: 0,
        cleanIntegrityRate: 100,
      },
      scoreHistogram: [],
      subjectBreakdown: [],
      lecturerPerformance: [],
      hourlyTraffic: [],
      dayOfWeekTraffic: [],
      quizOptions: [],
    };
  }
}

export async function getSystemDataStats() {
  try {
    const [
      totalAttemptsRes,
      totalAnswersRes,
      totalTransmissionsRes,
      totalQuizzesRes,
      publishedQuizzesRes,
      archivedQuizzesRes,
      draftQuizzesRes,
      studentsRes,
    ] = await Promise.all([
      sql`SELECT COUNT(*)::int as count FROM quiz_attempts`,
      sql`SELECT COUNT(*)::int as count FROM student_answers`,
      sql`SELECT COUNT(*)::int as count FROM exam_results_transmissions`,
      sql`SELECT COUNT(*)::int as count FROM quizzes`,
      sql`SELECT COUNT(*)::int as count FROM quizzes WHERE status = 'published'`,
      sql`SELECT COUNT(*)::int as count FROM quizzes WHERE status = 'archived'`,
      sql`SELECT COUNT(*)::int as count FROM quizzes WHERE status = 'draft'`,
      sql`SELECT COUNT(*)::int as count FROM profiles WHERE role = 'student'`,
    ]);

    return {
      totalAttempts: (totalAttemptsRes[0] as any)?.count || 0,
      totalAnswers: (totalAnswersRes[0] as any)?.count || 0,
      totalTransmissions: (totalTransmissionsRes[0] as any)?.count || 0,
      totalQuizzes: (totalQuizzesRes[0] as any)?.count || 0,
      publishedQuizzes: (publishedQuizzesRes[0] as any)?.count || 0,
      archivedQuizzes: (archivedQuizzesRes[0] as any)?.count || 0,
      draftQuizzes: (draftQuizzesRes[0] as any)?.count || 0,
      totalStudents: (studentsRes[0] as any)?.count || 0,
    };
  } catch (error) {
    console.error('Error getting system data stats:', error);
    return {
      totalAttempts: 0,
      totalAnswers: 0,
      totalTransmissions: 0,
      totalQuizzes: 0,
      publishedQuizzes: 0,
      archivedQuizzes: 0,
      draftQuizzes: 0,
      totalStudents: 0,
    };
  }
}

export async function purgeTestData(options: {
  purgeAttempts: boolean;
  purgeTransmissions: boolean;
  resetQuizzesToDraft: boolean;
  deleteStudentAccounts: boolean;
  performedByUserId: string;
}) {
  try {
    const report: Record<string, any> = {};

    if (options.purgeAttempts) {
      try {
        await sql`DELETE FROM extension_requests`;
      } catch {}
      try {
        await sql`DELETE FROM quiz_attempt_questions`;
      } catch {}
      const answersDeleted = await sql`DELETE FROM student_answers RETURNING id`;
      const attemptsDeleted = await sql`DELETE FROM quiz_attempts RETURNING id`;
      report.answersDeleted = (answersDeleted as any[]).length;
      report.attemptsDeleted = (attemptsDeleted as any[]).length;
    }

    if (options.purgeTransmissions) {
      const transDeleted = await sql`DELETE FROM exam_results_transmissions RETURNING id`;
      report.transmissionsDeleted = (transDeleted as any[]).length;
    }

    if (options.resetQuizzesToDraft) {
      const quizzesReset = await sql`
        UPDATE quizzes 
        SET status = 'draft', updated_at = now() 
        WHERE status IN ('published', 'approved', 'archived')
        RETURNING id
      `;
      report.quizzesResetToDraft = (quizzesReset as any[]).length;
    }

    if (options.deleteStudentAccounts) {
      try {
        await sql`
          UPDATE audit_logs
          SET user_id = NULL
          WHERE user_id IN (SELECT id FROM profiles WHERE role = 'student')
        `;
      } catch {}
      try {
        await sql`
          DELETE FROM quiz_session_students
          WHERE student_id IN (SELECT id FROM profiles WHERE role = 'student')
        `;
      } catch {}
      try {
        await sql`
          DELETE FROM extension_requests
          WHERE requested_by IN (SELECT id FROM profiles WHERE role = 'student')
             OR attempt_id IN (
               SELECT qa.id FROM quiz_attempts qa
               JOIN profiles p ON qa.student_id = p.id
               WHERE p.role = 'student'
             )
        `;
      } catch {}
      try {
        await sql`
          DELETE FROM student_answers
          WHERE attempt_id IN (
            SELECT qa.id FROM quiz_attempts qa
            JOIN profiles p ON qa.student_id = p.id
            WHERE p.role = 'student'
          )
        `;
      } catch {}
      try {
        await sql`
          DELETE FROM quiz_attempt_questions
          WHERE attempt_id IN (
            SELECT qa.id FROM quiz_attempts qa
            JOIN profiles p ON qa.student_id = p.id
            WHERE p.role = 'student'
          )
        `;
      } catch {}
      try {
        await sql`
          DELETE FROM quiz_attempts
          WHERE student_id IN (SELECT id FROM profiles WHERE role = 'student')
        `;
      } catch {}
      const studentsDeleted = await sql`
        DELETE FROM profiles 
        WHERE role = 'student' 
        RETURNING id
      `;
      report.studentsDeleted = (studentsDeleted as any[]).length;
    }

    // Create permanent audit log entry of this maintenance event
    await sql`
      INSERT INTO audit_logs (
        user_id, action, entity_type, details, created_at
      ) VALUES (
        ${options.performedByUserId},
        'SYSTEM_TEST_DATA_PURGED',
        'system',
        ${JSON.stringify({
          timestamp: new Date().toISOString(),
          options,
          report,
        })},
        now()
      )
    `;

    return report;
  } catch (error) {
    console.error('Error purging test data:', error);
    throw error;
  }
}
