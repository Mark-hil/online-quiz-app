// ─── Academic Export Utilities ──────────────────────────────────────────────
// Generates official CSV broadsheets and print/PDF institutional examination reports

export interface AcademicCandidateRow {
  student_name: string;
  student_email: string;
  index_number?: string;
  score: number | string | null;
  status: string;
  started_at?: string;
  submitted_at?: string;
  cheated?: boolean;
  cheating_reason?: string;
  tab_switch_count?: number;
  copy_attempts?: number;
  right_click_count?: number;
  cohort_session?: string;
}

export interface AcademicCourseMetadata {
  title: string;
  subject?: string;
  academic_year: string;
  semester: string;
  lecturer_name: string;
  lecturer_email?: string;
  reviewer_name?: string;
  status?: string;
  submitted_at?: string;
  reviewed_at?: string;
  submission_notes?: string;
  review_notes?: string;
}

export const parseNumericScore = (score: number | string | null | undefined): number | null => {
  if (score === null || score === undefined || score === '') return null;
  const num = typeof score === 'number' ? score : parseFloat(String(score));
  return isNaN(num) ? null : num;
};

export const getLetterGrade = (score: number | string | null | undefined): { grade: string; remark: string; pass: boolean } => {
  const num = parseNumericScore(score);
  if (num === null) return { grade: 'N/A', remark: 'Ungraded', pass: false };
  if (num >= 80) return { grade: 'A', remark: 'Excellent', pass: true };
  if (num >= 70) return { grade: 'B', remark: 'Very Good', pass: true };
  if (num >= 60) return { grade: 'C', remark: 'Good', pass: true };
  if (num >= 50) return { grade: 'D', remark: 'Pass', pass: true };
  return { grade: 'F', remark: 'Fail', pass: false };
};

// ─── Official CSV Broadsheet Export ─────────────────────────────────────────

