import {
  BarChart,
  Bar,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ComposedChart,
  Line,
  Area,
  Legend,
} from 'recharts';
import {
  BarChart3,
  BookOpen,
  Clock,
  GraduationCap,
  Users,
  TrendingUp,
} from 'lucide-react';
import Card from '../../../components/ui/Card';
import Badge from '../../../components/ui/Badge';

interface DeepAnalyticsChartsProps {
  scoreHistogram: { bucket: string; count: number; isPassing: boolean }[];
  attemptsTrendData: {
    date: string;
    Attempts: number;
    Completed: number;
    'Avg Score': number;
    'Pass Rate': number;
  }[];
  subjectBreakdown: any[];
  lecturerPerformance: any[];
  hourlyTraffic: { hour: string; attempts: number; avgScore: number }[];
  dayOfWeekTraffic: { day: string; attempts: number; avgScore: number }[];
  enrollmentByYear?: {
    year: number;
    activeStudents: number;
    uniqueActiveStudents: number;
    graduatedStudents: number;
  }[];
  mode: 'overview' | 'academic';
}

const ChartTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-white/95 backdrop-blur-md p-3 rounded-lg shadow-lg border border-slate-200 text-xs">
      <p className="font-semibold text-slate-800 mb-1.5">{label}</p>
      <div className="space-y-1">
        {payload.map((entry: any, i: number) => (
          <div key={i} className="flex items-center gap-2">
            <span
              className="w-2.5 h-2.5 rounded-full"
              style={{ backgroundColor: entry.color || entry.fill }}
            />
            <span className="text-slate-600">{entry.name}:</span>
            <span className="font-bold text-slate-900">
              {typeof entry.value === 'number' ? entry.value.toLocaleString() : entry.value}
              {entry.unit || ''}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};

function getBucketColor(bucket: string) {
  if (bucket === '90-100%' || bucket === '80-89%') return '#10b981';
  if (bucket === '70-79%' || bucket === '60-69%') return '#3b82f6';
  if (bucket === '50-59%') return '#f59e0b';
  if (bucket === '40-49%') return '#fb923c';
  return '#ef4444';
}

export default function DeepAnalyticsCharts({
  scoreHistogram,
  attemptsTrendData,
  subjectBreakdown,
  lecturerPerformance,
  hourlyTraffic,
  dayOfWeekTraffic,
  enrollmentByYear = [],
  mode,
}: DeepAnalyticsChartsProps) {
  const peakHour =
    hourlyTraffic.length > 0
      ? [...hourlyTraffic].sort((a, b) => b.attempts - a.attempts)[0]
      : null;

  const peakDay =
    dayOfWeekTraffic.length > 0
      ? [...dayOfWeekTraffic].sort((a, b) => b.attempts - a.attempts)[0]
      : null;

  if (mode === 'overview') {
    return (
      <div className="space-y-6">
        {/* Score & Pass Rate Trajectory + 10-Band Histogram */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card className="border border-gray-200">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="font-bold text-gray-900 text-base flex items-center gap-2">
                  <TrendingUp size={16} className="text-indigo-600" />
                  Score & Pass Rate Trajectory
                </h3>
                <p className="text-xs text-gray-500">
                  Daily average exam score (%) and pass rate (%) against submission volume
                </p>
              </div>
              <Badge variant="secondary">Trendline</Badge>
            </div>
            <div className="h-72 w-full">
              {attemptsTrendData.length === 0 ? (
                <div className="h-full flex items-center justify-center text-sm text-gray-400">
                  No score trend records in this window.
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart
                    data={attemptsTrendData}
                    margin={{ top: 10, right: 10, left: -16, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                    <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#64748b' }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#64748b' }} unit="%" />
                    <Tooltip content={<ChartTooltip />} />
                    <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
                    <Area
                      type="monotone"
                      dataKey="Pass Rate"
                      fill="#d1fae5"
                      stroke="#10b981"
                      strokeWidth={2}
                      unit="%"
                    />
                    <Line
                      type="monotone"
                      dataKey="Avg Score"
                      stroke="#4f46e5"
                      strokeWidth={2.5}
                      dot={{ r: 3 }}
                      unit="%"
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              )}
            </div>
          </Card>

          <Card className="border border-gray-200">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="font-bold text-gray-900 text-base flex items-center gap-2">
                  <BarChart3 size={16} className="text-blue-600" />
                  10-Band Score Distribution Histogram
                </h3>
                <p className="text-xs text-gray-500">
                  Granular 10-point score spread (Red &lt;50% Fail • Amber 50–59% • Blue 60–79% • Green ≥80%)
                </p>
              </div>
              <Badge variant="secondary">Histogram</Badge>
            </div>
            <div className="h-72 w-full">
              {scoreHistogram.every((b) => b.count === 0) ? (
                <div className="h-full flex items-center justify-center text-sm text-gray-400">
                  No graded scores available for histogram.
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={scoreHistogram}
                    margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                    <XAxis dataKey="bucket" tick={{ fontSize: 10, fill: '#64748b' }} />
                    <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                    <Tooltip content={<ChartTooltip />} />
                    <Bar dataKey="count" name="Submissions" radius={[4, 4, 0, 0]}>
                      {scoreHistogram.map((entry, idx) => (
                        <Cell key={`hist-${idx}`} fill={getBucketColor(entry.bucket)} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </Card>
        </div>

        {/* Peak Exam Concurrency & Scheduling Patterns */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Card className="lg:col-span-2 border border-gray-200">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div>
                <h3 className="font-bold text-gray-900 text-base flex items-center gap-2">
                  <Clock size={16} className="text-amber-600" />
                  Hourly Exam Traffic Profile (24-Hour Load)
                </h3>
                <p className="text-xs text-gray-500">
                  Identifies peak concurrency hours for server capacity and proctoring staffing
                </p>
              </div>
              {peakHour && peakHour.attempts > 0 && (
                <Badge variant="primary" className="bg-amber-50 text-amber-700 border-amber-200">
                  Peak: {peakHour.hour} ({peakHour.attempts} starts)
                </Badge>
              )}
            </div>
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={hourlyTraffic}
                  margin={{ top: 8, right: 8, left: -22, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                  <XAxis
                    dataKey="hour"
                    tick={{ fontSize: 10, fill: '#64748b' }}
                    interval={2}
                  />
                  <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                  <Tooltip content={<ChartTooltip />} />
                  <Bar dataKey="attempts" name="Exam Starts" fill="#6366f1" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <Card className="border border-gray-200">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div>
                <h3 className="font-bold text-gray-900 text-base">Weekly Exam Cadence</h3>
                <p className="text-xs text-gray-500">Exam starts by day of week</p>
              </div>
              {peakDay && peakDay.attempts > 0 && (
                <Badge variant="secondary">Busiest: {peakDay.day}</Badge>
              )}
            </div>
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={dayOfWeekTraffic}
                  margin={{ top: 8, right: 8, left: -22, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                  <XAxis dataKey="day" tick={{ fontSize: 11, fill: '#64748b' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                  <Tooltip content={<ChartTooltip />} />
                  <Bar dataKey="attempts" name="Exam Starts" fill="#0ea5e9" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </div>

        {/* Student Intake / Enrollment by Join Year */}
        {enrollmentByYear.length > 0 && (
          <Card className="border border-gray-200">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div>
                <h3 className="font-bold text-gray-900 text-base flex items-center gap-2">
                  <Users size={16} className="text-blue-600" />
                  Student Intake & Enrollment by Join Year
                </h3>
                <p className="text-xs text-gray-500">
                  Annual breakdown of active enrolled students and graduated cohorts by year
                </p>
              </div>
              <Badge variant="secondary">
                {enrollmentByYear.length} {enrollmentByYear.length === 1 ? 'Year' : 'Years'} Tracked
              </Badge>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-center">
              <div className="lg:col-span-2 h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={[...enrollmentByYear]
                      .sort((a, b) => a.year - b.year)
                      .map((r) => ({
                        year: String(r.year),
                        'Active Enrolled': r.activeStudents,
                        'Graduated / Archived': r.graduatedStudents,
                      }))}
                    margin={{ top: 8, right: 12, left: -16, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                    <XAxis dataKey="year" tick={{ fontSize: 12, fill: '#334155', fontWeight: 600 }} />
                    <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                    <Tooltip content={<ChartTooltip />} />
                    <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '6px' }} />
                    <Bar dataKey="Active Enrolled" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="Graduated / Archived" fill="#10b981" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                {enrollmentByYear.map((row) => (
                  <div
                    key={row.year}
                    className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-between"
                  >
                    <div>
                      <p className="text-sm font-bold text-slate-900">Year {row.year}</p>
                      <p className="text-[11px] text-slate-500">
                        {row.uniqueActiveStudents.toLocaleString()} unique active IDs
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-xs font-bold text-blue-700">
                        {row.activeStudents.toLocaleString()} active
                      </p>
                      {row.graduatedStudents > 0 && (
                        <p className="text-[11px] font-semibold text-emerald-700">
                          {row.graduatedStudents.toLocaleString()} graduated
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </Card>
        )}
      </div>
    );
  }

  // Academic tab deep breakdowns: Subject/Department Comparison + Faculty Outcomes
  return (
    <div className="space-y-6">
      {/* Subject / Department Performance Comparison */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="border border-gray-200">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-bold text-gray-900 text-base flex items-center gap-2">
                <BookOpen size={16} className="text-blue-600" />
                Department / Subject Pass Rate Comparison
              </h3>
              <p className="text-xs text-gray-500">
                Average score vs. pass rate rolled up by subject area
              </p>
            </div>
            <Badge variant="secondary">{subjectBreakdown.length} Subjects</Badge>
          </div>
          <div className="h-72 w-full">
            {subjectBreakdown.length === 0 ? (
              <div className="h-full flex items-center justify-center text-sm text-gray-400">
                No subject-level exam attempts found.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={subjectBreakdown.slice(0, 8).map((s) => ({
                    subject:
                      String(s.subject || 'General').length > 18
                        ? `${String(s.subject).slice(0, 18)}…`
                        : s.subject || 'General',
                    'Pass Rate': Number(s.pass_rate || 0),
                    'Avg Score': Number(s.avg_score || 0),
                  }))}
                  layout="vertical"
                  margin={{ top: 5, right: 16, left: 10, bottom: 5 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" horizontal={false} />
                  <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 11, fill: '#64748b' }} unit="%" />
                  <YAxis
                    type="category"
                    dataKey="subject"
                    width={115}
                    tick={{ fontSize: 11, fill: '#334155' }}
                  />
                  <Tooltip content={<ChartTooltip />} />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar dataKey="Pass Rate" fill="#10b981" radius={[0, 4, 4, 0]} unit="%" />
                  <Bar dataKey="Avg Score" fill="#6366f1" radius={[0, 4, 4, 0]} unit="%" />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </Card>

        {/* Subject Scorecard Table */}
        <Card className="border border-gray-200">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-bold text-gray-900 text-base flex items-center gap-2">
                <GraduationCap size={16} className="text-emerald-600" />
                Subject Scorecard Matrix
              </h3>
              <p className="text-xs text-gray-500">
                Volume, mean score, distinction rate, and integrity flags per subject
              </p>
            </div>
          </div>
          <div className="overflow-x-auto max-h-72 overflow-y-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-slate-600 uppercase tracking-wider text-[10px]">
                <tr>
                  <th className="py-2.5 px-3 font-bold">Subject</th>
                  <th className="py-2.5 px-2 font-bold text-right">Quizzes</th>
                  <th className="py-2.5 px-2 font-bold text-right">Attempts</th>
                  <th className="py-2.5 px-2 font-bold text-right">Mean</th>
                  <th className="py-2.5 px-2 font-bold text-right">Pass %</th>
                  <th className="py-2.5 px-2 font-bold text-right">Dist. %</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {subjectBreakdown.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-slate-400">
                      No subject records available.
                    </td>
                  </tr>
                ) : (
                  subjectBreakdown.map((s: any, idx: number) => (
                    <tr key={idx} className="hover:bg-slate-50/80">
                      <td className="py-2.5 px-3 font-semibold text-slate-900">
                        {s.subject || 'General'}
                      </td>
                      <td className="py-2.5 px-2 text-right text-slate-600">{s.quiz_count}</td>
                      <td className="py-2.5 px-2 text-right font-medium text-slate-900">
                        {Number(s.total_attempts || 0).toLocaleString()}
                      </td>
                      <td className="py-2.5 px-2 text-right font-semibold text-indigo-700">
                        {s.avg_score ?? '—'}%
                      </td>
                      <td className="py-2.5 px-2 text-right">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded-full font-bold ${
                            Number(s.pass_rate || 0) >= 70
                              ? 'bg-emerald-50 text-emerald-700'
                              : Number(s.pass_rate || 0) >= 50
                                ? 'bg-amber-50 text-amber-700'
                                : 'bg-rose-50 text-rose-700'
                          }`}
                        >
                          {s.pass_rate ?? 0}%
                        </span>
                      </td>
                      <td className="py-2.5 px-2 text-right text-slate-600">
                        {s.distinction_rate ?? 0}%
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>
      </div>

      {/* Faculty / Lecturer Assessment Outcomes */}
      <Card className="border border-gray-200">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <h3 className="font-bold text-gray-900 text-base flex items-center gap-2">
              <Users size={16} className="text-purple-600" />
              Faculty & Lecturer Assessment Outcomes
            </h3>
            <p className="text-xs text-gray-500">
              Assessment authorship, student throughput, mean score, and pass rate by faculty member
            </p>
          </div>
          <Badge variant="secondary">{lecturerPerformance.length} Active Lecturers</Badge>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase tracking-wider text-[10px]">
                <th className="py-2.5 px-3 font-bold">Lecturer</th>
                <th className="py-2.5 px-3 font-bold text-right">Assessments</th>
                <th className="py-2.5 px-3 font-bold text-right">Published</th>
                <th className="py-2.5 px-3 font-bold text-right">Total Attempts</th>
                <th className="py-2.5 px-3 font-bold text-right">Mean Score</th>
                <th className="py-2.5 px-3 font-bold text-right">Pass Rate</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {lecturerPerformance.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-400">
                    No lecturer assessment records in this scope.
                  </td>
                </tr>
              ) : (
                lecturerPerformance.map((l: any) => (
                  <tr key={l.lecturer_id} className="hover:bg-slate-50/80">
                    <td className="py-2.5 px-3">
                      <p className="font-semibold text-slate-900">{l.lecturer_name}</p>
                      <p className="text-[11px] text-slate-500">{l.lecturer_email}</p>
                    </td>
                    <td className="py-2.5 px-3 text-right font-medium text-slate-800">
                      {l.quizzes_created}
                    </td>
                    <td className="py-2.5 px-3 text-right text-emerald-700 font-medium">
                      {l.published_quizzes}
                    </td>
                    <td className="py-2.5 px-3 text-right font-semibold text-slate-900">
                      {Number(l.total_attempts || 0).toLocaleString()}
                    </td>
                    <td className="py-2.5 px-3 text-right font-semibold text-indigo-700">
                      {l.avg_score !== null && l.avg_score !== undefined ? `${l.avg_score}%` : '—'}
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      {l.pass_rate !== null && l.pass_rate !== undefined ? (
                        <span
                          className={`inline-flex px-2 py-0.5 rounded-full font-bold ${
                            Number(l.pass_rate) >= 70
                              ? 'bg-emerald-50 text-emerald-700'
                              : Number(l.pass_rate) >= 50
                                ? 'bg-amber-50 text-amber-700'
                                : 'bg-rose-50 text-rose-700'
                          }`}
                        >
                          {l.pass_rate}%
                        </span>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

