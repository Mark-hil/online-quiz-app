import { useMemo } from 'react';
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import {
  CheckCircle2,
  XCircle,
  TrendingUp,
  ShieldAlert,
  ShieldCheck,
  Clock,
  BarChart3,
} from 'lucide-react';
import Card from '../../../components/ui/Card';
import { getLetterGrade, parseNumericScore } from '../../../utils/academicExportUtils';

export type StandingFilterType = 'all' | 'passed' | 'failed' | 'in_progress' | 'flagged';

interface QuizPerformanceChartsProps {
  attempts: Array<{
    id: string;
    status: string;
    score?: number | null;
    cheated?: boolean;
    tab_switch_count?: number;
  }>;
  standingFilter: StandingFilterType;
  onStandingFilterChange: (filter: StandingFilterType) => void;
}

export default function QuizPerformanceCharts({
  attempts,
  standingFilter,
  onStandingFilterChange,
}: QuizPerformanceChartsProps) {
  const analytics = useMemo(() => {
    const total = attempts.length;
    let passed = 0;
    let failed = 0;
    let inProgress = 0;
    let pendingGrade = 0;
    let flaggedCheated = 0;
    let tabWarned = 0;
    let clean = 0;

    const scores: number[] = [];
    const gradeCounts = { A: 0, B: 0, C: 0, D: 0, F: 0 };
    const scoreBands = [
      { band: '0–29%', min: 0, max: 29.99, count: 0, color: '#ef4444' },
      { band: '30–49%', min: 30, max: 49.99, count: 0, color: '#f97316' },
      { band: '50–64%', min: 50, max: 64.99, count: 0, color: '#f59e0b' },
      { band: '65–79%', min: 65, max: 79.99, count: 0, color: '#3b82f6' },
      { band: '80–100%', min: 80, max: 100, count: 0, color: '#10b981' },
    ];

    for (const a of attempts) {
      const numScore = parseNumericScore(a.score);
      const isInProgress = a.status === 'in_progress';

      if (a.cheated) {
        flaggedCheated++;
      } else if ((a.tab_switch_count || 0) > 0) {
        tabWarned++;
      } else {
        clean++;
      }

      if (numScore !== null) {
        scores.push(numScore);
        if (numScore >= 50) passed++;
        else failed++;

        const { grade } = getLetterGrade(numScore);
        if (grade in gradeCounts) {
          gradeCounts[grade as keyof typeof gradeCounts]++;
        }

        const bucket = scoreBands.find((b) => numScore >= b.min && numScore <= b.max);
        if (bucket) bucket.count++;
      } else if (isInProgress) {
        inProgress++;
      } else {
        pendingGrade++;
      }
    }

    const gradedCount = passed + failed;
    const completedCount = total - inProgress;
    const passRate = gradedCount > 0 ? Math.round((passed / gradedCount) * 1000) / 10 : 0;
    const failRate = gradedCount > 0 ? Math.round((failed / gradedCount) * 1000) / 10 : 0;
    const completionRate = total > 0 ? Math.round((completedCount / total) * 1000) / 10 : 0;
    const cleanRate = total > 0 ? Math.round(((total - flaggedCheated) / total) * 1000) / 10 : 100;

    const sortedScores = [...scores].sort((a, b) => a - b);
    const mean =
      scores.length > 0
        ? Math.round((scores.reduce((s, v) => s + v, 0) / scores.length) * 10) / 10
        : 0;
    const median =
      sortedScores.length > 0
        ? sortedScores.length % 2 === 1
          ? sortedScores[Math.floor(sortedScores.length / 2)]
          : Math.round(
              ((sortedScores[sortedScores.length / 2 - 1] + sortedScores[sortedScores.length / 2]) / 2) * 10
            ) / 10
        : 0;
    const highest = sortedScores.length > 0 ? Math.round(sortedScores[sortedScores.length - 1] * 10) / 10 : 0;
    const lowest = sortedScores.length > 0 ? Math.round(sortedScores[0] * 10) / 10 : 0;

    const outcomePieData = [
      { name: 'Passed (≥50%)', value: passed, color: '#10b981' },
      { name: 'Failed (<50%)', value: failed, color: '#ef4444' },
      ...(inProgress > 0 ? [{ name: 'In Progress', value: inProgress, color: '#f59e0b' }] : []),
      ...(pendingGrade > 0 ? [{ name: 'Pending Grade', value: pendingGrade, color: '#94a3b8' }] : []),
    ].filter((d) => d.value > 0);

    const gradeBarData = [
      { grade: 'A (80+)', count: gradeCounts.A, color: '#10b981', pct: gradedCount ? Math.round((gradeCounts.A / gradedCount) * 100) : 0 },
      { grade: 'B (70-79)', count: gradeCounts.B, color: '#3b82f6', pct: gradedCount ? Math.round((gradeCounts.B / gradedCount) * 100) : 0 },
      { grade: 'C (60-69)', count: gradeCounts.C, color: '#8b5cf6', pct: gradedCount ? Math.round((gradeCounts.C / gradedCount) * 100) : 0 },
      { grade: 'D (50-59)', count: gradeCounts.D, color: '#f59e0b', pct: gradedCount ? Math.round((gradeCounts.D / gradedCount) * 100) : 0 },
      { grade: 'F (<50)', count: gradeCounts.F, color: '#ef4444', pct: gradedCount ? Math.round((gradeCounts.F / gradedCount) * 100) : 0 },
    ];

    return {
      total,
      passed,
      failed,
      inProgress,
      pendingGrade,
      gradedCount,
      completedCount,
      flaggedCheated,
      tabWarned,
      clean,
      passRate,
      failRate,
      completionRate,
      cleanRate,
      mean,
      median,
      highest,
      lowest,
      outcomePieData,
      gradeBarData,
      scoreBands,
    };
  }, [attempts]);

  if (attempts.length === 0) {
    return null;
  }

  return (
    <div className="space-y-4">
      {/* ─── KPI Rate Cards ──────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <Card className="p-4 border border-emerald-200/80 bg-emerald-50/40">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-800">
              Pass Rate
            </span>
            <CheckCircle2 size={16} className="text-emerald-600" />
          </div>
          <p className="text-2xl font-extrabold text-emerald-700 mt-1">
            {analytics.passRate}%
          </p>
          <p className="text-[11px] text-emerald-800/80 mt-0.5 font-medium">
            {analytics.passed} passed of {analytics.gradedCount} graded
          </p>
        </Card>

        <Card className="p-4 border border-rose-200/80 bg-rose-50/40">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-rose-800">
              Fail Rate
            </span>
            <XCircle size={16} className="text-rose-600" />
          </div>
          <p className="text-2xl font-extrabold text-rose-700 mt-1">
            {analytics.failRate}%
          </p>
          <p className="text-[11px] text-rose-800/80 mt-0.5 font-medium">
            {analytics.failed} failed (&lt;50%)
          </p>
        </Card>

        <Card className="p-4 border border-blue-200/80 bg-blue-50/40">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-blue-800">
              Mean / Median
            </span>
            <TrendingUp size={16} className="text-blue-600" />
          </div>
          <p className="text-2xl font-extrabold text-blue-700 mt-1">
            {analytics.mean}%
          </p>
          <p className="text-[11px] text-blue-800/80 mt-0.5 font-medium">
            Median {analytics.median}% • Range {analytics.lowest}%–{analytics.highest}%
          </p>
        </Card>

        <Card className="p-4 border border-indigo-200/80 bg-indigo-50/40">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-800">
              Completion Rate
            </span>
            <Clock size={16} className="text-indigo-600" />
          </div>
          <p className="text-2xl font-extrabold text-indigo-700 mt-1">
            {analytics.completionRate}%
          </p>
          <p className="text-[11px] text-indigo-800/80 mt-0.5 font-medium">
            {analytics.completedCount}/{analytics.total} submitted • {analytics.inProgress} active
          </p>
        </Card>

        <Card className="p-4 border border-slate-200 bg-slate-50/60 col-span-2 lg:col-span-1">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-700">
              Integrity Rate
            </span>
            {analytics.flaggedCheated > 0 ? (
              <ShieldAlert size={16} className="text-rose-600" />
            ) : (
              <ShieldCheck size={16} className="text-emerald-600" />
            )}
          </div>
          <p className={`text-2xl font-extrabold mt-1 ${analytics.flaggedCheated > 0 ? 'text-amber-700' : 'text-emerald-700'}`}>
            {analytics.cleanRate}%
          </p>
          <p className="text-[11px] text-slate-600 mt-0.5 font-medium">
            {analytics.flaggedCheated} violation{analytics.flaggedCheated === 1 ? '' : 's'} • {analytics.tabWarned} tab alert{analytics.tabWarned === 1 ? '' : 's'}
          </p>
        </Card>
      </div>

      {/* ─── Graphical Charts Grid ───────────────────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Chart 1: Pass / Fail Donut */}
        <Card className="p-4 border border-gray-200">
          <div className="flex items-center justify-between mb-2">
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-gray-800">
                Pass vs. Fail Breakdown
              </h3>
              <p className="text-[11px] text-gray-500">Proportional candidate outcome</p>
            </div>
            <span className="text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
              {analytics.passRate}% Pass
            </span>
          </div>

          <div className="h-52 relative">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={analytics.outcomePieData}
                  cx="50%"
                  cy="50%"
                  innerRadius={52}
                  outerRadius={78}
                  paddingAngle={3}
                  dataKey="value"
                >
                  {analytics.outcomePieData.map((entry, idx) => (
                    <Cell key={idx} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(value: any, name: any) => [
                    `${value} student${Number(value) === 1 ? '' : 's'} (${Math.round((Number(value) / analytics.total) * 100)}%)`,
                    name,
                  ]}
                />
              </PieChart>
            </ResponsiveContainer>
            {/* Center Label */}
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
              <span className="text-xl font-black text-gray-900">{analytics.passRate}%</span>
              <span className="text-[10px] font-bold uppercase text-gray-500">Pass Rate</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-1 text-[11px]">
            {analytics.outcomePieData.map((item) => (
              <div key={item.name} className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: item.color }} />
                <span className="text-gray-700 font-medium">
                  {item.name}: <b>{item.value}</b>
                </span>
              </div>
            ))}
          </div>
        </Card>

        {/* Chart 2: Grade Distribution A-F Bar Chart */}
        <Card className="p-4 border border-gray-200">
          <div className="flex items-center justify-between mb-2">
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-gray-800">
                Grade Distribution (A–F)
              </h3>
              <p className="text-[11px] text-gray-500">Candidates per letter grade tier</p>
            </div>
            <BarChart3 size={16} className="text-indigo-500" />
          </div>

          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics.gradeBarData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="grade" tick={{ fontSize: 10 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 10 }} />
                <Tooltip
                  formatter={(value: any, _name: any, props: any) => [
                    `${value} student${Number(value) === 1 ? '' : 's'} (${props?.payload?.pct ?? 0}%)`,
                    'Candidates',
                  ]}
                />
                <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                  {analytics.gradeBarData.map((entry, idx) => (
                    <Cell key={idx} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {/* Chart 3: Score Band Distribution + Integrity Bar */}
        <Card className="p-4 border border-gray-200 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-2">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-gray-800">
                  Score Range Histogram
                </h3>
                <p className="text-[11px] text-gray-500">Distribution across score brackets</p>
              </div>
              <span className="text-[11px] font-semibold text-blue-700 bg-blue-50 px-2 py-0.5 rounded-full">
                Avg {analytics.mean}%
              </span>
            </div>

            <div className="h-44">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={analytics.scoreBands} margin={{ top: 8, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis dataKey="band" tick={{ fontSize: 10 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 10 }} />
                  <Tooltip
                    formatter={(value: any) => [`${value} student${Number(value) === 1 ? '' : 's'}`, 'Count']}
                  />
                  <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                    {analytics.scoreBands.map((entry, idx) => (
                      <Cell key={idx} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Proctoring Integrity Stacked Bar */}
          <div className="pt-2 border-t border-gray-100 space-y-1.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-bold text-gray-700">Proctoring Integrity</span>
              <span className="text-gray-500">
                {analytics.clean} Clean • {analytics.tabWarned} Tab Alerts • {analytics.flaggedCheated} Flagged
              </span>
            </div>
            <div className="w-full h-2.5 bg-gray-100 rounded-full overflow-hidden flex">
              {analytics.clean > 0 && (
                <div
                  className="bg-emerald-500 h-full"
                  style={{ width: `${(analytics.clean / analytics.total) * 100}%` }}
                  title={`Clean: ${analytics.clean}`}
                />
              )}
              {analytics.tabWarned > 0 && (
                <div
                  className="bg-amber-400 h-full"
                  style={{ width: `${(analytics.tabWarned / analytics.total) * 100}%` }}
                  title={`Tab Switch Alerts: ${analytics.tabWarned}`}
                />
              )}
              {analytics.flaggedCheated > 0 && (
                <div
                  className="bg-rose-500 h-full"
                  style={{ width: `${(analytics.flaggedCheated / analytics.total) * 100}%` }}
                  title={`Cheating Violations: ${analytics.flaggedCheated}`}
                />
              )}
            </div>
          </div>
        </Card>
      </div>

      {/* ─── Quick Filter Pills for the Submissions Table Below ──────────── */}
      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            { id: 'all', label: `All Attempts (${analytics.total})` },
            { id: 'passed', label: `Passed (${analytics.passed})` },
            { id: 'failed', label: `Failed (${analytics.failed})` },
            ...(analytics.inProgress > 0 ? [{ id: 'in_progress', label: `In Progress (${analytics.inProgress})` }] : []),
            ...(analytics.flaggedCheated > 0 ? [{ id: 'flagged', label: `Flagged (${analytics.flaggedCheated})` }] : []),
          ] as Array<{ id: StandingFilterType; label: string }>
        ).map((pill) => {
          const active = standingFilter === pill.id;
          return (
            <button
              key={pill.id}
              type="button"
              onClick={() => onStandingFilterChange(pill.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-all cursor-pointer ${
                active
                  ? pill.id === 'failed' || pill.id === 'flagged'
                    ? 'bg-rose-600 text-white border-rose-600'
                    : pill.id === 'passed'
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'
              }`}
            >
              {pill.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

