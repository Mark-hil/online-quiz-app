import { Edit2, Trash2, Hash, Calendar, Mail, Lock, KeyRound, Copy, CheckCircle2, FileText } from 'lucide-react';
import Card from '../../../../components/ui/Card';
import Pagination from '../../../../components/ui/Pagination';
import UserRoleBadge from './UserRoleBadge';
import UserEmptyState from './UserEmptyState';
import { User, UserRole } from '../types';
import { canEditUserRole, canDeleteUser, canResetUserPassword } from '../utils/rolePolicy';

interface StudentTableProps {
  students: User[];
  currentUserId?: string;
  currentUserRole?: UserRole;
  onEdit: (user: User) => void;
  onDelete: (user: User) => void;
  onResetPassword?: (user: User) => void;
  selectedUserIds?: Set<string>;
  onToggleSelectUser?: (id: string) => void;
  onToggleSelectAllPage?: () => void;
  hasFilters: boolean;
  onClearFilters: () => void;
  archivedStudentsCount?: number;
  cohortsCompleted?: number;
  onViewCohortHistory?: () => void;
  onPrintPitchDossier?: () => void;
  pagination?: {
    currentPage: number;
    totalPages: number;
    onPageChange: (page: number) => void;
    totalItems: number;
    itemsPerPage: number;
    onItemsPerPageChange: (size: number) => void;
  };
}

