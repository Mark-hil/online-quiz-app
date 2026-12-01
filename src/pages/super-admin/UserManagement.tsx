import { useState } from 'react';
import {
  UserPlus,
  Download,
  Trash2,
  Sparkles,
  AlertTriangle,
  X,
  Award,
  Printer,
  GraduationCap,
  CheckCircle2,
  Eye,
  Calendar,
} from 'lucide-react';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import Toast from '../../components/ui/Toast';
import Modal from '../../components/ui/Modal';
import Input from '../../components/ui/Input';
import { db } from '../../lib/database';
import { printPlatformTractionReport } from '../../utils/academicExportUtils';
import { useUserManagement } from './user-management/hooks/useUserManagement';
import UserStatsCards from './user-management/components/UserStatsCards';
import UserFilters from './user-management/components/UserFilters';
import StudentTable from './user-management/components/StudentTable';
import StaffTable from './user-management/components/StaffTable';
import UserTable from './user-management/components/UserTable';
import EditUserRoleModal from './user-management/components/EditUserRoleModal';
import DeleteUserModal from './user-management/components/DeleteUserModal';
import CreateUserModal from './user-management/components/CreateUserModal';
import ResetUserPasswordModal from './user-management/components/ResetUserPasswordModal';

export default function UserManagement() {
  const {
    currentUser,
    paginatedUsers,
    totalItems,
    duplicateTotal,
    currentPage,
    setCurrentPage,
    pageSize,
    setPageSize,
    totalPages,
    loading,
    error,
    isSubmitting,
    stats,
    activeTab,
    setActiveTab,
    searchTerm,
    setSearchTerm,
    roleFilter,
    setRoleFilter,
    joinYear,
    setJoinYear,
    enrollmentByYear,
    duplicatesOnly,
    setDuplicatesOnly,
    selectedUserIds,
    toggleSelectUser,
    toggleSelectAllPage,
    clearSelection,
    autoSelectRedundantDuplicates,
    isBulkDeleteModalOpen,
    openBulkDeleteModal,
    closeBulkDeleteModal,
    handleBulkDeleteUsers,
    isClearAllStudentsModalOpen,
    openClearAllStudentsModal,
    closeClearAllStudentsModal,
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
    toast,
    closeToast,
  } = useUserManagement();

  const [isExportingUsers, setIsExportingUsers] = useState(false);
  const [cohortLabel, setCohortLabel] = useState(
    `Academic Cohort (${new Date().getFullYear()})`
  );
  const [saveToLifetimeLedger, setSaveToLifetimeLedger] = useState(true);
  const [useUniqueCount, setUseUniqueCount] = useState(true);
  const [isCohortHistoryModalOpen, setIsCohortHistoryModalOpen] = useState(false);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-24 space-y-3">
        <div className="w-8 h-8 border-3 border-blue-600 border-t-transparent rounded-full animate-spin" />
        <p className="text-sm font-medium text-gray-500">Loading user directory...</p>
      </div>
    );
  }

  const hasFilters = Boolean(searchTerm.trim() || roleFilter !== 'all' || duplicatesOnly);
  const clearFilters = () => {
    setSearchTerm('');
    setRoleFilter('all');
    setDuplicatesOnly(false);
  };

  const handleExportUsersCSV = async () => {
    setIsExportingUsers(true);
    try {
      const allUsers = ((await db.getAllUsers()) as any[]) || [];
      const q = searchTerm.trim().toLowerCase();

      const filtered = allUsers.filter((u) => {
        if (activeTab === 'students' && u.role !== 'student') return false;
        if (activeTab === 'lecturers' && u.role !== 'lecturer') return false;
        if (activeTab === 'staff' && !['moderator', 'admin', 'super_admin'].includes(u.role)) return false;
        if (roleFilter !== 'all' && u.role !== roleFilter) return false;
        if (!q) return true;
        return (
          (u.name || '').toLowerCase().includes(q) ||
          (u.email || '').toLowerCase().includes(q) ||
          (u.index_number || '').toLowerCase().includes(q)
        );
      });

      if (filtered.length === 0) {
        alert('No matching user records to export.');
        return;
      }

      const headers = ['Index Number / Student ID', 'Full Name', 'Email Address', 'Role', 'Enrolled Date'];
      const rows = filtered.map((u) => [
        u.index_number || 'N/A',
        u.name || 'Unnamed',
        u.email || 'N/A',
        (u.role || 'student').replace('_', ' ').toUpperCase(),
        u.created_at ? new Date(u.created_at).toLocaleDateString() : 'N/A',
      ]);

      const csvContent =
        '\uFEFF' +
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

      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      const timestamp = new Date().toISOString().slice(0, 10);
      const scopeLabel = activeTab === 'students' ? 'Student_Directory' : `Users_${activeTab}`;
      link.href = url;
      link.download = `${scopeLabel}_${timestamp}.csv`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Error exporting user directory CSV:', err);
      alert('Failed to export user directory.');
    } finally {
      setIsExportingUsers(false);
    }
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Toast Notification */}
      {toast && (
        <Toast
          message={toast.message}
          type={toast.type}
          onClose={closeToast}
          duration={3500}
        />
      )}

      {/* Clean Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold text-gray-900 tracking-tight">User Management</h1>
            <Badge variant="primary">
              {currentUser?.role === 'super_admin' ? 'Super Admin' : 'Academic Officer'}
            </Badge>
          </div>
          <p className="text-sm text-gray-600 mt-0.5">
            Manage students, lecturers, and administrative roles, clean duplicate accounts, and track cohort traction.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            variant="outline"
            size="sm"
            onClick={handleExportUsersCSV}
            disabled={isExportingUsers || totalItems === 0}
          >
            <Download size={15} className="mr-1.5" />
            {isExportingUsers
              ? 'Exporting...'
              : activeTab === 'students'
                ? 'Export Students CSV'
                : 'Export Users CSV'}
          </Button>
          {currentUser?.role === 'super_admin' && (
            <Button onClick={openCreateModal} size="sm">
              <UserPlus size={15} className="mr-1.5" />
              Create User
            </Button>
          )}
        </div>
      </div>

      {/* Error alert if any */}
      {error && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Interactive Role Selector Cards (Acts as both KPI summary & Tab switcher) */}
      <UserStatsCards
        stats={stats}
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        lifetimeStudentsServed={impactLedger?.lifetimeStudentsServed}
        archivedStudentsCount={impactLedger?.archivedStudents}
      />

      {/* Compact Institutional Impact & Cohort Management Bar */}
      {impactLedger && (impactLedger.lifetimeStudentsServed > 0 || impactLedger.cohortsCompleted > 0 || stats.students > 0) && (
        <div className="bg-white border border-indigo-200/90 rounded-xl p-4 shadow-2xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3.5">
            <div className="p-2.5 bg-indigo-50 text-indigo-600 rounded-xl border border-indigo-100 flex-shrink-0">
              <Award size={22} />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-bold uppercase tracking-wider text-indigo-700">
                  Institutional Impact & Cohort Ledger
                </span>
                <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                  {impactLedger.lifetimeStudentsServed.toLocaleString()} Lifetime Students Served
                </span>
                <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-700">
                  {impactLedger.cohortsCompleted} Graduated Cohort{impactLedger.cohortsCompleted === 1 ? '' : 's'}
                </span>
              </div>
              <p className="text-xs text-gray-600 mt-1">
                {stats.students === 0
                  ? `Active student directory is clean (0 active students) • ${impactLedger.lifetimeExamsDelivered.toLocaleString()} cumulative exams delivered across past cohorts.`
                  : `${stats.students.toLocaleString()} active enrolled students (${impactLedger.activeUniqueStudents.toLocaleString()} unique) • ${impactLedger.archivedStudents.toLocaleString()} graduated in past cohorts • ${impactLedger.lifetimeExamsDelivered.toLocaleString()} exams delivered.`}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto">
            <Button
              size="sm"
              variant="outline"
              onClick={() => setIsCohortHistoryModalOpen(true)}
              className="text-xs border-gray-300 text-gray-700 hover:bg-gray-50 font-semibold"
            >
              <Eye size={14} className="mr-1.5 text-indigo-600" />
              Cohort History ({impactLedger.cohortsCompleted})
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => printPlatformTractionReport(impactLedger)}
              className="text-xs border-indigo-200 text-indigo-700 bg-indigo-50/60 hover:bg-indigo-100 font-semibold"
            >
              <Printer size={14} className="mr-1.5" />
              Print Pitch Dossier
            </Button>
            {currentUser?.role === 'super_admin' && stats.students > 0 && (
              <Button
                size="sm"
                variant="outline"
                onClick={openClearAllStudentsModal}
                className="text-xs border-red-200 text-red-700 bg-red-50/60 hover:bg-red-100 font-semibold"
                title="Graduate current cohort, save count to Lifetime Ledger, and clear active student accounts"
              >
                <GraduationCap size={14} className="mr-1.5" />
                Graduate & Clear Roster ({stats.students})
              </Button>
            )}
          </div>
        </div>
      )}

      {/* Student Enrollment by Join Year Strip */}
      {enrollmentByYear.length > 0 && (activeTab === 'students' || activeTab === 'all') && (
        <div className="px-4 py-3 bg-white border border-slate-200 rounded-xl flex flex-wrap items-center justify-between gap-2.5 shadow-2xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mr-1">
              Student Intake by Year:
            </span>
            <button
              type="button"
              onClick={() => setJoinYear('all')}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition-colors ${
                joinYear === 'all'
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              All Years ({stats.students.toLocaleString()} active)
            </button>
            {enrollmentByYear.map((row) => {
              const isSelected = joinYear === String(row.year);
              return (
                <button
                  key={row.year}
                  type="button"
                  onClick={() => {
                    if (activeTab !== 'students') setActiveTab('students');
                    setJoinYear(isSelected ? 'all' : String(row.year));
                  }}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition-colors ${
                    isSelected
                      ? 'bg-blue-600 text-white border-blue-600 shadow-2xs'
                      : 'bg-blue-50/60 text-blue-800 border-blue-200/80 hover:bg-blue-100'
                  }`}
                >
                  {row.year}: {row.activeStudents.toLocaleString()} active
                  {row.graduatedStudents > 0
                    ? ` • ${row.graduatedStudents.toLocaleString()} graduated`
                    : ''}
                </button>
              );
            })}
          </div>
          {joinYear !== 'all' && (
            <span className="text-xs font-medium text-blue-700">
              Filtered to <strong>{joinYear}</strong> intake ({totalItems.toLocaleString()} matching)
            </span>
          )}
        </div>
      )}

      {/* Search & Filters Bar */}
      <UserFilters
        activeTab={activeTab}
        searchTerm={searchTerm}
        onSearchChange={setSearchTerm}
        roleFilter={roleFilter}
        onRoleFilterChange={setRoleFilter}
        joinYear={joinYear}
        onJoinYearChange={setJoinYear}
        enrollmentByYear={enrollmentByYear}
        totalFiltered={totalItems}
        duplicatesOnly={duplicatesOnly}
        onDuplicatesOnlyChange={setDuplicatesOnly}
        duplicateTotal={duplicateTotal}
      />

      {/* Contextual Bulk & Duplicate Action Bar */}
      {(selectedUserIds.size > 0 || duplicatesOnly) && (
        <div className="px-4 py-3 bg-amber-50/90 border border-amber-300 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="px-2.5 py-1 rounded-lg text-xs font-extrabold bg-amber-600 text-white">
              {selectedUserIds.size} Selected
            </span>
            <div>
              <p className="text-xs font-bold text-gray-900">
                {duplicatesOnly
                  ? 'Duplicate Cleanup Mode — Grouped by Student Name & Index Number'
                  : 'Bulk Account Selection Active'}
              </p>
              <p className="text-[11px] text-gray-600">
                Keep the account with <b className="text-emerald-700">Completed</b> exam activity and remove redundant <b className="text-gray-700">0 Attempts</b> copies.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={autoSelectRedundantDuplicates}
              disabled={isSubmitting}
              className="text-xs border-indigo-300 text-indigo-700 bg-white hover:bg-indigo-50 font-semibold"
            >
              <Sparkles size={13} className="mr-1.5" />
              Auto-Select Redundant Copies
            </Button>

            {selectedUserIds.size > 0 && (
              <>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={clearSelection}
                  disabled={isSubmitting}
                  className="text-xs"
                >
                  <X size={13} className="mr-1" />
                  Clear
                </Button>
                <Button
                  size="sm"
                  variant="danger"
                  onClick={openBulkDeleteModal}
                  disabled={isSubmitting}
                  className="text-xs font-bold"
                >
                  <Trash2 size={13} className="mr-1.5" />
                  Delete Selected ({selectedUserIds.size})
                </Button>
              </>
            )}
          </div>
        </div>
      )}

      {/* Separated Content Views */}
      <div className="mt-4">
        {activeTab === 'students' && (
          <StudentTable
            students={paginatedUsers}
            currentUserId={currentUser?.id}
            currentUserRole={currentUser?.role}
            onEdit={openEditModal}
            onDelete={openDeleteModal}
            onResetPassword={openResetPasswordModal}
            selectedUserIds={selectedUserIds}
            onToggleSelectUser={toggleSelectUser}
            onToggleSelectAllPage={toggleSelectAllPage}
            hasFilters={hasFilters}
            onClearFilters={clearFilters}
            archivedStudentsCount={impactLedger?.archivedStudents || 0}
            cohortsCompleted={impactLedger?.cohortsCompleted || 0}
            onViewCohortHistory={() => setIsCohortHistoryModalOpen(true)}
            onPrintPitchDossier={impactLedger ? () => printPlatformTractionReport(impactLedger) : undefined}
            pagination={{
              currentPage,
              totalPages,
              onPageChange: setCurrentPage,
              totalItems,
              itemsPerPage: pageSize,
              onItemsPerPageChange: setPageSize,
            }}
          />
        )}

        {activeTab === 'lecturers' && (
          <StaffTable
            staffMembers={paginatedUsers}
            currentUserId={currentUser?.id}
            currentUserRole={currentUser?.role}
            onEdit={openEditModal}
            onDelete={openDeleteModal}
            onResetPassword={openResetPasswordModal}
            hasFilters={hasFilters}
            onClearFilters={clearFilters}
            title="Lecturers"
            pagination={{
              currentPage,
              totalPages,
              onPageChange: setCurrentPage,
              totalItems,
              itemsPerPage: pageSize,
              onItemsPerPageChange: setPageSize,
            }}
          />
        )}

        {activeTab === 'staff' && (
          <StaffTable
            staffMembers={paginatedUsers}
            currentUserId={currentUser?.id}
            currentUserRole={currentUser?.role}
            onEdit={openEditModal}
            onDelete={openDeleteModal}
            onResetPassword={openResetPasswordModal}
            hasFilters={hasFilters}
            onClearFilters={clearFilters}
            title="Administrative Staff"
            pagination={{
              currentPage,
              totalPages,
              onPageChange: setCurrentPage,
              totalItems,
              itemsPerPage: pageSize,
              onItemsPerPageChange: setPageSize,
            }}
          />
        )}

        {activeTab === 'all' && (
          <UserTable
            users={paginatedUsers}
            currentUserId={currentUser?.id}
            currentUserRole={currentUser?.role}
            onEdit={openEditModal}
            onDelete={openDeleteModal}
            onResetPassword={openResetPasswordModal}
            selectedUserIds={selectedUserIds}
            onToggleSelectUser={toggleSelectUser}
            onToggleSelectAllPage={toggleSelectAllPage}
            hasFilters={hasFilters}
            onClearFilters={clearFilters}
            pagination={{
              currentPage,
              totalPages,
              onPageChange: setCurrentPage,
              totalItems,
              itemsPerPage: pageSize,
              onItemsPerPageChange: setPageSize,
            }}
          />
        )}
      </div>

      {/* Bulk Delete Confirmation Modal */}
      <Modal
        isOpen={isBulkDeleteModalOpen}
        onClose={closeBulkDeleteModal}
        title={`Confirm Bulk Delete (${selectedUserIds.size} Account${selectedUserIds.size === 1 ? '' : 's'})`}
        size="sm"
      >
        <div className="space-y-4">
          <div className="bg-red-50 border border-red-200 rounded-lg p-4 flex items-start gap-3">
            <AlertTriangle className="text-red-600 flex-shrink-0 mt-0.5" size={20} />
            <div className="space-y-1">
              <p className="text-sm font-semibold text-red-900">
                Permanently delete {selectedUserIds.size} selected account{selectedUserIds.size === 1 ? '' : 's'}?
              </p>
              <p className="text-xs text-red-700 leading-relaxed">
                This will remove the selected duplicate/student profile(s) and clean up their session links so your student roster and broadsheets are completely clean. This action cannot be undone.
              </p>
            </div>
          </div>

          <div className="flex justify-end gap-2.5 pt-2 border-t border-gray-100">
            <Button variant="secondary" onClick={closeBulkDeleteModal} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button variant="danger" onClick={handleBulkDeleteUsers} disabled={isSubmitting}>
              <Trash2 size={15} className="mr-1.5" />
              {isSubmitting ? 'Deleting...' : `Yes, Delete ${selectedUserIds.size} Account${selectedUserIds.size === 1 ? '' : 's'}`}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Graduate & Clear All Students Modal */}
      <Modal
        isOpen={isClearAllStudentsModalOpen}
        onClose={closeClearAllStudentsModal}
        title="Graduate & Clear All Active Student Accounts"
        size="md"
      >
        <div className="space-y-4">
          <div className="p-4 bg-indigo-50 border border-indigo-200 rounded-xl flex items-start gap-3">
            <GraduationCap className="text-indigo-600 flex-shrink-0 mt-0.5" size={22} />
            <div className="space-y-1">
              <p className="text-sm font-bold text-indigo-950">
                Clean Your Student Table While Keeping Your Traction Numbers for School Pitches
              </p>
              <p className="text-xs text-indigo-800 leading-relaxed">
                This will delete all <strong>{stats.students}</strong> active student logins so your Student Directory is completely clean for a new school or new semester.
              </p>
            </div>
          </div>

          {/* Save to Lifetime Impact Ledger Option */}
          <div className="p-4 bg-gray-50 border border-gray-200 rounded-xl space-y-3">
            <label className="flex items-start gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={saveToLifetimeLedger}
                onChange={(e) => setSaveToLifetimeLedger(e.target.checked)}
                className="mt-0.5 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500 h-4 w-4"
              />
              <div>
                <span className="text-xs font-bold text-gray-900 block">
                  Save Student Count to Permanent &quot;Lifetime Students Served&quot; Pitch Ledger (Recommended)
                </span>
                <span className="text-[11px] text-gray-600 block mt-0.5">
                  Preserves your cumulative student reach and exam volume in the Institutional Impact Ledger & Printable School Pitch Dossier even after student accounts are deleted.
                </span>
              </div>
            </label>

            {saveToLifetimeLedger && (
              <div className="pl-6 space-y-3 pt-2 border-t border-gray-200">
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">
                    Which student count should be added to your Lifetime Pitch Counter?
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setUseUniqueCount(true)}
                      className={`p-2.5 rounded-lg border text-left text-xs transition-all ${
                        useUniqueCount
                          ? 'bg-emerald-50 border-emerald-500 text-emerald-950 font-bold ring-1 ring-emerald-500/30'
                          : 'bg-white border-gray-200 text-gray-700 hover:bg-gray-100'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span>Deduplicated Unique Students</span>
                        {useUniqueCount && <CheckCircle2 size={14} className="text-emerald-600" />}
                      </div>
                      <p className="text-lg font-extrabold text-emerald-700 mt-0.5">
                        +{impactLedger?.activeUniqueStudents ?? stats.students} Students
                      </p>
                      <span className="text-[10px] text-gray-500 block">
                        Excludes duplicate registrations (Best & most accurate)
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setUseUniqueCount(false)}
                      className={`p-2.5 rounded-lg border text-left text-xs transition-all ${
                        !useUniqueCount
                          ? 'bg-blue-50 border-blue-500 text-blue-950 font-bold ring-1 ring-blue-500/30'
                          : 'bg-white border-gray-200 text-gray-700 hover:bg-gray-100'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span>Total Registered Accounts</span>
                        {!useUniqueCount && <CheckCircle2 size={14} className="text-blue-600" />}
                      </div>
                      <p className="text-lg font-extrabold text-blue-700 mt-0.5">
                        +{stats.students} Accounts
                      </p>
                      <span className="text-[10px] text-gray-500 block">
                        Includes all raw student registrations
                      </span>
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">
                    Cohort / Deployment Milestone Label
                  </label>
                  <Input
                    value={cohortLabel}
                    onChange={(e) => setCohortLabel(e.target.value)}
                    placeholder="e.g. 2026 University Examination Cohort"
                    className="text-xs bg-white"
                  />
                </div>
              </div>
            )}
          </div>

          <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900 flex items-center gap-2">
            <AlertTriangle size={15} className="text-amber-600 flex-shrink-0" />
            <span>
              All Lecturers, Moderators, Admins, Super Admins, Courses, and Question Banks will remain 100% untouched.
            </span>
          </div>

          <div className="flex justify-end gap-2.5 pt-2 border-t border-gray-100">
            <Button variant="secondary" onClick={closeClearAllStudentsModal} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button
              variant="danger"
              onClick={() =>
                handleArchiveAndDeleteAllStudents({
                  cohortLabel,
                  saveToLifetimeLedger,
                  useUniqueCount,
                })
              }
              disabled={isSubmitting}
              className="font-bold"
            >
              <Trash2 size={15} className="mr-1.5" />
              {isSubmitting
                ? 'Clearing Student Roster...'
                : saveToLifetimeLedger
                  ? `Save +${useUniqueCount ? (impactLedger?.activeUniqueStudents ?? stats.students) : stats.students} to Lifetime & Delete All Students`
                  : `Delete All ${stats.students} Students`}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Graduated Academic Cohorts & Lifetime Impact Ledger Modal */}
      <Modal
        isOpen={isCohortHistoryModalOpen}
        onClose={() => setIsCohortHistoryModalOpen(false)}
        title="Graduated Academic Cohorts & Institutional Impact Ledger"
        size="lg"
      >
        <div className="space-y-5">
          {/* Top Summary Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl text-center">
              <span className="text-[10px] font-bold uppercase text-emerald-700 block">
                Lifetime Students Served
              </span>
              <p className="text-2xl font-black text-emerald-900 mt-0.5">
                {(impactLedger?.lifetimeStudentsServed ?? 0).toLocaleString()}
              </p>
              <span className="text-[11px] text-emerald-700 font-medium">
                {stats.students} active • {impactLedger?.archivedStudents ?? 0} graduated
              </span>
            </div>

            <div className="p-3.5 bg-blue-50 border border-blue-200 rounded-xl text-center">
              <span className="text-[10px] font-bold uppercase text-blue-700 block">
                Lifetime Exams Delivered
              </span>
              <p className="text-2xl font-black text-blue-900 mt-0.5">
                {(impactLedger?.lifetimeExamsDelivered ?? 0).toLocaleString()}
              </p>
              <span className="text-[11px] text-blue-700 font-medium">All-time sittings</span>
            </div>

            <div className="p-3.5 bg-indigo-50 border border-indigo-200 rounded-xl text-center">
              <span className="text-[10px] font-bold uppercase text-indigo-700 block">
                Questions Auto-Graded
              </span>
              <p className="text-2xl font-black text-indigo-900 mt-0.5">
                {(impactLedger?.lifetimeAnswersGraded ?? 0).toLocaleString()}
              </p>
              <span className="text-[11px] text-indigo-700 font-medium">All-time responses</span>
            </div>

            <div className="p-3.5 bg-purple-50 border border-purple-200 rounded-xl text-center">
              <span className="text-[10px] font-bold uppercase text-purple-700 block">
                Graduated Cohorts
              </span>
              <p className="text-2xl font-black text-purple-900 mt-0.5">
                {impactLedger?.cohortsCompleted ?? 0}
              </p>
              <span className="text-[11px] text-purple-700 font-medium">Archived terms</span>
            </div>
          </div>

          {/* Cohort History Table */}
          <div className="border border-gray-200 rounded-xl overflow-hidden">
            <div className="px-4 py-3 bg-gray-50 border-b border-gray-200 flex items-center justify-between">
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-gray-800">
                  Completed & Archived Academic Cohorts
                </h4>
                <p className="text-[11px] text-gray-500">
                  Permanent institutional record of every student cohort cleared and graduated on the platform.
                </p>
              </div>
              {impactLedger && (
                <Button
                  size="sm"
                  onClick={() => printPlatformTractionReport(impactLedger)}
                  className="bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold"
                >
                  <Printer size={13} className="mr-1.5" />
                  Print School Pitch Dossier
                </Button>
              )}
            </div>

            {!impactLedger?.cohortHistory || impactLedger.cohortHistory.length === 0 ? (
              <div className="py-10 px-4 text-center text-xs text-gray-500 space-y-2">
                <GraduationCap size={32} className="mx-auto text-gray-300" />
                <p className="font-semibold text-gray-700">No Graduated Cohorts Archived Yet</p>
                <p className="max-w-md mx-auto">
                  When you click <b>&quot;Clear All Students&quot;</b> with <i>&quot;Save Student Count to Permanent Lifetime Ledger&quot;</i> checked, your cohort milestone will appear right here.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto max-h-72 overflow-y-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-gray-50 border-b border-gray-200 text-gray-600 font-bold uppercase sticky top-0">
                    <tr>
                      <th className="py-2.5 px-4">#</th>
                      <th className="py-2.5 px-4">Cohort / Milestone Label</th>
                      <th className="py-2.5 px-4">Students Added</th>
                      <th className="py-2.5 px-4">Exam Sittings</th>
                      <th className="py-2.5 px-4">Responses Graded</th>
                      <th className="py-2.5 px-4">Graduated Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {impactLedger.cohortHistory.map((c: any, idx: number) => (
                      <tr key={c.id || idx} className="hover:bg-blue-50/30">
                        <td className="py-3 px-4 font-mono text-gray-400">{idx + 1}</td>
                        <td className="py-3 px-4">
                          <span className="font-bold text-gray-900">{c.label}</span>
                          {c.archivedBy && (
                            <span className="block text-[10px] text-gray-400">
                              Archived by {c.archivedBy}
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-extrabold bg-emerald-50 text-emerald-800 border border-emerald-200">
                            +{(c.studentsCountAdded || c.uniqueStudentsCount || c.rawStudentsCount || 0).toLocaleString()} Students
                          </span>
                        </td>
                        <td className="py-3 px-4 font-semibold text-gray-800">
                          {(c.attemptsCount || 0).toLocaleString()}
                        </td>
                        <td className="py-3 px-4 font-semibold text-gray-800">
                          {(c.answersCount || 0).toLocaleString()}
                        </td>
                        <td className="py-3 px-4 text-gray-600 whitespace-nowrap">
                          <span className="inline-flex items-center gap-1">
                            <Calendar size={12} className="text-gray-400" />
                            {new Date(c.archivedAt).toLocaleDateString()}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="flex justify-end pt-2 border-t border-gray-100">
            <Button variant="secondary" size="sm" onClick={() => setIsCohortHistoryModalOpen(false)}>
              Close
            </Button>
          </div>
        </div>
      </Modal>

      {/* Modals */}
      <EditUserRoleModal
        isOpen={isEditModalOpen}
        user={selectedUser}
        currentUser={currentUser}
        selectedRole={editRole}
        onChangeRole={setEditRole}
        onConfirm={handleUpdateRole}
        onClose={closeEditModal}
        isSubmitting={isSubmitting}
      />

      <DeleteUserModal
        isOpen={isDeleteModalOpen}
        user={selectedUser}
        onConfirm={handleDeleteUser}
        onClose={closeDeleteModal}
        isSubmitting={isSubmitting}
      />

      <CreateUserModal
        isOpen={isCreateModalOpen}
        onClose={closeCreateModal}
        onSubmit={handleCreateUser}
        isSubmitting={isSubmitting}
      />

      <ResetUserPasswordModal
        isOpen={isResetPasswordModalOpen}
        onClose={closeResetPasswordModal}
        user={selectedUser}
        onSubmit={handleResetPassword}
        isSubmitting={isSubmitting}
      />
    </div>
  );
}
