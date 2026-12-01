import { useState, useEffect, useCallback } from 'react';
import { db } from '../../../../lib/database';
import { useAuth } from '../../../../contexts/AuthContext';
import { User, UserRole, UserTab, UserStats } from '../types';
import { canAssignRole, canDeleteUser, canResetUserPassword } from '../utils/rolePolicy';
import type { CreateUserPayload } from '../components/CreateUserModal';

export function useUserManagement() {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState<User[]>([]);
  const [totalItems, setTotalItems] = useState(0);
  const [duplicateTotal, setDuplicateTotal] = useState(0);
  const [superAdminCount, setSuperAdminCount] = useState(0);
  const [stats, setStats] = useState<UserStats>({
    total: 0,
    students: 0,
    lecturers: 0,
    staff: 0,
  });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Tabs and Filters
  const [activeTab, setActiveTab] = useState<UserTab>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [joinYear, setJoinYear] = useState('all');
  const [enrollmentByYear, setEnrollmentByYear] = useState<
    { year: number; activeStudents: number; uniqueActiveStudents: number; graduatedStudents: number }[]
  >([]);
  const [duplicatesOnly, setDuplicatesOnly] = useState(false);

  // Bulk selection state
  const [selectedUserIds, setSelectedUserIds] = useState<Set<string>>(new Set());
  const [isBulkDeleteModalOpen, setIsBulkDeleteModalOpen] = useState(false);
  const [isClearAllStudentsModalOpen, setIsClearAllStudentsModalOpen] = useState(false);
  const [impactLedger, setImpactLedger] = useState<any>(null);

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // Modals state
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isResetPasswordModalOpen, setIsResetPasswordModalOpen] = useState(false);
  const [editRole, setEditRole] = useState<UserRole>('student');

  // Feedback notifications
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' | 'warning' } | null>(null);

  const showToast = useCallback((message: string, type: 'success' | 'error' | 'warning' = 'success') => {
    setToast({ message, type });
  }, []);

  const closeToast = useCallback(() => {
    setToast(null);
  }, []);

  // Debounce search query for server-side pagination
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchTerm);
    }, 250);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  const loadUsers = useCallback(async () => {
    try {
      setError(null);
      const [pageData, roleStats, ledgerData, yearlyData] = await Promise.all([
        db.getUsersPaginated({
          page: currentPage,
          pageSize,
          tab: activeTab,
          role: roleFilter,
          search: debouncedSearch,
          duplicatesOnly,
          joinYear,
        }),
        db.getUserRoleStats(),
        db.getInstitutionalImpactLedger().catch(() => null),
        db.getStudentEnrollmentByYear().catch(() => null),
      ]);

      setUsers((pageData?.users as User[]) || []);
      setTotalItems(Number(pageData?.total || 0));
      setDuplicateTotal(Number(pageData?.duplicateTotal || 0));
      if (ledgerData) setImpactLedger(ledgerData);
      if (yearlyData?.byYear) setEnrollmentByYear(yearlyData.byYear);

      setStats({
        total: Number(roleStats?.total || 0),
        students: Number(roleStats?.students || 0),
        lecturers: Number(roleStats?.lecturers || 0),
        staff: Number(roleStats?.staff || 0),
      });
      setSuperAdminCount(Number(roleStats?.super_admins || 0));
    } catch (err) {
      console.error('Error loading users:', err);
      setError('Failed to fetch users. Please try again.');
      showToast('Failed to load users from database', 'error');
    } finally {
      setLoading(false);
    }
  }, [currentPage, pageSize, activeTab, roleFilter, joinYear, debouncedSearch, duplicatesOnly, showToast]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  // Reset sub-role filter when changing tabs
  const handleTabChange = useCallback((tab: UserTab) => {
    setActiveTab(tab);
    setRoleFilter('all');
    setSelectedUserIds(new Set());
    setCurrentPage(1);
  }, []);

  const handleSearchChange = useCallback((value: string) => {
    setSearchTerm(value);
    setCurrentPage(1);
  }, []);

  const handleRoleFilterChange = useCallback((value: string) => {
    setRoleFilter(value);
    setSelectedUserIds(new Set());
    setCurrentPage(1);
  }, []);

  const handleJoinYearChange = useCallback((value: string) => {
    setJoinYear(value);
    setSelectedUserIds(new Set());
    setCurrentPage(1);
  }, []);

  const handleDuplicatesOnlyChange = useCallback((val: boolean) => {
    setDuplicatesOnly(val);
    setSelectedUserIds(new Set());
    setCurrentPage(1);
    if (val) {
      setPageSize(50);
    }
  }, []);

  const toggleSelectUser = useCallback((id: string) => {
    setSelectedUserIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const toggleSelectAllPage = useCallback(() => {
    const deletableOnPage = users.filter((u) => canDeleteUser(currentUser, u).allowed);
    if (deletableOnPage.length === 0) return;
    setSelectedUserIds((prev) => {
      const next = new Set(prev);
      const allSelected = deletableOnPage.every((u) => next.has(u.id));
      if (allSelected) {
        deletableOnPage.forEach((u) => next.delete(u.id));
      } else {
        deletableOnPage.forEach((u) => next.add(u.id));
      }
      return next;
    });
  }, [users, currentUser]);

  const clearSelection = useCallback(() => {
    setSelectedUserIds(new Set());
  }, []);

  // Smart Auto-Select Redundant Duplicates:
  // Groups duplicate accounts by normalized name or index number, keeps the 1 primary account
  // (the one with the most completed quiz attempts, or most total attempts, or newest created_at),
  // and selects all redundant duplicate copies for deletion.
  const autoSelectRedundantDuplicates = useCallback(async () => {
    try {
      setIsSubmitting(true);
      const dupData = await db.getUsersPaginated({
        page: 1,
        pageSize: 200,
        tab: activeTab,
        role: roleFilter,
        search: debouncedSearch,
        duplicatesOnly: true,
      });
      const dupUsers: User[] = (dupData?.users as User[]) || [];
      if (dupUsers.length === 0) {
        showToast('No duplicate student accounts detected.', 'warning');
        return;
      }

      const groups = new Map<string, User[]>();
      for (const u of dupUsers) {
        if (!canDeleteUser(currentUser, u).allowed) continue;
        const normName = (u.name || '').trim().toLowerCase().replace(/\s+/g, ' ');
        const key = `${u.role}:${normName}`;
        const list = groups.get(key) || [];
        list.push(u);
        groups.set(key, list);
      }

      const toDelete = new Set<string>();
      for (const [, list] of groups.entries()) {
        if (list.length < 2) continue;
        // Sort so index 0 is the BEST account to KEEP:
        // 1. Most completed attempts
        // 2. Most total attempts
        // 3. Has an index_number assigned
        // 4. Newest created_at
        const sorted = [...list].sort((a, b) => {
          const compDiff = (b.completed_attempts_count || 0) - (a.completed_attempts_count || 0);
          if (compDiff !== 0) return compDiff;
          const attDiff = (b.attempts_count || 0) - (a.attempts_count || 0);
          if (attDiff !== 0) return attDiff;
          const idxDiff = (b.index_number ? 1 : 0) - (a.index_number ? 1 : 0);
          if (idxDiff !== 0) return idxDiff;
          return new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime();
        });

        // Keep sorted[0], mark the rest for deletion
        for (let i = 1; i < sorted.length; i++) {
          toDelete.add(sorted[i].id);
        }
      }

      if (toDelete.size === 0) {
        showToast('Could not identify redundant copies automatically. Please select rows manually.', 'warning');
        return;
      }

      setDuplicatesOnly(true);
      setPageSize(50);
      setCurrentPage(1);
      setSelectedUserIds(toDelete);
      showToast(
        `Selected ${toDelete.size} redundant duplicate account(s) (keeping the primary active account for each student).`,
        'success'
      );
    } catch (err) {
      console.error('Error auto-selecting duplicates:', err);
      showToast('Failed to scan duplicate accounts.', 'error');
    } finally {
      setIsSubmitting(false);
    }
  }, [activeTab, roleFilter, debouncedSearch, currentUser, showToast]);

  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));

  useEffect(() => {
    if (currentPage > totalPages && totalPages > 0) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  const handlePageChange = useCallback((page: number) => {
    setCurrentPage(page);
  }, []);

  const handlePageSizeChange = useCallback((newSize: number) => {
    setPageSize(newSize);
    setCurrentPage(1);
  }, []);

  // Modal open/close handlers
  const openEditModal = useCallback((user: User) => {
    setSelectedUser(user);
    setEditRole(user.role);
    setIsEditModalOpen(true);
  }, []);

  const closeEditModal = useCallback(() => {
    setIsEditModalOpen(false);
    setSelectedUser(null);
  }, []);

  const openDeleteModal = useCallback((user: User) => {
    setSelectedUser(user);
    setIsDeleteModalOpen(true);
  }, []);

  const closeDeleteModal = useCallback(() => {
    setIsDeleteModalOpen(false);
    setSelectedUser(null);
  }, []);

  const openCreateModal = useCallback(() => {
    setIsCreateModalOpen(true);
  }, []);

  const closeCreateModal = useCallback(() => {
    setIsCreateModalOpen(false);
  }, []);

  const openResetPasswordModal = useCallback((user: User) => {
    setSelectedUser(user);
    setIsResetPasswordModalOpen(true);
  }, []);

  const closeResetPasswordModal = useCallback(() => {
    setIsResetPasswordModalOpen(false);
    setSelectedUser(null);
  }, []);

  // CRUD actions (server enforces policy and writes audit_logs atomically)
  const handleUpdateRole = useCallback(async () => {
    if (!selectedUser) return;

    const policyCheck = canAssignRole(currentUser, selectedUser, editRole, superAdminCount);
    if (!policyCheck.allowed) {
      showToast(policyCheck.reason || 'You do not have permission to perform this role change.', 'warning');
      return;
    }

    try {
      setIsSubmitting(true);
      await db.updateUserRole(selectedUser.id, editRole);
      await loadUsers();
      showToast(`Role updated for ${selectedUser.name} to ${editRole.replace('_', ' ').toUpperCase()}`, 'success');
      closeEditModal();
    } catch (err: any) {
      console.error('Error updating user role:', err);
      showToast(err?.message || 'Failed to update user role. Please try again.', 'error');
    } finally {
      setIsSubmitting(false);
    }
  }, [selectedUser, editRole, currentUser, superAdminCount, loadUsers, showToast, closeEditModal]);

  const handleDeleteUser = useCallback(async () => {
    if (!selectedUser) return;

    const policyCheck = canDeleteUser(currentUser, selectedUser);
    if (!policyCheck.allowed) {
      showToast(policyCheck.reason || 'You do not have permission to delete this user.', 'warning');
      return;
    }

    try {
      setIsSubmitting(true);
      await db.deleteUser(selectedUser.id);
      setSelectedUserIds((prev) => {
        const next = new Set(prev);
        next.delete(selectedUser.id);
        return next;
      });
      await loadUsers();
      showToast(`User ${selectedUser.name} has been removed.`, 'success');
      closeDeleteModal();
    } catch (err: any) {
      console.error('Error deleting user:', err);
      showToast(err?.message || 'Failed to delete user. Please try again.', 'error');
    } finally {
      setIsSubmitting(false);
    }
  }, [selectedUser, currentUser, loadUsers, showToast, closeDeleteModal]);

  const handleBulkDeleteUsers = useCallback(async () => {
    if (selectedUserIds.size === 0) return;
    try {
      setIsSubmitting(true);
      const ids = Array.from(selectedUserIds);
      const res = await db.bulkDeleteUsers(ids);
      const count = res?.deletedCount ?? ids.length;
      setSelectedUserIds(new Set());
      setIsBulkDeleteModalOpen(false);
      await loadUsers();
      showToast(`Successfully deleted ${count} duplicate/selected user account(s).`, 'success');
    } catch (err: any) {
      console.error('Error bulk deleting users:', err);
      showToast(err?.message || 'Failed to delete selected users.', 'error');
    } finally {
      setIsSubmitting(false);
    }
  }, [selectedUserIds, loadUsers, showToast]);

  const handleArchiveAndDeleteAllStudents = useCallback(
    async (options: { cohortLabel?: string; saveToLifetimeLedger?: boolean; useUniqueCount?: boolean }) => {
      try {
        setIsSubmitting(true);
        const res = await db.archiveAndDeleteAllStudents(options);
        setSelectedUserIds(new Set());
        setIsClearAllStudentsModalOpen(false);
        setDuplicatesOnly(false);
        await loadUsers();
        if (options.saveToLifetimeLedger !== false) {
          showToast(
            `Cleared ${res?.deletedCount ?? 0} active student accounts and added +${res?.addedToLifetimeCount ?? 0} students to your permanent Lifetime Impact Counter!`,
            'success'
          );
        } else {
          showToast(`Deleted all ${res?.deletedCount ?? 0} active student accounts.`, 'success');
        }
        return true;
      } catch (err: any) {
        console.error('Error clearing all students:', err);
        showToast(err?.message || 'Failed to clear student accounts.', 'error');
        return false;
      } finally {
        setIsSubmitting(false);
      }
    },
    [loadUsers, showToast]
  );

  const handleCreateUser = useCallback(async (payload: CreateUserPayload): Promise<boolean> => {
    try {
      setIsSubmitting(true);
      await db.createUserByAdmin(payload);
      await loadUsers();
      showToast(`Created account for ${payload.name} (${payload.role.replace('_', ' ').toUpperCase()})`, 'success');
      closeCreateModal();
      return true;
    } catch (err: any) {
      console.error('Error creating user:', err);
      showToast(err?.message || 'Failed to create user. Please try again.', 'error');
      return false;
    } finally {
      setIsSubmitting(false);
    }
  }, [loadUsers, showToast, closeCreateModal]);

  const handleResetPassword = useCallback(async (newPassword: string): Promise<boolean> => {
    if (!selectedUser) return false;

    const policyCheck = canResetUserPassword(currentUser, selectedUser);
    if (!policyCheck.allowed) {
      showToast(policyCheck.reason || 'You do not have permission to reset this user password.', 'warning');
      return false;
    }

    try {
      setIsSubmitting(true);
      await db.adminResetUserPassword(selectedUser.id, newPassword);
      showToast(`Password reset for ${selectedUser.name}. New password: ${newPassword}`, 'success');
      closeResetPasswordModal();
      return true;
    } catch (err: any) {
      console.error('Error resetting password:', err);
      showToast(err?.message || 'Failed to reset password. Please try again.', 'error');
      return false;
    } finally {
      setIsSubmitting(false);
    }
  }, [selectedUser, currentUser, showToast, closeResetPasswordModal]);

  return {
    users,
    currentUser,
    superAdminCount,
    filteredUsers: users,
    paginatedUsers: users,
    totalItems,
    duplicateTotal,
    currentPage,
    setCurrentPage: handlePageChange,
    pageSize,
    setPageSize: handlePageSizeChange,
    totalPages,
    loading,
    error,
    isSubmitting,
    stats,
    activeTab,
    setActiveTab: handleTabChange,
    searchTerm,
    setSearchTerm: handleSearchChange,
    roleFilter,
    setRoleFilter: handleRoleFilterChange,
    joinYear,
    setJoinYear: handleJoinYearChange,
    enrollmentByYear,
    duplicatesOnly,
    setDuplicatesOnly: handleDuplicatesOnlyChange,
    selectedUserIds,
    toggleSelectUser,
    toggleSelectAllPage,
    clearSelection,
    autoSelectRedundantDuplicates,
    isBulkDeleteModalOpen,
    openBulkDeleteModal: () => setIsBulkDeleteModalOpen(true),
    closeBulkDeleteModal: () => setIsBulkDeleteModalOpen(false),
    handleBulkDeleteUsers,
    isClearAllStudentsModalOpen,
    openClearAllStudentsModal: () => setIsClearAllStudentsModalOpen(true),
    closeClearAllStudentsModal: () => setIsClearAllStudentsModalOpen(false),
    handleArchiveAndDeleteAllStudents,
    impactLedger,
    selectedUser,
    editRole,
    setEditRole,
    isEditModalOpen,
    isDeleteModalOpen,
    isCreateModalOpen,
    isResetPasswordModalOpen,
    openEditModal,
    closeEditModal,
    openDeleteModal,
    closeDeleteModal,
    openCreateModal,
    closeCreateModal,
    openResetPasswordModal,
    closeResetPasswordModal,
    handleUpdateRole,
    handleDeleteUser,
    handleCreateUser,
    handleResetPassword,
    loadUsers,
    toast,
    closeToast,
  };
}
