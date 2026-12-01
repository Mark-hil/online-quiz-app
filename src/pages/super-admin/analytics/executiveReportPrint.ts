import type { DeepStatistics } from './ExecutiveIntelligencePanel';

interface BoardReportPayload {
  scopeLabel: string;
  timeRangeLabel: string;
  totalUsers: number;
  activeStudents?: number;
  archivedStudents?: number;
  lifetimeStudents: number;
  facultyCount: number;
  staffCount?: number;
  moderatorsCount?: number;
  adminsCount?: number;
  superAdminsCount?: number;
  totalQuizzes: number;
  publishedQuizzes: number;
  stats: DeepStatistics;
  gradeTiers: { grade: string; count: number; color: string }[];
  benchmarks: any[];
  subjectBreakdown: any[];
  securityStats: {
    totalTabSwitches: number;
    totalCopyAttempts: number;
    totalRightClicks: number;
    totalFlaggedCheated: number;
  };
  cohortStats: {
    totalEvaluated: number;
    atRiskCount: number;
    honorRollCount: number;
  };
  enrollmentByYear?: {
    year: number;
    activeStudents: number;
    uniqueActiveStudents: number;
    graduatedStudents: number;
  }[];
}

function esc(val: any): string {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function openExecutiveBoardReport(payload: BoardReportPayload) {
  const {
    scopeLabel,
    timeRangeLabel,
    totalUsers,
    activeStudents = 0,
    archivedStudents = 0,
    facultyCount,
    staffCount = 0,
    moderatorsCount = 0,
    adminsCount = 0,
    superAdminsCount = 0,
    totalQuizzes,
    publishedQuizzes,
    stats,
    gradeTiers,
    benchmarks,
    subjectBreakdown,
    securityStats,
    cohortStats,
    enrollmentByYear = [],
  } = payload;

  const generatedAt = new Date().toLocaleString(undefined, {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  const totalGraded = Math.max(stats.totalGraded, 1);

  const gradeRows = gradeTiers
    .map((g) => {
      const pct = stats.totalGraded > 0 ? ((g.count / totalGraded) * 100).toFixed(1) : '0.0';
      return `
        <tr>
          <td><strong>${esc(g.grade)}</strong></td>
          <td style="text-align:right;">${g.count.toLocaleString()}</td>
          <td style="text-align:right;">${pct}%</td>
          <td>
            <div style="background:#e2e8f0;height:8px;border-radius:4px;overflow:hidden;">
              <div style="background:${esc(g.color)};width:${pct}%;height:100%;"></div>
            </div>
          </td>
        </tr>
      `;
    })
    .join('');

  const subjectRows = (subjectBreakdown || [])
    .slice(0, 15)
    .map(
      (s: any) => `
      <tr>
        <td><strong>${esc(s.subject || 'General')}</strong></td>
        <td style="text-align:right;">${esc(s.quiz_count)}</td>
        <td style="text-align:right;">${Number(s.total_attempts || 0).toLocaleString()}</td>
        <td style="text-align:right;">${esc(s.avg_score ?? '—')}%</td>
        <td style="text-align:right;">${esc(s.pass_rate ?? 0)}%</td>
        <td style="text-align:right;">${esc(s.distinction_rate ?? 0)}%</td>
      </tr>
    `
    )
    .join('');

  const benchmarkRows = (benchmarks || [])
    .filter((b: any) => Number(b.total_attempts || 0) > 0)
    .slice(0, 20)
    .map(
      (b: any) => `
      <tr>
        <td><strong>${esc(b.title)}</strong><br/><span style="color:#64748b;font-size:11px;">${esc(b.subject || 'General')}</span></td>
        <td style="text-align:right;">${Number(b.total_attempts || 0).toLocaleString()}</td>
        <td style="text-align:right;">${b.avg_score !== null ? `${b.avg_score}%` : '—'}</td>
        <td style="text-align:right;">${b.median_score !== null && b.median_score !== undefined ? `${b.median_score}%` : '—'}</td>
        <td style="text-align:right;">${b.pass_rate !== null && b.pass_rate !== undefined ? `${b.pass_rate}%` : '—'}</td>
        <td style="text-align:right;">${esc(b.pass_count)} / ${esc(b.fail_count)}</td>
      </tr>
    `
    )
    .join('');

  const enrollmentRows = (enrollmentByYear || [])
    .map(
      (r) => `
      <tr>
        <td><strong>${esc(r.year)}</strong></td>
        <td style="text-align:right;">${Number(r.activeStudents || 0).toLocaleString()}</td>
        <td style="text-align:right;">${Number(r.uniqueActiveStudents || 0).toLocaleString()}</td>
        <td style="text-align:right;">${Number(r.graduatedStudents || 0).toLocaleString()}</td>
      </tr>
    `
    )
    .join('');

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Executive Institutional Analytics Report</title>
  <style>
    * { box-sizing: border-box; }
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #0f172a; margin: 0; padding: 32px; background: #f8fafc; }
    .sheet { max-width: 980px; margin: 0 auto; background: #fff; padding: 36px; border-radius: 12px; box-shadow: 0 4px 24px rgba(15,23,42,0.08); }
    .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #0f172a; padding-bottom: 18px; margin-bottom: 24px; }
    .title { font-size: 22px; font-weight: 800; margin: 0; color: #0f172a; }
    .subtitle { font-size: 12px; color: #475569; margin-top: 4px; }
    .meta { text-align: right; font-size: 11px; color: #475569; line-height: 1.6; }
    .grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin-bottom: 24px; }
    .kpi { border: 1px solid #e2e8f0; border-radius: 8px; padding: 12px 14px; background: #f8fafc; }
    .kpi-label { font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; color: #64748b; }
    .kpi-val { font-size: 20px; font-weight: 800; color: #0f172a; margin-top: 4px; }
    .kpi-sub { font-size: 11px; color: #475569; margin-top: 2px; }
    h2 { font-size: 14px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.04em; color: #1e293b; border-bottom: 1px solid #e2e8f0; padding-bottom: 6px; margin: 24px 0 12px; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; margin-bottom: 16px; }
    th { background: #f1f5f9; text-align: left; padding: 8px 10px; font-size: 10px; text-transform: uppercase; letter-spacing: 0.04em; color: #475569; border-bottom: 1px solid #cbd5e1; }
    td { padding: 8px 10px; border-bottom: 1px solid #e2e8f0; vertical-align: middle; }
    .actions { max-width: 980px; margin: 0 auto 16px; display: flex; justify-content: flex-end; gap: 10px; }
    .btn { background: #2563eb; color: #fff; border: none; padding: 9px 16px; border-radius: 8px; font-weight: 600; font-size: 13px; cursor: pointer; }
    .btn:hover { background: #1d4ed8; }
    .summary-box { background: #eff6ff; border-left: 4px solid #2563eb; padding: 12px 16px; border-radius: 6px; font-size: 12.5px; line-height: 1.6; color: #1e3a8a; margin-bottom: 20px; }
    @media print {
      body { background: #fff; padding: 0; }
      .sheet { box-shadow: none; padding: 0; max-width: none; }
      .actions { display: none; }
    }
  </style>
</head>
<body>
  <div class="actions">
    <button class="btn" onclick="window.print()">Print / Save as PDF</button>
  </div>
  <div class="sheet">
    <div class="header">
      <div>
        <h1 class="title">Institutional Assessment & Analytics Report</h1>
        <div class="subtitle">Executive Governance Brief • Scope: ${esc(scopeLabel)} (${esc(timeRangeLabel)})</div>
      </div>
      <div class="meta">
        <div><strong>Generated:</strong> ${esc(generatedAt)}</div>
        <div><strong>Active Platform Accounts:</strong> ${totalUsers.toLocaleString()}</div>
        <div><strong>Students:</strong> ${activeStudents.toLocaleString()} • <strong>Faculty:</strong> ${facultyCount.toLocaleString()} • <strong>Staff:</strong> ${staffCount.toLocaleString()}</div>
        ${archivedStudents > 0 ? `<div><strong>Graduated / Archived Students:</strong> ${archivedStudents.toLocaleString()}</div>` : ''}
      </div>
    </div>

    <div class="summary-box">
      <strong>Executive Summary:</strong> Across <strong>${stats.totalAttempts.toLocaleString()}</strong> assessment attempts by <strong>${stats.uniqueStudents.toLocaleString()}</strong> unique candidates, the pass rate is <strong>${stats.passRate}%</strong> with a mean score of <strong>${stats.meanScore}%</strong>, median of <strong>${stats.medianScore}%</strong> (IQR ${stats.p25Score}%–${stats.p75Score}%, σ = ${stats.stdDev}). Distinctions (≥80%) account for <strong>${stats.distinctionRate}%</strong>, borderline candidates (40–49%) account for <strong>${stats.borderlineRate}%</strong>, and proctoring integrity stands at <strong>${stats.cleanIntegrityRate}% clean</strong>.
    </div>

    <div class="grid">
      <div class="kpi">
        <div class="kpi-label">Academic Pass Rate</div>
        <div class="kpi-val">${stats.passRate}%</div>
        <div class="kpi-sub">${stats.passCount.toLocaleString()} passed • ${stats.failCount.toLocaleString()} failed</div>
      </div>
      <div class="kpi">
        <div class="kpi-label">Mean / Median Score</div>
        <div class="kpi-val">${stats.meanScore}% / ${stats.medianScore}%</div>
        <div class="kpi-sub">σ = ${stats.stdDev} • Range ${stats.minScore}%–${stats.maxScore}%</div>
      </div>
      <div class="kpi">
        <div class="kpi-label">Proctoring Integrity</div>
        <div class="kpi-val">${stats.cleanIntegrityRate}% Clean</div>
        <div class="kpi-sub">${securityStats.totalFlaggedCheated} flagged • ${securityStats.totalTabSwitches} tab switches</div>
      </div>
      <div class="kpi">
        <div class="kpi-label">Catalog & Cohorts</div>
        <div class="kpi-val">${publishedQuizzes} / ${totalQuizzes} Live</div>
        <div class="kpi-sub">${cohortStats.honorRollCount} Honor Roll • ${cohortStats.atRiskCount} At-Risk</div>
      </div>
    </div>

    <h2>1. Grade Distribution Curve</h2>
    <table>
      <thead>
        <tr>
          <th style="width:28%;">Grade Band</th>
          <th style="width:16%;text-align:right;">Submissions</th>
          <th style="width:16%;text-align:right;">Share</th>
          <th style="width:40%;">Distribution</th>
        </tr>
      </thead>
      <tbody>${gradeRows}</tbody>
    </table>

    ${
      subjectRows
        ? `<h2>2. Subject / Department Scorecard</h2>
           <table>
             <thead>
               <tr>
                 <th>Subject</th>
                 <th style="text-align:right;">Quizzes</th>
                 <th style="text-align:right;">Attempts</th>
                 <th style="text-align:right;">Mean</th>
                 <th style="text-align:right;">Pass Rate</th>
                 <th style="text-align:right;">Distinction</th>
               </tr>
             </thead>
             <tbody>${subjectRows}</tbody>
           </table>`
        : ''
    }

    ${
      benchmarkRows
        ? `<h2>3. Assessment Benchmarks</h2>
           <table>
             <thead>
               <tr>
                 <th>Assessment</th>
                 <th style="text-align:right;">Attempts</th>
                 <th style="text-align:right;">Mean</th>
                 <th style="text-align:right;">Median</th>
                 <th style="text-align:right;">Pass Rate</th>
                 <th style="text-align:right;">Pass / Fail</th>
               </tr>
             </thead>
             <tbody>${benchmarkRows}</tbody>
           </table>`
        : ''
    }
    <h2>4. Platform User & Staff Composition</h2>
    <table>
      <thead>
        <tr>
          <th>Role Category</th>
          <th style="text-align:right;">Active Accounts</th>
          <th style="text-align:right;">Share of Active</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td><strong>Students (Active Enrolled)</strong></td>
          <td style="text-align:right;">${activeStudents.toLocaleString()}</td>
          <td style="text-align:right;">${totalUsers > 0 ? ((activeStudents / totalUsers) * 100).toFixed(1) : '0.0'}%</td>
        </tr>
        <tr>
          <td><strong>Faculty / Lecturers</strong></td>
          <td style="text-align:right;">${facultyCount.toLocaleString()}</td>
          <td style="text-align:right;">${totalUsers > 0 ? ((facultyCount / totalUsers) * 100).toFixed(1) : '0.0'}%</td>
        </tr>
        <tr>
          <td><strong>Moderators</strong></td>
          <td style="text-align:right;">${moderatorsCount.toLocaleString()}</td>
          <td style="text-align:right;">${totalUsers > 0 ? ((moderatorsCount / totalUsers) * 100).toFixed(1) : '0.0'}%</td>
        </tr>
        <tr>
          <td><strong>Administrators</strong></td>
          <td style="text-align:right;">${adminsCount.toLocaleString()}</td>
          <td style="text-align:right;">${totalUsers > 0 ? ((adminsCount / totalUsers) * 100).toFixed(1) : '0.0'}%</td>
        </tr>
        <tr>
          <td><strong>Super Administrators</strong></td>
          <td style="text-align:right;">${superAdminsCount.toLocaleString()}</td>
          <td style="text-align:right;">${totalUsers > 0 ? ((superAdminsCount / totalUsers) * 100).toFixed(1) : '0.0'}%</td>
        </tr>
      </tbody>
    </table>

    ${
      enrollmentRows
        ? `<h2>5. Student Intake & Enrollment by Join Year</h2>
           <table>
             <thead>
               <tr>
                 <th>Join Year</th>
                 <th style="text-align:right;">Active Enrolled</th>
                 <th style="text-align:right;">Unique Active IDs</th>
                 <th style="text-align:right;">Graduated / Archived</th>
               </tr>
             </thead>
             <tbody>${enrollmentRows}</tbody>
           </table>`
        : ''
    }
  </div>
</body>
</html>`;

  const win = window.open('', '_blank', 'width=1080,height=820');
  if (win) {
    win.document.open();
    win.document.write(html);
    win.document.close();
  }
}

