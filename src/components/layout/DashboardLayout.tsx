import { ReactNode, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useLocation } from 'react-router-dom';
import Navbar from './Navbar';
import Sidebar, { MenuItem } from './Sidebar';

interface DashboardLayoutProps {
  children: ReactNode;
  menuItems: MenuItem[];
}

export default function DashboardLayout({ children, menuItems }: DashboardLayoutProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(false);
  const location = useLocation();
  const isQuizPage = location.pathname.includes('/student/quiz/');

  return (
    <div className="min-h-screen bg-slate-50/80">
      <Navbar onMenuClick={() => setSidebarOpen(!sidebarOpen)} isCollapsed={isCollapsed} isQuizPage={isQuizPage} />

      <div className="flex relative">
        <AnimatePresence>
          {sidebarOpen && !isQuizPage && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs z-40 lg:hidden"
              onClick={() => setSidebarOpen(false)}
            />
          )}
        </AnimatePresence>

        {!isQuizPage && (
          <Sidebar
            menuItems={menuItems}
            isOpen={sidebarOpen}
            onClose={() => setSidebarOpen(false)}
            isCollapsed={isCollapsed}
            onToggleCollapse={() => setIsCollapsed((prev) => !prev)}
          />
        )}

        <motion.main
          className={`flex-1 p-4 sm:p-6 transition-all duration-300 ${
            !isQuizPage ? (isCollapsed ? 'lg:ml-20' : 'lg:ml-64') : ''
          } min-h-[calc(100vh-4rem)]`}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.2 }}
        >
          <div className="max-w-7xl mx-auto">
            <div className="bg-white rounded-2xl shadow-xs p-5 sm:p-6 border border-slate-200/80">
              {children}
            </div>
          </div>
        </motion.main>
      </div>
    </div>
  );
}
