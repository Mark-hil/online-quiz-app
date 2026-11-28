import { ReactNode, useMemo } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  X,
  LogOut,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
  GraduationCap,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';

export interface MenuItem {
  label: string;
  path: string;
  icon: ReactNode;
  section?: string;
  badge?: string;
}

interface SidebarProps {
  menuItems: MenuItem[];
  isOpen: boolean;
  onClose: () => void;
  isCollapsed?: boolean;
  onToggleCollapse?: () => void;
}

const ROLE_LABELS: Record<string, { title: string; badgeClass: string }> = {
  super_admin: {
    title: 'Super Admin',
    badgeClass: 'bg-purple-500/20 text-purple-300 border-purple-400/30',
  },
  admin: {
    title: 'Academic Officer',
    badgeClass: 'bg-indigo-500/20 text-indigo-300 border-indigo-400/30',
  },
  moderator: {
    title: 'Exam Moderator',
    badgeClass: 'bg-amber-500/20 text-amber-300 border-amber-400/30',
  },
  lecturer: {
    title: 'Course Lecturer',
    badgeClass: 'bg-blue-500/20 text-blue-300 border-blue-400/30',
  },
  student: {
    title: 'Candidate Portal',
    badgeClass: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/30',
  },
};

export default function Sidebar({
  menuItems,
  isOpen,
  onClose,
  isCollapsed = false,
  onToggleCollapse,
}: SidebarProps) {
  const location = useLocation();
  const { user, signOut } = useAuth();

  const roleMeta = ROLE_LABELS[user?.role || ''] || {
    title: user?.role || 'Portal User',
    badgeClass: 'bg-slate-700 text-slate-300 border-slate-600',
  };

  const userInitials = useMemo(() => {
    if (!user?.name) return 'U';
    return user.name
      .split(' ')
      .filter(Boolean)
      .map((n) => n[0])
      .join('')
      .substring(0, 2)
      .toUpperCase();
  }, [user?.name]);

  // Group menu items by section while preserving declaration order
  const groupedSections = useMemo(() => {
    const groups: Array<{ section: string; items: MenuItem[] }> = [];
    for (const item of menuItems) {
      const sec = item.section || 'Navigation';
      const last = groups[groups.length - 1];
      if (last && last.section === sec) {
        last.items.push(item);
      } else {
        groups.push({ section: sec, items: [item] });
      }
    }
    return groups;
  }, [menuItems]);

  const handleLinkClick = () => {
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      onClose();
    }
  };

  return (
    <aside
      className={`fixed inset-y-0 left-0 z-50 flex flex-col bg-slate-950 text-slate-300 border-r border-slate-800/90 shadow-2xl transition-all duration-300 ease-in-out ${
        isCollapsed ? 'w-20' : 'w-64'
      } ${isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}
    >
      {/* ─── Brand & Workspace Header ────────────────────────────────────── */}
      <div
        className={`flex items-center justify-between h-16 border-b border-slate-800/80 flex-shrink-0 ${
          isCollapsed ? 'px-3 justify-center' : 'px-5'
        }`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 bg-gradient-to-br from-blue-500 via-indigo-600 to-blue-700 rounded-xl flex items-center justify-center shadow-md shadow-blue-950/60 border border-blue-400/30 flex-shrink-0">
            <GraduationCap size={19} className="text-white" />
          </div>
          {!isCollapsed && (
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h2 className="text-white font-extrabold text-sm tracking-tight truncate">
                  SmartExam CBT
                </h2>
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 flex-shrink-0" title="System Online" />
              </div>
              <p className="text-[11px] font-medium text-slate-400 truncate">
                {roleMeta.title} Workspace
              </p>
            </div>
          )}
        </div>

        {/* Mobile close button */}
        <button
          onClick={onClose}
          className="lg:hidden text-slate-400 hover:text-white transition-colors p-1.5 rounded-lg hover:bg-slate-800/70"
          aria-label="Close Sidebar"
        >
          <X size={18} />
        </button>

        {/* Desktop collapse toggle */}
        {onToggleCollapse && (
          <button
            onClick={onToggleCollapse}
            title={isCollapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
            className="hidden lg:flex items-center justify-center w-7 h-7 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800/80 border border-transparent hover:border-slate-700 transition-colors flex-shrink-0"
          >
            {isCollapsed ? <ChevronRight size={15} /> : <ChevronLeft size={15} />}
          </button>
        )}
      </div>

      {/* ─── Scrollable Categorized Navigation ───────────────────────────── */}
      <nav
        className="flex-1 overflow-y-auto overflow-x-hidden py-4 px-3 space-y-5 scrollbar-thin scrollbar-thumb-slate-800 scrollbar-track-transparent"
        aria-label="Sidebar Navigation"
      >
        {groupedSections.map((group) => (
          <div key={group.section} className="space-y-1">
            {!isCollapsed && groupedSections.length > 1 && (
              <div className="px-3 mb-1.5 text-[10px] font-bold uppercase tracking-widest text-slate-500 select-none">
                {group.section}
              </div>
            )}
            {isCollapsed && groupedSections.length > 1 && (
              <div className="mx-3 my-2 border-t border-slate-800/80" />
            )}

            {group.items.map((item) => {
              const isActive =
                location.pathname === item.path ||
                (item.path !== '/' &&
                  !item.path.endsWith('/dashboard') &&
                  location.pathname.startsWith(item.path));

              return (
                <Link
                  key={item.path}
                  to={item.path}
                  onClick={handleLinkClick}
                  title={isCollapsed ? `${item.label} (${group.section})` : undefined}
                  className={`group relative flex items-center ${
                    isCollapsed ? 'justify-center px-2 py-2.5' : 'gap-3 px-3 py-2.5'
                  } rounded-xl text-xs font-semibold transition-all duration-150 ${
                    isActive
                      ? 'bg-gradient-to-r from-blue-600/95 to-indigo-600/95 text-white shadow-md shadow-blue-950/40 border border-blue-400/25'
                      : 'text-slate-400 hover:text-slate-100 hover:bg-slate-900/90 border border-transparent'
                  }`}
                >
                  {/* Active Left Accent Indicator */}
                  {isActive && (
                    <span className="absolute left-0 top-2 bottom-2 w-1 bg-white rounded-r-full" />
                  )}

                  <span
                    className={`flex-shrink-0 transition-transform duration-150 group-hover:scale-105 ${
                      isActive
                        ? 'text-white'
                        : 'text-slate-400 group-hover:text-blue-400'
                    }`}
                  >
                    {item.icon}
                  </span>

                  {!isCollapsed && (
                    <span className="truncate flex-1">{item.label}</span>
                  )}

                  {!isCollapsed && item.badge && (
                    <span
                      className={`px-1.5 py-0.5 text-[10px] font-bold rounded-md ${
                        isActive
                          ? 'bg-white/20 text-white'
                          : 'bg-slate-800 text-slate-300'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </Link>
              );
            })}
          </div>
        ))}
      </nav>

      {/* ─── Authenticated User Profile & Sign-Out Footer ────────────────── */}
      <div className="p-3 border-t border-slate-800/80 bg-slate-900/60 flex-shrink-0">
        {!isCollapsed ? (
          <div className="space-y-2.5">
            <div className="flex items-center gap-2.5 px-2 py-1.5 rounded-xl bg-slate-900/90 border border-slate-800">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-500 to-blue-600 text-white font-bold text-xs flex items-center justify-center flex-shrink-0 shadow-xs">
                {userInitials}
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-xs font-bold text-white truncate">
                  {user?.name || 'Authenticated User'}
                </div>
                <div className="text-[10px] text-slate-400 truncate">
                  {user?.email || user?.index_number || ''}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 px-1">
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold uppercase border ${roleMeta.badgeClass}`}
              >
                <ShieldCheck size={11} />
                {roleMeta.title}
              </span>

              <button
                onClick={signOut}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-rose-400 hover:text-white hover:bg-rose-600/90 transition-colors cursor-pointer"
                title="Sign out of your account"
              >
                <LogOut size={13} />
                <span>Sign Out</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-2">
            <div
              className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-500 to-blue-600 text-white font-bold text-xs flex items-center justify-center"
              title={`${user?.name || 'User'} (${roleMeta.title})`}
            >
              {userInitials}
            </div>
            <button
              onClick={signOut}
              title="Sign Out"
              className="p-2 rounded-lg text-rose-400 hover:text-white hover:bg-rose-600/90 transition-colors cursor-pointer"
            >
              <LogOut size={16} />
            </button>
          </div>
        )}
      </div>
    </aside>
  );
}
