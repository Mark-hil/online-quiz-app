import { Edit2, Trash2, Calendar, Mail, Lock, KeyRound, Copy, CheckCircle2 } from 'lucide-react';
import Card from '../../../../components/ui/Card';
import Pagination from '../../../../components/ui/Pagination';
import UserRoleBadge from './UserRoleBadge';
import UserEmptyState from './UserEmptyState';
import { User, UserRole } from '../types';
import { canEditUserRole, canDeleteUser, canResetUserPassword } from '../utils/rolePolicy';

interface UserTableProps {
  users: User[];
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
  pagination?: {
    currentPage: number;
    totalPages: number;
    onPageChange: (page: number) => void;
    totalItems: number;
    itemsPerPage: number;
    onItemsPerPageChange: (size: number) => void;
  };
}

export default function UserTable({
  users,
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
  pagination,
}: UserTableProps) {
  if (users.length === 0) {
    return (
      <Card className="border border-gray-200">
        <UserEmptyState
          hasFilters={hasFilters}
          onClearFilters={onClearFilters}
          message={hasFilters ? undefined : 'No users found in the system.'}
        />
      </Card>
    );
  }

  const actor = currentUserId ? { id: currentUserId, role: currentUserRole } : null;
  const deletableUsers = users.filter((u) => canDeleteUser(actor, u).allowed);
  const allPageSelected =
    deletableUsers.length > 0 &&
    Boolean(selectedUserIds && deletableUsers.every((u) => selectedUserIds.has(u.id)));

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
                    disabled={deletableUsers.length === 0}
                    className="rounded border-gray-300 text-blue-600 focus:ring-blue-500 h-4 w-4 cursor-pointer"
                    title="Select all deletable users on this page"
                  />
                </th>
              )}
              <th className="py-3.5 px-4 text-xs font-semibold uppercase tracking-wider text-gray-600">
                User
              </th>
              <th className="py-3.5 px-4 text-xs font-semibold uppercase tracking-wider text-gray-600">
                Index Number / ID
              </th>
              <th className="py-3.5 px-4 text-xs font-semibold uppercase tracking-wider text-gray-600">
                Activity
              </th>
              <th className="py-3.5 px-4 text-xs font-semibold uppercase tracking-wider text-gray-600">
                Role
              </th>
              <th className="py-3.5 px-4 text-xs font-semibold uppercase tracking-wider text-gray-600">
                <span className="flex items-center gap-1.5">
                  <Calendar size={14} className="text-gray-400" />
                  Created At
                </span>
              </th>
              <th className="py-3.5 px-4 text-xs font-semibold uppercase tracking-wider text-gray-600 text-right">
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100 bg-white">
            {users.map((user) => {
              const initials = user.name
                ? user.name
                    .split(' ')
                    .map((n) => n[0])
                    .join('')
                    .substring(0, 2)
                    .toUpperCase()
                : 'U';

              const isSuperAdmin = user.role === 'super_admin';
              const isSelf = user.id === currentUserId;
              const isSelected = Boolean(selectedUserIds?.has(user.id));
              const deletePolicy = canDeleteUser(actor, user);
              const completedCount = Number(user.completed_attempts_count || 0);
              const attemptsCount = Number(user.attempts_count || 0);

              return (
                <tr
                  key={user.id}
                  className={`transition-colors ${
                    isSelected
                      ? 'bg-red-50/60 hover:bg-red-50'
                      : user.is_duplicate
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
                        onChange={() => onToggleSelectUser(user.id)}
                        className="rounded border-gray-300 text-red-600 focus:ring-red-500 h-4 w-4 cursor-pointer disabled:opacity-30"
                      />
                    </td>
                  )}
                  <td className="py-3.5 px-4">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-full bg-blue-100 text-blue-800 font-semibold text-xs flex items-center justify-center flex-shrink-0">
                        {initials}
                      </div>
                      <div>
                        <div className="font-medium text-gray-900 flex items-center gap-2 flex-wrap">
                          {user.name}
                          {isSelf && (
                            <span className="px-1.5 py-0.5 bg-gray-100 text-gray-700 text-[10px] rounded font-semibold border border-gray-200">
                              YOU
                            </span>
                          )}
                          {isSuperAdmin && (
                            <span className="px-1.5 py-0.5 bg-blue-50 text-blue-700 text-[10px] rounded font-semibold border border-blue-200">
                              ROOT
                            </span>
                          )}
                          {user.is_duplicate && (
                            <span
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-300"
                              title={`Shares the same name or index number with ${(user.duplicate_count || 2) - 1} other account(s)`}
                            >
                              <Copy size={10} />
                              Duplicate ({user.duplicate_count || 2})
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-gray-500 flex items-center gap-1 mt-0.5">
                          <Mail size={12} className="text-gray-400" />
                          {user.email}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="py-3.5 px-4">
                    {user.index_number ? (
                      <span className="inline-flex items-center px-2 py-0.5 rounded bg-gray-100 text-gray-800 font-mono text-xs border border-gray-200">
                        {user.index_number}
                      </span>
                    ) : (
                      <span className="text-gray-400 text-xs italic">-</span>
                    )}
                  </td>
                  <td className="py-3.5 px-4">
                    {user.role !== 'student' ? (
                      <span className="text-xs text-gray-400">-</span>
                    ) : completedCount > 0 ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                        <CheckCircle2 size={12} className="text-emerald-600" />
                        {completedCount} Completed
                      </span>
                    ) : attemptsCount > 0 ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-blue-50 text-blue-800 border border-blue-200">
                        {attemptsCount} In Progress
                      </span>
                    ) : (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-500 border border-gray-200">
                        0 Attempts
                      </span>
                    )}
                  </td>
                  <td className="py-3.5 px-4">
                    <UserRoleBadge role={user.role} />
                  </td>
                  <td className="py-3.5 px-4 text-sm text-gray-600 whitespace-nowrap">
                    {user.created_at ? new Date(user.created_at).toLocaleDateString(undefined, {
                      year: 'numeric',
                      month: 'short',
                      day: 'numeric'
                    }) : '-'}
                  </td>
                  <td className="py-3.5 px-4 text-right">
                    {(() => {
                      const editPolicy = canEditUserRole(actor, user);
                      const resetPolicy = canResetUserPassword(actor, user);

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
                              onClick={() => onResetPassword(user)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-amber-700 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-md transition-colors"
                              title="Reset Password"
                            >
                              <KeyRound size={14} />
                              Reset Password
                            </button>
                          )}
                          {currentUserRole === 'super_admin' && editPolicy.allowed && (
                            <button
                              onClick={() => onEdit(user)}
                              className="p-1.5 text-blue-600 hover:text-blue-800 hover:bg-blue-50 rounded-md transition-colors"
                              title="Edit User Role"
                            >
                              <Edit2 size={16} />
                            </button>
                          )}
                          {deletePolicy.allowed && (
                            <button
                              onClick={() => onDelete(user)}
                              className="p-1.5 text-red-600 hover:text-red-800 hover:bg-red-50 rounded-md transition-colors"
                              title="Delete User"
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
