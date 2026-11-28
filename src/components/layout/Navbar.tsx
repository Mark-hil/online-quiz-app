import { useState } from 'react';
import { Menu, LogOut, User, Calendar, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';

interface NavbarProps {
  onMenuClick: () => void;
  isCollapsed?: boolean;
  isQuizPage?: boolean;
}

export default function Navbar({ onMenuClick, isCollapsed = false, isQuizPage = false }: NavbarProps) {
  const { user, signOut } = useAuth();
  const [showDropdown, setShowDropdown] = useState(false);

  const roleTitle =
    user?.role === 'super_admin'
      ? 'Super Admin'
      : user?.role === 'admin'
        ? 'Academic Officer'
        : user?.role === 'moderator'
          ? 'Exam Moderator'
          : user?.role === 'lecturer'
            ? 'Course Lecturer'
            : 'Student Candidate';

  return (
    <header
      className={`bg-white/95 backdrop-blur-md border-b border-slate-200/80 h-16 px-4 sm:px-6 sticky top-0 z-30 transition-all duration-300 flex items-center justify-between ${
        !isQuizPage ? (isCollapsed ? 'lg:pl-24' : 'lg:pl-72') : ''
      }`}
    >
      <div className="flex items-center gap-3">
        <button
          onClick={onMenuClick}
          className="lg:hidden text-slate-600 hover:text-blue-600 transition-colors p-2 rounded-lg hover:bg-slate-100"
          aria-label="Open Navigation Menu"
        >
          <Menu size={22} />
        </button>
        <div>
          <h1 className="text-sm sm:text-base font-extrabold text-slate-900 tracking-tight">
            Smart Online Examination System
          </h1>
          <p className="text-[11px] text-slate-500 hidden sm:block">
            Institutional Computer-Based Testing & Academic Registry
          </p>
        </div>
      </div>

      <div className="flex items-center gap-3">
        {/* Live Date Badge */}
        <div className="hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 text-slate-700 text-xs font-semibold border border-slate-200/80">
          <Calendar size={13} className="text-indigo-600" />
          <span>
            {new Date().toLocaleDateString('en-US', {
              weekday: 'short',
              month: 'short',
              day: 'numeric',
              year: 'numeric',
            })}
          </span>
        </div>

        {/* User Profile Dropdown */}
        <div className="relative">
          <button
            onClick={() => setShowDropdown(!showDropdown)}
            className="flex items-center gap-2.5 text-slate-700 hover:text-blue-600 transition-colors px-2.5 py-1.5 rounded-xl hover:bg-slate-100 border border-transparent hover:border-slate-200 cursor-pointer"
          >
            <div className="w-8 h-8 bg-gradient-to-br from-blue-600 to-indigo-600 rounded-lg flex items-center justify-center shadow-2xs">
              <User size={15} className="text-white" />
            </div>
            <div className="hidden md:block text-left">
              <div className="text-xs font-bold text-slate-900 leading-tight">{user?.name}</div>
              <div className="text-[10px] font-semibold text-indigo-600 flex items-center gap-1">
                <ShieldCheck size={10} />
                {roleTitle}
              </div>
            </div>
          </button>

          {showDropdown && (
            <div className="absolute right-0 mt-2 w-56 bg-white rounded-xl shadow-xl border border-slate-200 py-2 z-50">
              <div className="px-4 py-2 border-b border-slate-100">
                <div className="text-xs font-bold text-slate-900 truncate">{user?.name}</div>
                <div className="text-[11px] text-slate-500 truncate">{user?.email || user?.index_number}</div>
                <span className="inline-block mt-1 px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-indigo-50 text-indigo-700 border border-indigo-200">
                  {roleTitle}
                </span>
              </div>
              <button
                onClick={signOut}
                className="w-full px-4 py-2.5 text-left text-xs font-semibold text-rose-600 hover:bg-rose-50 flex items-center gap-2.5 cursor-pointer"
              >
                <LogOut size={15} />
                Sign Out
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
