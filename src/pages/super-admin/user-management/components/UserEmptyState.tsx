import { Search, UserX, Award, Eye, Printer } from 'lucide-react';
import Button from '../../../../components/ui/Button';

interface UserEmptyStateProps {
  hasFilters: boolean;
  onClearFilters?: () => void;
  message?: string;
  archivedStudentsCount?: number;
  cohortsCompleted?: number;
  onViewCohortHistory?: () => void;
  onPrintPitchDossier?: () => void;
}

export default function UserEmptyState({
  hasFilters,
  onClearFilters,
  message,
  archivedStudentsCount = 0,
  cohortsCompleted = 0,
  onViewCohortHistory,
  onPrintPitchDossier,
}: UserEmptyStateProps) {
  if (!hasFilters && archivedStudentsCount > 0) {
    return (
      <div className="flex flex-col items-center justify-center py-14 px-4 text-center">
        <div className="w-16 h-16 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-600 mb-4 shadow-2xs">
          <Award size={30} />
        </div>
        <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-200 mb-2">
          {archivedStudentsCount.toLocaleString()} Graduated Students Preserved in Lifetime Ledger
        </span>
        <h3 className="text-lg font-bold text-gray-900 mb-1">
          Active Student Directory is Clean (0 Active Logins)
        </h3>
        <p className="text-xs sm:text-sm text-gray-600 max-w-lg mb-5 leading-relaxed">
          Your previous <strong>{archivedStudentsCount.toLocaleString()} students</strong> across{' '}
          <strong>{cohortsCompleted || 1} graduated cohort{(cohortsCompleted || 1) === 1 ? '' : 's'}</strong> have been archived into your permanent{' '}
          <strong>Lifetime Students Served</strong> counter, and their completed quiz submissions remain accessible to Lecturers. New or returning students can now register fresh!
        </p>
        <div className="flex flex-wrap items-center justify-center gap-2.5">
          {onViewCohortHistory && (
            <Button variant="outline" size="sm" onClick={onViewCohortHistory} className="font-semibold text-xs">
              <Eye size={14} className="mr-1.5 text-indigo-600" />
              View Graduated Cohorts ({cohortsCompleted || 1})
            </Button>
          )}
          {onPrintPitchDossier && (
            <Button size="sm" onClick={onPrintPitchDossier} className="bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs">
              <Printer size={14} className="mr-1.5" />
              Print School Pitch Dossier
            </Button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center justify-center py-16 px-4 text-center">
      <div className="w-16 h-16 rounded-full bg-gray-100 flex items-center justify-center text-gray-400 mb-4">
        {hasFilters ? <Search size={28} /> : <UserX size={28} />}
      </div>
      <h3 className="text-lg font-semibold text-gray-900 mb-1">
        {hasFilters ? 'No matching users found' : 'No users in this category'}
      </h3>
      <p className="text-sm text-gray-500 max-w-sm mb-4">
        {message ||
          (hasFilters
            ? 'Try adjusting your search keywords or filter settings to find what you are looking for.'
            : 'No users have registered or been assigned to this section yet.')}
      </p>
      {hasFilters && onClearFilters && (
        <Button variant="secondary" size="sm" onClick={onClearFilters}>
          Clear Filters
        </Button>
      )}
    </div>
  );
}
