import {
  TrendingUp,
  Award,
  AlertTriangle,
  ShieldCheck,
  Clock,
  BarChart2,
  Sparkles,
  CheckCircle2,
  Target,
} from 'lucide-react';
import Card from '../../../components/ui/Card';
import Badge from '../../../components/ui/Badge';

export interface DeepStatistics {
  totalAttempts: number;
  completedAttempts: number;
  inProgressCount: number;
  totalGraded: number;
  uniqueStudents: number;
  meanScore: number;
  medianScore: number;
  p25Score: number;
  p75Score: number;
  stdDev: number;
  minScore: number;
  maxScore: number;
  distinctionCount: number;
  distinctionRate: number;
  passCount: number;
  passRate: number;
  borderlineCount: number;
  borderlineRate: number;
  failCount: number;
  failRate: number;
  avgDurationMinutes: number;
  completionRate: number;
  cleanIntegrityCount: number;
  cleanIntegrityRate: number;
}

interface ExecutiveIntelligencePanelProps {
  stats: DeepStatistics;
  benchmarks: any[];
  selectedQuizTitle?: string | null;
  timeRangeLabel: string;
  onSelectQuiz?: (quizId: string) => void;
}

export default function ExecutiveIntelligencePanel({
  stats,
  benchmarks,
  selectedQuizTitle,
  timeRangeLabel,
  onSelectQuiz,
}: ExecutiveIntelligencePanelProps) {
  const activeBenchmarks = (benchmarks || []).filter(
    (b: any) => Number(b.total_attempts || 0) > 0 && b.avg_score !== null
  );

  const topQuiz =
    activeBenchmarks.length > 0
      ? [...activeBenchmarks].sort(
          (a, b) => Number(b.pass_rate ?? b.avg_score ?? 0) - Number(a.pass_rate ?? a.avg_score ?? 0)
        )[0]
      : null;

  const attentionQuiz =
    activeBenchmarks.length > 1
      ? [...activeBenchmarks].sort(
          (a, b) => Number(a.pass_rate ?? a.avg_score ?? 0) - Number(b.pass_rate ?? b.avg_score ?? 0)
        )[0]
      : null;

  const skewNote =
    stats.totalGraded === 0
      ? 'No graded submissions yet in this scope.'
      : stats.medianScore > stats.meanScore + 3
        ? 'Scores are negatively skewed (majority performed above the mean, with a few low outliers).'
        : stats.meanScore > stats.medianScore + 3
          ? 'Scores are positively skewed (high-scoring outliers are pulling the mean above the median).'
          : 'Score distribution is well-balanced around the institutional mean.';

  const healthStatus =
    stats.totalGraded === 0
      ? { label: 'Awaiting Data', color: 'bg-slate-100 text-slate-700 border-slate-200' }
      : stats.passRate >= 75 && stats.cleanIntegrityRate >= 90
        ? { label: 'Strong Institutional Health', color: 'bg-emerald-50 text-emerald-700 border-emerald-200' }
        : stats.passRate >= 55
          ? { label: 'Moderate Performance', color: 'bg-amber-50 text-amber-700 border-amber-200' }
          : { label: 'Intervention Recommended', color: 'bg-rose-50 text-rose-700 border-rose-200' };

  return (
    <div className="space-y-4">
      {/* Automated Executive Narrative Brief */}
      <Card className="border border-indigo-200/80 bg-gradient-to-br from-slate-50 via-white to-indigo-50/40 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
          <div className="space-y-2 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-indigo-700">
                <Sparkles size={14} className="text-indigo-600" />
                Automated Executive Brief
              </span>
              <span className="text-xs text-slate-400">•</span>
              <span className="text-xs font-medium text-slate-600">
                Scope: {selectedQuizTitle || 'All Institutional Assessments'} ({timeRangeLabel})
              </span>
              <Badge variant="secondary" className={`text-[11px] border ${healthStatus.color}`}>
                {healthStatus.label}
              </Badge>
            </div>

            {stats.totalAttempts > 0 ? (
              <p className="text-sm text-slate-700 leading-relaxed">
                Across{' '}
                <strong className="text-slate-900">
                  {stats.totalAttempts.toLocaleString()} assessment attempts
                </strong>{' '}
                by{' '}
                <strong className="text-slate-900">
                  {stats.uniqueStudents.toLocaleString()} unique candidates
                </strong>
                , the institutional pass rate is{' '}
                <strong
                  className={
                    stats.passRate >= 70
                      ? 'text-emerald-700'
                      : stats.passRate >= 50
                        ? 'text-amber-700'
                        : 'text-rose-700'
                  }
                >
                  {stats.passRate}%
                </strong>{' '}
                (mean <strong className="text-slate-900">{stats.meanScore}%</strong>, median{' '}
                <strong className="text-slate-900">{stats.medianScore}%</strong>, σ ={' '}
                <strong className="text-slate-900">{stats.stdDev}</strong>).{' '}
                <strong className="text-emerald-700">{stats.distinctionRate}%</strong> achieved
                Distinction (≥80%), while{' '}
                <strong className="text-amber-700">{stats.borderlineCount}</strong> submissions sit
                in the borderline 40–49% band. Proctoring integrity stands at{' '}
                <strong className="text-indigo-700">{stats.cleanIntegrityRate}% clean</strong>.{' '}
                <span className="text-slate-500">{skewNote}</span>
              </p>
            ) : (
              <p className="text-sm text-slate-500">
                No assessment attempts match the selected time window and assessment filter. Switch
                to <strong>ALL</strong> or clear the assessment filter to view historical analytics.
              </p>
            )}
          </div>

          {/* Quick Top / Needs Attention Callout Pills */}
          {(topQuiz || attentionQuiz) && !selectedQuizTitle && (
            <div className="flex flex-col sm:flex-row lg:flex-col gap-2 shrink-0 lg:w-72">
              {topQuiz && (
                <button
                  type="button"
                  onClick={() => onSelectQuiz?.(topQuiz.quiz_id)}
                  className="text-left p-2.5 rounded-xl bg-emerald-50/80 hover:bg-emerald-100/80 border border-emerald-200/80 transition-colors"
                >
                  <div className="flex items-center justify-between text-[11px] font-bold text-emerald-700 uppercase tracking-wide">
                    <span className="flex items-center gap-1">
                      <CheckCircle2 size={12} /> Top Benchmark
                    </span>
                    <span>{topQuiz.pass_rate ?? topQuiz.avg_score}% pass</span>
                  </div>
                  <p className="text-xs font-semibold text-slate-900 truncate mt-0.5">
                    {topQuiz.title}
                  </p>
                </button>
              )}
              {attentionQuiz && attentionQuiz.quiz_id !== topQuiz?.quiz_id && (
                <button
                  type="button"
                  onClick={() => onSelectQuiz?.(attentionQuiz.quiz_id)}
                  className="text-left p-2.5 rounded-xl bg-rose-50/80 hover:bg-rose-100/80 border border-rose-200/80 transition-colors"
                >
                  <div className="flex items-center justify-between text-[11px] font-bold text-rose-700 uppercase tracking-wide">
                    <span className="flex items-center gap-1">
                      <AlertTriangle size={12} /> Needs Review
                    </span>
                    <span>{attentionQuiz.pass_rate ?? attentionQuiz.avg_score}% pass</span>
                  </div>
                  <p className="text-xs font-semibold text-slate-900 truncate mt-0.5">
                    {attentionQuiz.title}
                  </p>
                </button>
              )}
            </div>
          )}
        </div>
      </Card>

      {/* Psychometric & Statistical Depth Strip (6 cards) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="bg-white rounded-xl border border-slate-200/90 p-3.5 shadow-sm">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            <span>Mean / Median</span>
            <TrendingUp size={14} className="text-blue-500" />
          </div>
          <p className="text-lg font-bold text-slate-900 mt-1">
            {stats.meanScore}%{' '}
            <span className="text-xs font-semibold text-slate-400">/ {stats.medianScore}%</span>
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">
            Range: {stats.minScore}% – {stats.maxScore}%
          </p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200/90 p-3.5 shadow-sm">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            <span>Spread (σ / IQR)</span>
            <BarChart2 size={14} className="text-indigo-500" />
          </div>
          <p className="text-lg font-bold text-slate-900 mt-1">σ {stats.stdDev}</p>
          <p className="text-[11px] text-slate-500 mt-0.5">
            P25: {stats.p25Score}% • P75: {stats.p75Score}%
          </p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200/90 p-3.5 shadow-sm">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            <span>Distinction (A)</span>
            <Award size={14} className="text-emerald-500" />
          </div>
          <p className="text-lg font-bold text-emerald-700 mt-1">{stats.distinctionRate}%</p>
          <p className="text-[11px] text-slate-500 mt-0.5">
            {stats.distinctionCount.toLocaleString()} scored ≥80%
          </p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200/90 p-3.5 shadow-sm">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            <span>Borderline</span>
            <Target size={14} className="text-amber-500" />
          </div>
          <p className="text-lg font-bold text-amber-700 mt-1">{stats.borderlineRate}%</p>
          <p className="text-[11px] text-slate-500 mt-0.5">
            {stats.borderlineCount.toLocaleString()} in 40–49% band
          </p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200/90 p-3.5 shadow-sm">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            <span>Clean Integrity</span>
            <ShieldCheck size={14} className="text-teal-500" />
          </div>
          <p className="text-lg font-bold text-teal-700 mt-1">{stats.cleanIntegrityRate}%</p>
          <p className="text-[11px] text-slate-500 mt-0.5">
            {stats.cleanIntegrityCount.toLocaleString()} zero-flag exams
          </p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200/90 p-3.5 shadow-sm">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            <span>Avg Duration</span>
            <Clock size={14} className="text-purple-500" />
          </div>
          <p className="text-lg font-bold text-slate-900 mt-1">
            {stats.avgDurationMinutes > 0 ? `${stats.avgDurationMinutes}m` : '—'}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">
            {stats.uniqueStudents.toLocaleString()} unique candidates
          </p>
        </div>
      </div>
    </div>
  );
}