export function exportAcademicBroadsheetCSV(
  meta: AcademicCourseMetadata,
  candidates: AcademicCandidateRow[]
) {
  const headers = [
    'Index Number',
    'Student Full Name',
    'Email Address',
    'Cohort / Session',
    'Course Title',
    'Subject',
    'Academic Year',
    'Semester',
    'Raw Score (%)',
    'Letter Grade',
    'Academic Standing',
    'Proctoring Integrity',
    'Submitted At',
  ];

  const rows = candidates.map((c) => {
    const numScore = parseNumericScore(c.score);
    const rawScore = numScore !== null ? Math.round(numScore * 10) / 10 : 0;
    const { grade, remark, pass } = getLetterGrade(c.score);
    const proctoring = c.cheated
      ? `VIOLATION: ${c.cheating_reason || 'Cheating detected'}`
      : (c.tab_switch_count || 0) > 0
      ? `Flagged (${c.tab_switch_count} tab switches)`
      : 'Clean / Cleared';

    const subDate = c.submitted_at
      ? new Date(c.submitted_at).toLocaleString()
      : 'Not submitted';

    return [
      c.index_number || 'N/A',
      c.student_name,
      c.student_email,
      c.cohort_session || 'Main Cohort',
      meta.title,
      meta.subject || 'General',
      meta.academic_year,
      meta.semester,
      `${rawScore}%`,
      grade,
      pass ? `PASS (${remark})` : `FAIL (${remark})`,
      proctoring,
      subDate,
    ];
  });

  const csvContent =
    'data:text/csv;charset=utf-8,\uFEFF' +
    [
      headers.join(','),
      ...rows.map((row) =>
        row
          .map((cell) => {
            const str = String(cell ?? '');
            return `"${str.replace(/"/g, '""')}"`;
          })
          .join(',')
      ),
    ].join('\n');

  const cleanTitle = (meta.title || 'Course').replace(/[^a-zA-Z0-9]/g, '_');
  const filename = `Official_Broadsheet_${cleanTitle}_${meta.academic_year.replace(/\//g, '-')}_${meta.semester.replace(/\s+/g, '_')}.csv`;

  const encodedUri = encodeURI(csvContent);
  const link = document.createElement('a');
  link.setAttribute('href', encodedUri);
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

// ─── Printable Official Examination Dossier (PDF / Print-Ready) ─────────────

export function printAcademicDossierReport(
  meta: AcademicCourseMetadata,
  candidates: AcademicCandidateRow[]
) {
  const total = candidates.length;
  const scores = candidates
    .map((c) => parseNumericScore(c.score))
    .filter((s): s is number => s !== null);
  const passed = candidates.filter((c) => {
    const s = parseNumericScore(c.score);
    return s !== null && s >= 50;
  }).length;
  const failed = total - passed;
  const passRate = total > 0 ? Math.round((passed / total) * 100) : 0;
  const avgScore =
    scores.length > 0
      ? (scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(1)
      : '0.0';
  const highestScore = scores.length > 0 ? Math.max(...scores) : 0;
  const lowestScore = scores.length > 0 ? Math.min(...scores) : 0;

  const gradeCounts = { A: 0, B: 0, C: 0, D: 0, F: 0 };
  candidates.forEach((c) => {
    const { grade } = getLetterGrade(c.score);
    if (grade in gradeCounts) {
      gradeCounts[grade as keyof typeof gradeCounts]++;
    }
  });

  const printWindow = window.open('', '_blank');
  if (!printWindow) {
    alert('Please allow popups to generate the printable official grade dossier.');
    return;
  }

  const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>Official Academic Dossier - ${meta.title}</title>
  <style>
    @page {
      size: A4 portrait;
      margin: 18mm 15mm;
    }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
      color: #111827;
      background: #ffffff;
      margin: 0;
      padding: 24px;
      font-size: 11pt;
      line-height: 1.4;
    }
    .header {
      border-bottom: 2px solid #1e3a8a;
      padding-bottom: 12px;
      margin-bottom: 20px;
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
    }
    .inst-title {
      font-size: 18pt;
      font-weight: 800;
      color: #1e3a8a;
      letter-spacing: -0.5px;
      margin: 0 0 4px 0;
      text-transform: uppercase;
    }
    .inst-sub {
      font-size: 10pt;
      color: #4b5563;
      font-weight: 600;
      margin: 0;
      text-transform: uppercase;
      letter-spacing: 1px;
    }
    .badge {
      display: inline-block;
      padding: 4px 10px;
      border-radius: 4px;
      font-size: 8.5pt;
      font-weight: 700;
      text-transform: uppercase;
      background: #eff6ff;
      color: #1e40af;
      border: 1px solid #bfdbfe;
    }
    .meta-grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 10px 24px;
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 6px;
      padding: 14px 18px;
      margin-bottom: 20px;
      font-size: 9.5pt;
    }
    .meta-item {
      display: flex;
      justify-content: space-between;
      border-bottom: 1px dotted #cbd5e1;
      padding-bottom: 4px;
    }
    .meta-label {
      color: #64748b;
      font-weight: 600;
    }
    .meta-val {
      color: #0f172a;
      font-weight: 700;
    }
    .stats-bar {
      display: grid;
      grid-template-columns: repeat(5, 1fr);
      gap: 10px;
      margin-bottom: 22px;
    }
    .stat-card {
      border: 1px solid #e2e8f0;
      border-radius: 6px;
      padding: 10px 12px;
      text-align: center;
      background: #ffffff;
    }
    .stat-num {
      font-size: 16pt;
      font-weight: 800;
      color: #0f172a;
      margin-top: 2px;
    }
    .stat-lbl {
      font-size: 8pt;
      text-transform: uppercase;
      color: #64748b;
      font-weight: 700;
      letter-spacing: 0.5px;
    }
    .grade-bar {
      display: flex;
      background: #f1f5f9;
      border-radius: 6px;
      padding: 8px 14px;
      margin-bottom: 22px;
      justify-content: space-between;
      font-size: 9pt;
      font-weight: 700;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 30px;
      font-size: 9pt;
    }
    th {
      background: #f1f5f9;
      border-bottom: 2px solid #cbd5e1;
      padding: 8px 10px;
      text-align: left;
      font-weight: 700;
      color: #334155;
      text-transform: uppercase;
      font-size: 8pt;
    }
    td {
      padding: 7px 10px;
      border-bottom: 1px solid #e2e8f0;
      color: #1e293b;
    }
    tr:nth-child(even) td {
      background: #fafafa;
    }
    .grade-badge {
      display: inline-block;
      padding: 2px 6px;
      border-radius: 3px;
      font-weight: 800;
      font-size: 8.5pt;
    }
    .grade-A { background: #dcfce7; color: #166534; }
    .grade-B { background: #dbeafe; color: #1e40af; }
    .grade-C { background: #f3e8ff; color: #6b21a8; }
    .grade-D { background: #fef3c7; color: #92400e; }
    .grade-F { background: #fee2e2; color: #991b1b; }
    .sign-section {
      margin-top: 40px;
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 40px;
      page-break-inside: avoid;
    }
    .sign-box {
      border-top: 1px solid #475569;
      padding-top: 10px;
    }
    .sign-title {
      font-size: 9.5pt;
      font-weight: 700;
      color: #0f172a;
      margin-bottom: 4px;
    }
    .sign-desc {
      font-size: 8.5pt;
      color: #64748b;
    }
    .watermark {
      text-align: center;
      margin-top: 30px;
      font-size: 8pt;
      color: #94a3b8;
      border-top: 1px solid #f1f5f9;
      padding-top: 10px;
    }
    @media print {
      body { padding: 0; }
      .no-print { display: none; }
    }
  </style>
</head>
<body>
  <div class="no-print" style="margin-bottom: 20px; text-align: right;">
    <button onclick="window.print()" style="padding: 8px 16px; background: #2563eb; color: #fff; font-weight: bold; border: none; border-radius: 6px; cursor: pointer;">
      🖨️ Print / Save to PDF
    </button>
  </div>

  <div class="header">
    <div>
      <h1 class="inst-title">Smart Examination Board</h1>
      <p class="inst-sub">Office of Academic Affairs & Examination Records</p>
    </div>
    <div style="text-align: right;">
      <span class="badge">Official Grade Broadsheet</span>
      <p style="margin: 4px 0 0 0; font-size: 8pt; color: #64748b;">Generated: ${new Date().toLocaleDateString()}</p>
    </div>
  </div>

  <div class="meta-grid">
    <div class="meta-item">
      <span class="meta-label">Course / Assessment:</span>
      <span class="meta-val">${meta.title}</span>
    </div>
    <div class="meta-item">
      <span class="meta-label">Academic Term:</span>
      <span class="meta-val">${meta.academic_year} • ${meta.semester}</span>
    </div>
    <div class="meta-item">
      <span class="meta-label">Subject / Faculty:</span>
      <span class="meta-val">${meta.subject || 'General Studies'}</span>
    </div>
    <div class="meta-item">
      <span class="meta-label">Course Lecturer:</span>
      <span class="meta-val">${meta.lecturer_name}</span>
    </div>
    <div class="meta-item">
      <span class="meta-label">Transmission Status:</span>
      <span class="meta-val" style="color: #1e40af; text-transform: uppercase;">${(meta.status || 'Verified').replace('_', ' ')}</span>
    </div>
    <div class="meta-item">
      <span class="meta-label">Verification Officer:</span>
      <span class="meta-val">${meta.reviewer_name || 'Academic Registrar'}</span>
    </div>
  </div>

  <div class="stats-bar" style="grid-template-columns: repeat(6, 1fr);">
    <div class="stat-card">
      <div class="stat-lbl">Candidates Sat</div>
      <div class="stat-num">${total}</div>
    </div>
    <div class="stat-card">
      <div class="stat-lbl">Passed</div>
      <div class="stat-num" style="color: #166534;">${passed}</div>
    </div>
    <div class="stat-card">
      <div class="stat-lbl">Failed</div>
      <div class="stat-num" style="color: #991b1b;">${failed}</div>
    </div>
    <div class="stat-card">
      <div class="stat-lbl">Pass Rate</div>
      <div class="stat-num" style="color: #166534;">${passRate}%</div>
    </div>
    <div class="stat-card">
      <div class="stat-lbl">Class Mean</div>
      <div class="stat-num" style="color: #1e40af;">${avgScore}%</div>
    </div>
    <div class="stat-card">
      <div class="stat-lbl">Score Range</div>
      <div class="stat-num" style="font-size: 13pt;">${lowestScore}% - ${highestScore}%</div>
    </div>
  </div>

  <div class="grade-bar">
    <span>Grade Curve Summary:</span>
    <span style="color: #166534;">Tier A (≥80%): <b>${gradeCounts.A}</b></span>
    <span style="color: #1e40af;">Tier B (70-79%): <b>${gradeCounts.B}</b></span>
    <span style="color: #6b21a8;">Tier C (60-69%): <b>${gradeCounts.C}</b></span>
    <span style="color: #92400e;">Tier D (50-59%): <b>${gradeCounts.D}</b></span>
    <span style="color: #991b1b;">Tier F (&lt;50%): <b>${gradeCounts.F}</b></span>
  </div>

  <table>
    <thead>
      <tr>
        <th style="width: 35px;">#</th>
        <th>Index Number</th>
        <th>Candidate Name</th>
        <th>Cohort / Session</th>
        <th style="width: 80px;">Score</th>
        <th style="width: 70px;">Grade</th>
        <th style="width: 90px;">Standing</th>
        <th>Proctoring Status</th>
      </tr>
    </thead>
    <tbody>
      ${candidates
        .map((c, i) => {
          const numScore = parseNumericScore(c.score);
          const raw = numScore !== null ? Math.round(numScore * 10) / 10 : 0;
          const { grade, remark, pass } = getLetterGrade(c.score);
          const proctoring = c.cheated
            ? '⚠️ Cheating Flagged'
            : (c.tab_switch_count || 0) > 0
            ? `⚠️ ${c.tab_switch_count} tab switches`
            : '✓ Cleared';

          return `
            <tr>
              <td>${i + 1}</td>
              <td style="font-family: monospace; font-weight: 700;">${c.index_number || 'N/A'}</td>
              <td style="font-weight: 600;">${c.student_name}</td>
              <td style="font-size: 8.5pt; color: #475569;">${c.cohort_session || 'Main Cohort'}</td>
              <td><b>${raw}%</b></td>
              <td><span class="grade-badge grade-${grade}">${grade}</span></td>
              <td style="color: ${pass ? '#166534' : '#991b1b'}; font-weight: 700;">
                ${pass ? `PASS (${remark})` : `FAIL (${remark})`}
              </td>
              <td style="font-size: 8pt; color: ${c.cheated ? '#dc2626' : '#475569'};">${proctoring}</td>
            </tr>
          `;
        })
        .join('')}
    </tbody>
  </table>

  <div class="sign-section">
    <div class="sign-box">
      <div class="sign-title">Internal Examiner / Lecturer Certification</div>
      <div class="sign-desc">Name: <b>${meta.lecturer_name}</b></div>
      <div class="sign-desc" style="margin-top: 14px;">Signature: __________________________  Date: ____________</div>
    </div>
    <div class="sign-box">
      <div class="sign-title">Academic Affairs Officer / Dean Approval</div>
      <div class="sign-desc">Name: <b>${meta.reviewer_name || 'Academic Registrar'}</b></div>
      <div class="sign-desc" style="margin-top: 14px;">Signature: __________________________  Date: ____________</div>
    </div>
  </div>

  <div class="watermark">
    This document constitutes an official certified transcript record of the Smart Online Examination System. Any unauthorized alteration renders it null and void.
  </div>
</body>
</html>
  `;

  printWindow.document.open();
  printWindow.document.write(html);
  printWindow.document.close();
}

export interface PlatformImpactReportData {
  lifetimeStudentsServed: number;
  lifetimeUniqueStudentsServed: number;
  activeStudents: number;
  archivedStudents: number;
  lifetimeExamsDelivered: number;
  lifetimeAnswersGraded: number;
  cohortsCompleted: number;
  totalQuizzes?: number;
  totalLecturers?: number;
  cohortHistory?: Array<{
    id: string;
    label: string;
    archivedAt: string;
    rawStudentsCount: number;
    uniqueStudentsCount: number;
    studentsCountAdded: number;
    attemptsCount: number;
    answersCount: number;
  }>;
}

export function printPlatformTractionReport(data: PlatformImpactReportData) {
  const printWindow = window.open('', '_blank');
  if (!printWindow) {
    alert('Please allow popups to generate the Printable Institutional Traction & Impact Dossier.');
    return;
  }

  const cohorts = Array.isArray(data.cohortHistory) ? data.cohortHistory : [];

  const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>Platform Institutional Traction & Impact Dossier</title>
  <style>
    @page {
      size: A4 portrait;
      margin: 16mm 15mm;
    }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
      color: #0f172a;
      background: #ffffff;
      margin: 0;
      padding: 24px;
      font-size: 10.5pt;
      line-height: 1.5;
    }
    .header {
      border-bottom: 3px solid #1e3a8a;
      padding-bottom: 14px;
      margin-bottom: 22px;
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
    }
    .title {
      font-size: 19pt;
      font-weight: 800;
      color: #1e3a8a;
      margin: 0 0 4px 0;
      letter-spacing: -0.5px;
      text-transform: uppercase;
    }
    .subtitle {
      font-size: 10pt;
      font-weight: 700;
      color: #475569;
      margin: 0;
      text-transform: uppercase;
      letter-spacing: 0.8px;
    }
    .badge {
      display: inline-block;
      padding: 5px 12px;
      border-radius: 999px;
      font-size: 8.5pt;
      font-weight: 800;
      text-transform: uppercase;
      background: #ecfdf5;
      color: #065f46;
      border: 1px solid #a7f3d0;
    }
    .hero-box {
      background: linear-gradient(135deg, #0f172a 0%, #1e3a8a 100%);
      color: #ffffff;
      border-radius: 12px;
      padding: 20px 24px;
      margin-bottom: 22px;
    }
    .hero-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 16px;
      margin-top: 12px;
    }
    .hero-stat {
      background: rgba(255, 255, 255, 0.1);
      border: 1px solid rgba(255, 255, 255, 0.2);
      border-radius: 8px;
      padding: 12px 14px;
      text-align: center;
    }
    .hero-num {
      font-size: 20pt;
      font-weight: 900;
      color: #38bdf8;
    }
    .hero-lbl {
      font-size: 8pt;
      text-transform: uppercase;
      letter-spacing: 0.6px;
      color: #e2e8f0;
      font-weight: 700;
      margin-top: 2px;
    }
    .section-title {
      font-size: 12pt;
      font-weight: 800;
      color: #1e3a8a;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      border-bottom: 1px solid #e2e8f0;
      padding-bottom: 6px;
      margin: 22px 0 12px 0;
    }
    .features-grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 12px;
      margin-bottom: 20px;
    }
    .feature-card {
      border: 1px solid #e2e8f0;
      background: #f8fafc;
      border-radius: 8px;
      padding: 12px 14px;
    }
    .feature-card h4 {
      margin: 0 0 4px 0;
      font-size: 10pt;
      color: #0f172a;
    }
    .feature-card p {
      margin: 0;
      font-size: 9pt;
      color: #475569;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      font-size: 9.5pt;
      margin-bottom: 24px;
    }
    th {
      background: #f1f5f9;
      border-bottom: 2px solid #cbd5e1;
      padding: 8px 10px;
      text-align: left;
      font-weight: 700;
      color: #334155;
      text-transform: uppercase;
      font-size: 8pt;
    }
    td {
      padding: 8px 10px;
      border-bottom: 1px solid #e2e8f0;
      color: #1e293b;
    }
    .footer {
      margin-top: 32px;
      padding-top: 12px;
      border-top: 1px solid #e2e8f0;
      text-align: center;
      font-size: 8.5pt;
      color: #64748b;
    }
    @media print {
      body { padding: 0; }
      .no-print { display: none; }
    }
  </style>
</head>
<body>
  <div class="no-print" style="margin-bottom: 18px; text-align: right;">
    <button onclick="window.print()" style="padding: 8px 16px; background: #2563eb; color: #fff; font-weight: bold; border: none; border-radius: 6px; cursor: pointer;">
      🖨️ Print / Save Pitch Dossier as PDF
    </button>
  </div>

  <div class="header">
    <div>
      <h1 class="title">Smart Online Examination System</h1>
      <p class="subtitle">Verified Institutional Deployment & Platform Traction Dossier</p>
    </div>
    <div style="text-align: right;">
      <span class="badge">Verified Impact Record</span>
      <p style="margin: 4px 0 0 0; font-size: 8.5pt; color: #64748b;">Issued: ${new Date().toLocaleDateString()}</p>
    </div>
  </div>

  <div class="hero-box">
    <div style="font-size: 11pt; font-weight: 700; color: #bae6fd; text-transform: uppercase; letter-spacing: 0.8px;">
      Cumulative Institutional Utilization & Student Reach
    </div>
    <div class="hero-grid">
      <div class="hero-stat">
        <div class="hero-num">${data.lifetimeStudentsServed.toLocaleString()}</div>
        <div class="hero-lbl">Lifetime Students Served</div>
      </div>
      <div class="hero-stat">
        <div class="hero-num">${data.lifetimeExamsDelivered.toLocaleString()}</div>
        <div class="hero-lbl">Exams Delivered</div>
      </div>
      <div class="hero-stat">
        <div class="hero-num">${data.lifetimeAnswersGraded.toLocaleString()}</div>
        <div class="hero-lbl">Questions Auto-Graded</div>
      </div>
      <div class="hero-stat">
        <div class="hero-num">${Math.max(1, data.cohortsCompleted + (data.activeStudents > 0 ? 1 : 0))}</div>
        <div class="hero-lbl">Academic Cohorts</div>
      </div>
    </div>
  </div>

  <div class="section-title">Roster & Cohort Breakdown</div>
  <table>
    <thead>
      <tr>
        <th>Metric Category</th>
        <th>Verified Count</th>
        <th>Institutional Status</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td><b>Cumulative Lifetime Students Served</b></td>
        <td><b>${data.lifetimeStudentsServed.toLocaleString()} Students</b></td>
        <td>Verified All-Time Platform Reach</td>
      </tr>
      <tr>
        <td><b>Graduated / Archived Cohort Students</b></td>
        <td>${data.archivedStudents.toLocaleString()} Students (${data.cohortsCompleted} Completed Cohort${data.cohortsCompleted === 1 ? '' : 's'})</td>
        <td>Completed & Archived in Permanent Ledger</td>
      </tr>
      <tr>
        <td><b>Currently Active Enrolled Students</b></td>
        <td>${data.activeStudents.toLocaleString()} Students</td>
        <td>${data.activeStudents === 0 ? 'Clean Slate — Ready for New Term / School Rollout' : 'Active Current Term Roster'}</td>
      </tr>
      <tr>
        <td><b>Cumulative Examinations & Responses Graded</b></td>
        <td>${data.lifetimeExamsDelivered.toLocaleString()} Exam Sittings • ${data.lifetimeAnswersGraded.toLocaleString()} Graded Responses</td>
        <td>100% Automated Grading & Broadsheet Verification</td>
      </tr>
    </tbody>
  </table>

  ${
    cohorts.length > 0
      ? `
    <div class="section-title">Completed Academic Cohort Ledger</div>
    <table>
      <thead>
        <tr>
          <th>#</th>
          <th>Cohort / Academic Session</th>
          <th>Students Served</th>
          <th>Exam Sittings</th>
          <th>Responses Graded</th>
          <th>Archived Date</th>
        </tr>
      </thead>
      <tbody>
        ${cohorts
          .map(
            (c, i) => `
          <tr>
            <td>${i + 1}</td>
            <td><b>${c.label}</b></td>
            <td><b>${(c.studentsCountAdded || c.uniqueStudentsCount || c.rawStudentsCount).toLocaleString()}</b></td>
            <td>${(c.attemptsCount || 0).toLocaleString()}</td>
            <td>${(c.answersCount || 0).toLocaleString()}</td>
            <td>${new Date(c.archivedAt).toLocaleDateString()}</td>
          </tr>
        `
          )
          .join('')}
      </tbody>
    </table>
  `
      : ''
  }

  <div class="section-title">Enterprise CBT Capabilities & Governance Architecture</div>
  <div class="features-grid">
    <div class="feature-card">
      <h4>🛡️ Multi-Cohort Anti-Leak Question Pooling</h4>
      <p>Dynamic stratified random question bank draws with 6-digit invigilator session PINs and zero-overlap cohort partitioning.</p>
    </div>
    <div class="feature-card">
      <h4>🔒 Proctoring & Safe Exam Browser (SEB)</h4>
      <p>Cryptographic SEB verification, tab-switch & copy-paste telemetry, live invigilator time extensions, and instant disconnect recovery.</p>
    </div>
    <div class="feature-card">
      <h4>📊 Official Academic Registry & Broadsheets</h4>
      <p>Automated grading, empirical item difficulty calibration, lecturer-to-registry result transmission, and 1-click CSV/PDF broadsheets.</p>
    </div>
    <div class="feature-card">
      <h4>⚖️ 5-Tier Role Governance & Forensic Audit Ledger</h4>
      <p>Strict separation of duties across Student, Lecturer, Moderator, Academic Officer, and Super Admin with tamper-evident IP/device logs.</p>
    </div>
  </div>

  <div class="footer">
    Certified Platform Utilization & Impact Dossier • Generated by Smart Online Examination System
  </div>
</body>
</html>
  `;

  printWindow.document.open();
  printWindow.document.write(html);
  printWindow.document.close();
}
