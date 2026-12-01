import { Search, X, Filter, Copy, Calendar } from 'lucide-react';
import Input from '../../../../components/ui/Input';
import Select from '../../../../components/ui/Select';
import { UserTab } from '../types';

export interface EnrollmentYearSummary {
  year: number;
  activeStudents: number;
  uniqueActiveStudents: number;
  graduatedStudents: number;
}

interface UserFiltersProps {
  activeTab: UserTab;
  searchTerm: string;
  onSearchChange: (value: string) => void;
  roleFilter: string;
  onRoleFilterChange: (value: string) => void;
  joinYear?: string;
  onJoinYearChange?: (value: string) => void;
  enrollmentByYear?: EnrollmentYearSummary[];
  totalFiltered: number;
  duplicatesOnly?: boolean;
  onDuplicatesOnlyChange?: (val: boolean) => void;
  duplicateTotal?: number;
}

export default function UserFilters({
  activeTab,
  searchTerm,
  onSearchChange,
  roleFilter,
  onRoleFilterChange,
  joinYear = 'all',
  onJoinYearChange,
  enrollmentByYear = [],
  totalFiltered,
  duplicatesOnly = false,
  onDuplicatesOnlyChange,
  duplicateTotal = 0,
}: UserFiltersProps) {
  const getRoleOptions = () => {
    if (activeTab === 'staff') {
      return [
        { value: 'all', label: 'All Staff Roles' },
        { value: 'moderator', label: 'Moderators' },
        { value: 'admin', label: 'Admins' },
        { value: 'super_admin', label: 'Super Admins' },
      ];
    }

    return [
      { value: 'all', label: 'All Roles' },
      { value: 'student', label: 'Students' },
      { value: 'lecturer', label: 'Lecturers' },
      { value: 'moderator', label: 'Moderators' },
      { value: 'admin', label: 'Admins' },
      { value: 'super_admin', label: 'Super Admins' },
    ];
  };

  const getPlaceholder = () => {
    switch (activeTab) {
      case 'students':
        return 'Search students by name, email, or index number...';
      case 'lecturers':
        return 'Search lecturers by name or email...';
      case 'staff':
        return 'Search staff & administrators by name or email...';
      default:
        return 'Search all users by name, email, or index number...';
    }
  };

  const showRoleSelect = activeTab === 'all' || activeTab === 'staff';

  return (
    <div className="p-4 bg-white border border-gray-200 rounded-xl shadow-2xs">
      <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
        <div className="flex-1 relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={17} />
          <Input
            placeholder={getPlaceholder()}
            value={searchTerm}
            onChange={(e) => onSearchChange(e.target.value)}
            className="pl-9 pr-9 text-sm"
          />
          {searchTerm && (
            <button
              onClick={() => onSearchChange('')}
              className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600 p-1"
              title="Clear search"
            >
              <X size={15} />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {showRoleSelect && (
            <div className="w-full sm:w-48 flex items-center gap-2">
              <Filter size={15} className="text-gray-400 hidden sm:block flex-shrink-0" />
              <Select
                value={roleFilter}
                onChange={(e) => onRoleFilterChange(e.target.value)}
                options={getRoleOptions()}
              />
            </div>
          )}

          {onJoinYearChange && enrollmentByYear.length > 0 && (
            <div className="w-full sm:w-44 flex items-center gap-2">
              <Calendar size={15} className="text-gray-400 hidden sm:block flex-shrink-0" />
              <Select
                value={joinYear}
                onChange={(e) => onJoinYearChange(e.target.value)}
                options={[
                  { value: 'all', label: 'All Join Years' },
                  ...enrollmentByYear.map((row) => ({
                    value: String(row.year),
                    label: `Joined ${row.year} (${row.activeStudents})`,
                  })),
                ]}
              />
            </div>
          )}

          {onDuplicatesOnlyChange && (activeTab === 'students' || activeTab === 'all') && (
            <button
              type="button"
              onClick={() => onDuplicatesOnlyChange(!duplicatesOnly)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
                duplicatesOnly
                  ? 'bg-amber-600 text-white border-amber-600 shadow-2xs'
                  : 'bg-gray-50 text-gray-700 border-gray-200 hover:bg-amber-50 hover:text-amber-800 hover:border-amber-300'
              }`}
              title="Filter accounts that share the same Student Name or Index Number"
            >
              <Copy size={13} className={duplicatesOnly ? 'text-white' : 'text-amber-600'} />
              <span>{duplicatesOnly ? 'Duplicates Filter: ON' : 'Filter Duplicates'}</span>
              {duplicateTotal > 0 && (
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                    duplicatesOnly ? 'bg-amber-800 text-white' : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  {duplicateTotal}
                </span>
              )}
            </button>
          )}

          <div className="text-xs text-gray-500 font-medium pl-1 whitespace-nowrap">
            <span className="font-bold text-gray-900">{totalFiltered}</span> result{totalFiltered !== 1 ? 's' : ''}
          </div>
        </div>
      </div>
    </div>
  );
}