export default function StudentTable({
  students,
  currentUserId,
  currentUserRole = 'super_admin',
  onEdit,
  onDelete,
  onResetPassword,
  selectedUserIds,
  onToggleSelectUser,
  onToggleSelectAllPage,
  hasFilters,
  onClearFilters,
  archivedStudentsCount = 0,
  cohortsCompleted = 0,
  onViewCohortHistory,
  onPrintPitchDossier,
  pagination,
}: StudentTableProps) {
  if (students.length === 0) {
    return (
      <Card className="border border-gray-200">
        <UserEmptyState
          hasFilters={hasFilters}
          onClearFilters={onClearFilters}
          message={hasFilters ? undefined : 'No students found in the system yet.'}
          archivedStudentsCount={archivedStudentsCount}
          cohortsCompleted={cohortsCompleted}
          onViewCohortHistory={onViewCohortHistory}
          onPrintPitchDossier={onPrintPitchDossier}
        />
      </Card>
    );
  }

  const actor = currentUserId ? { id: currentUserId, role: currentUserRole } : null;
  const deletableStudents = students.filter((s) => canDeleteUser(actor, s).allowed);
  const allPageSelected =
    deletableStudents.length > 0 &&
    Boolean(selectedUserIds && deletableStudents.every((s) => selectedUserIds.has(s.id)));

  return (
    <Card className="border border-gray-200 overflow-hidden p-0">
      <div className="overflow-x-auto">
        <table className="w-full border-collapse">
          <thead>
            <tr className="bg-gray-50/80 border-b border-gray-200 text-left">
              {onToggleSelectUser && (
                <th className="py-3.5 pl-4 pr-2 w-10">
                  <input
                    type="checkbox"
                    checked={allPageSelected}
                    onChange={onToggleSelectAllPage}
                    disabled={deletableStudents.length === 0}
                    className="rounded border-gray-300 text-blue-600 focus:ring-blue-500 h-4 w-4 cursor-pointer"
                    title="Select all students on this page"
                  />
                </th>
              )}
              <th className="py-3.5 px-4 text-xs font-semibold uppercase tracking-wider text-gray-600">
                Student Details
              </th>
              <th className="py-3.5 px-4 text-xs font-semibold uppercase tracking-wider text-gray-600">
                <span className="flex items-center gap-1.5">
                  <Hash size={14} className="text-gray-400" />
                  Index / Student ID
                </span>
              </th>
              <th className="py-3.5 px-4 text-xs font-semibold uppercase tracking-wider text-gray-600">
                <span className="flex items-center gap-1.5">
                  <FileText size={14} className="text-gray-400" />
                  Exam Activity
                </span>
              </th>
              <th className="py-3.5 px-4 text-xs font-semibold uppercase tracking-wider text-gray-600">
                Role
              </th>
              <th className="py-3.5 px-4 text-xs font-semibold uppercase tracking-wider text-gray-600">
                <span className="flex items-center gap-1.5">
                  <Calendar size={14} className="text-gray-400" />
                  Enrolled Date
                </span>
              </th>
              <th className="py-3.5 px-4 text-xs font-semibold uppercase tracking-wider text-gray-600 text-right">
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100 bg-white">
            {students.map((student) => {
              const initials = student.name
                ? student.name
                    .split(' ')
                    .map((n) => n[0])
                    .join('')
                    .substring(0, 2)
                    .toUpperCase()
                : 'ST';
              const isSelected = Boolean(selectedUserIds?.has(student.id));
              const deletePolicy = canDeleteUser(actor, student);
              const attemptsCount = Number(student.attempts_count || 0);
              const completedCount = Number(student.completed_attempts_count || 0);

              return (
                <tr
                  key={student.id}
                  className={`transition-colors ${
                    isSelected
                      ? 'bg-red-50/60 hover:bg-red-50'
                      : student.is_duplicate
                        ? 'bg-amber-50/30 hover:bg-amber-50/60'
                        : 'hover:bg-blue-50/30'
                  }`}
                >
                  {onToggleSelectUser && (
                    <td className="py-3.5 pl-4 pr-2">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        disabled={!deletePolicy.allowed}
                        onChange={() => onToggleSelectUser(student.id)}
                        className="rounded border-gray-300 text-red-600 focus:ring-red-500 h-4 w-4 cursor-pointer"
                      />
                    </td>
                  )}
                  <td className="py-3.5 px-4">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-full bg-emerald-100 text-emerald-800 font-semibold text-xs flex items-center justify-center flex-shrink-0">
                        {initials}
                      </div>
                      <div>
                        <div className="font-medium text-gray-900 flex items-center gap-2 flex-wrap">
                          <span>{student.name}</span>
                          {student.is_duplicate && (
                            <span
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-300"
                              title={`Shares the same name or index number with ${(student.duplicate_count || 2) - 1} other account(s)`}
                            >
                              <Copy size={10} />
                              Duplicate ({student.duplicate_count || 2})
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-gray-500 flex items-center gap-1 mt-0.5">
                          <Mail size={12} className="text-gray-400" />
                          {student.email}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="py-3.5 px-4">
                    {student.index_number ? (
                      <span className="inline-flex items-center px-2.5 py-1 rounded bg-gray-100 text-gray-800 font-mono text-xs font-medium border border-gray-200">
                        {student.index_number}
                      </span>
                    ) : (
                      <span className="text-xs text-gray-400 italic">Not Assigned</span>
                    )}
                  </td>
                  <td className="py-3.5 px-4">
                    {completedCount > 0 ? (
                      <span
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-800 border border-emerald-200"
                        title="This student account has completed/graded exam attempts (Keep this account)"
                      >
                        <CheckCircle2 size={12} className="text-emerald-600" />
                        {completedCount} Completed
                      </span>
                    ) : attemptsCount > 0 ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-blue-50 text-blue-800 border border-blue-200">
                        {attemptsCount} In Progress
                      </span>
                    ) : (
                      <span
                        className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-500 border border-gray-200"
                        title="No exam attempts recorded on this account (Safe to delete if duplicate)"
                      >
                        0 Attempts
                      </span>
                    )}
                  </td>
                  <td className="py-3.5 px-4">
                    <UserRoleBadge role={student.role} />
                  </td>
                  <td className="py-3.5 px-4 text-sm text-gray-600 whitespace-nowrap">
                    {student.created_at ? new Date(student.created_at).toLocaleDateString(undefined, {
                      year: 'numeric',
                      month: 'short',
                      day: 'numeric'
                    }) : '-'}
                  </td>
                  <td className="py-3.5 px-4 text-right">
                    {(() => {
                      const editPolicy = canEditUserRole(actor, student);
                      const resetPolicy = canResetUserPassword(actor, student);

                      if (!editPolicy.allowed && !resetPolicy.allowed && !deletePolicy.allowed) {
                        return (
                          <div className="flex items-center justify-end">
                            <span
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-medium border cursor-default ${
                                editPolicy.badgeType === 'protected'
                                  ? 'bg-blue-50 text-blue-700 border-blue-200'
                                  : 'bg-gray-100 text-gray-600 border-gray-200'
                              }`}
                              title={editPolicy.reason}
                            >
                              <Lock size={12} className={editPolicy.badgeType === 'protected' ? 'text-blue-500' : 'text-gray-400'} />
                              {editPolicy.badgeType === 'protected' ? 'Protected' : 'Current User'}
                            </span>
                          </div>
                        );
                      }

                      return (
                        <div className="flex items-center justify-end gap-1.5">
                          {onResetPassword && resetPolicy.allowed && (
                            <button
                              onClick={() => onResetPassword(student)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-amber-700 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-md transition-colors"
                              title="Reset Student Password"
                            >
                              <KeyRound size={14} />
                              Reset Password
                            </button>
                          )}
                          {currentUserRole === 'super_admin' && editPolicy.allowed && (
                            <button
                              onClick={() => onEdit(student)}
                              className="p-1.5 text-blue-600 hover:text-blue-800 hover:bg-blue-50 rounded-md transition-colors"
                              title="Change Role"
                            >
                              <Edit2 size={16} />
                            </button>
                          )}
                          {deletePolicy.allowed && (
                            <button
                              onClick={() => onDelete(student)}
                              className="p-1.5 text-red-600 hover:text-red-800 hover:bg-red-50 rounded-md transition-colors"
                              title="Delete Student Account"
                            >
                              <Trash2 size={16} />
                            </button>
                          )}
                        </div>
                      );
                    })()}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {pagination && pagination.totalItems > 0 && (
        <Pagination
          currentPage={pagination.currentPage}
          totalPages={pagination.totalPages}
          onPageChange={pagination.onPageChange}
          totalItems={pagination.totalItems}
          itemsPerPage={pagination.itemsPerPage}
          onItemsPerPageChange={pagination.onItemsPerPageChange}
        />
      )}
    </Card>
  );
}
