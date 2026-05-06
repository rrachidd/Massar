import React from 'react';
import { 
  LayoutDashboard, BookOpen, FileText, Bell, 
  MessageSquare, Users, BarChart3, Settings, LogOut, User,
  GraduationCap, Sparkles, Clock, X
} from 'lucide-react';
import { User as UserType } from '../types';

interface SidebarProps {
  user: UserType;
  currentPage: string;
  setCurrentPage: (page: any) => void;
  onLogout: () => void;
  isOpen?: boolean;
  onClose?: () => void;
}

export function Sidebar({ user, currentPage, setCurrentPage, onLogout, isOpen, onClose }: SidebarProps) {
  const isTeacher = user.role?.toLowerCase() === 'teacher';
  const isAdmin = user.role?.toLowerCase() === 'admin';

  const menuItems = isAdmin ? [
    { id: 'dashboard', label: 'الرئيسية', icon: <LayoutDashboard /> },
    { id: 'teachers', label: 'إدارة الأساتذة', icon: <Users /> },
    { id: 'students', label: 'إدارة التلاميذ', icon: <GraduationCap /> },
    { id: 'classes', label: 'إدارة الأقسام', icon: <BookOpen /> },
    { id: 'admin-attendance', label: 'الغيابات والتأخرات', icon: <Clock /> },
    { id: 'admin-stats', label: 'الإحصائيات', icon: <BarChart3 /> },
    { id: 'settings', label: 'الإعدادات', icon: <Settings /> },
  ] : isTeacher ? [
    { id: 'dashboard', label: 'الرئيسية', icon: <LayoutDashboard /> },
    { id: 'lessons', label: 'الدروس', icon: <BookOpen /> },
    { id: 'exams', label: 'الامتحانات', icon: <FileText /> },
    { id: 'attendance', label: 'الغيابات والتأخرات', icon: <Clock /> },
    { id: 'ai-studio', label: 'توليد الإمتحانات', icon: <Sparkles className="text-yellow-400" /> },
    { id: 'lesson-summaries', label: 'ملخصات الدروس', icon: <FileText className="text-emerald-500" /> },
    { id: 'news', label: 'المستجدات', icon: <Bell /> },
    { id: 'messages', label: 'الرسائل', icon: <MessageSquare /> },
    { id: 'students', label: 'التلاميذ', icon: <Users /> },
    { id: 'stats', label: 'الإحصائيات', icon: <BarChart3 /> },
    { id: 'settings', label: 'الإعدادات', icon: <Settings /> },
  ] : [
    { id: 'dashboard', label: 'الرئيسية', icon: <LayoutDashboard /> },
    { id: 'lessons', label: 'دروسي', icon: <BookOpen /> },
    { id: 'exams', label: 'الامتحانات', icon: <FileText /> },
    { id: 'student-attendance', label: 'تتبع الغياب', icon: <Clock /> },
    { id: 'news', label: 'المستجدات', icon: <Bell /> },
    { id: 'messages', label: 'الرسائل', icon: <MessageSquare /> },
    { id: 'profile', label: 'ملفي الشخصي', icon: <User /> },
    { id: 'settings', label: 'الإعدادات', icon: <Settings /> },
  ];

  return (
    <>
      <aside className={`
        fixed inset-y-0 right-0 z-50 w-64 flex flex-col transition-transform duration-300 transform
        ${isOpen ? 'translate-x-0' : 'translate-x-full lg:translate-x-0'}
        ${isTeacher ? 'sidebar-gradient-teacher' : 'sidebar-gradient-student'}
      `}>
        <div className="p-6 flex flex-col items-center relative">
          <button 
            onClick={onClose}
            className="lg:hidden absolute top-4 left-4 p-2 text-white/60 hover:text-white"
          >
            <X size={20} />
          </button>
          <div className="w-16 h-16 bg-white/20 rounded-2xl flex items-center justify-center backdrop-blur-sm mb-4">
            <BookOpen className="text-white w-8 h-8" />
          </div>
          <h2 className="text-white font-bold text-lg text-center px-2">{user.name}</h2>
          <p className="text-white/80 text-[10px] font-bold mt-1">
            {isAdmin ? 'مدير المؤسسة' : isTeacher ? (user.subject || 'أستاذ') : (user.className || 'تلميذ')}
          </p>
          {!isAdmin && (
            <p className="text-white/50 text-[8px] mt-0.5 opacity-80 uppercase tracking-tighter">
              {user.role === 'student' ? user.massarId : user.username}
            </p>
          )}
        </div>

      <nav className="flex-1 px-4 py-4 space-y-1">
        {menuItems.map((item) => (
          <button
            key={item.id}
            onClick={() => setCurrentPage(item.id)}
            className={`flex items-center gap-3 w-full p-3 rounded-xl transition-all font-medium text-sm relative group
              ${currentPage === item.id 
                ? 'bg-white/20 text-white shadow-sm' 
                : 'text-white/70 hover:text-white hover:bg-white/10'}
              ${item.id === 'ai-studio' ? 'border border-yellow-400/30 bg-yellow-400/5' : ''}
            `}
          >
            <span className={currentPage === item.id ? 'text-white' : 'text-white/60'}>
              {React.cloneElement(item.icon as React.ReactElement, { size: 18 })}
            </span>
            <span>{item.label}</span>
            {item.id === 'ai-studio' && (
              <span className="absolute left-3 top-1/2 -translate-y-1/2 px-1.5 py-0.5 bg-yellow-400 text-slate-900 text-[8px] font-black rounded-lg shadow-lg group-hover:scale-110 transition-transform">
                جديد
              </span>
            )}
          </button>
        ))}
      </nav>

      <div className="p-4 mt-auto">
        <button 
          onClick={onLogout}
          className="flex items-center gap-3 w-full p-3 text-white/70 hover:text-white hover:bg-red-500/20 rounded-xl transition-all font-medium text-sm"
        >
          <LogOut size={18} />
          <span>تسجيل خروج</span>
        </button>
      </div>
    </aside>
    </>
  );
}
