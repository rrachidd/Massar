import React from 'react';
import { 
  LayoutDashboard, BookOpen, FileText, Bell, 
  MessageSquare, Users, BarChart3, Settings, LogOut, User,
  GraduationCap
} from 'lucide-react';
import { User as UserType } from '../types';

interface SidebarProps {
  user: UserType;
  currentPage: string;
  setCurrentPage: (page: any) => void;
  onLogout: () => void;
}

export function Sidebar({ user, currentPage, setCurrentPage, onLogout }: SidebarProps) {
  const isTeacher = user.role === 'teacher';
  const isAdmin = user.role === 'admin';

  const menuItems = isAdmin ? [
    { id: 'dashboard', label: 'الرئيسية', icon: <LayoutDashboard /> },
    { id: 'teachers', label: 'إدارة الأساتذة', icon: <Users /> },
    { id: 'students', label: 'إدارة التلاميذ', icon: <GraduationCap /> },
    { id: 'classes', label: 'إدارة الأقسام', icon: <BookOpen /> },
    { id: 'settings', label: 'الإعدادات', icon: <Settings /> },
  ] : isTeacher ? [
    { id: 'dashboard', label: 'الرئيسية', icon: <LayoutDashboard /> },
    { id: 'lessons', label: 'الدروس', icon: <BookOpen /> },
    { id: 'exams', label: 'الامتحانات', icon: <FileText /> },
    { id: 'news', label: 'المستجدات', icon: <Bell /> },
    { id: 'messages', label: 'الرسائل', icon: <MessageSquare /> },
    { id: 'students', label: 'التلاميذ', icon: <Users /> },
    { id: 'stats', label: 'الإحصائيات', icon: <BarChart3 /> },
    { id: 'settings', label: 'الإعدادات', icon: <Settings /> },
  ] : [
    { id: 'dashboard', label: 'الرئيسية', icon: <LayoutDashboard /> },
    { id: 'lessons', label: 'دروسي', icon: <BookOpen /> },
    { id: 'exams', label: 'الامتحانات', icon: <FileText /> },
    { id: 'news', label: 'المستجدات', icon: <Bell /> },
    { id: 'messages', label: 'الرسائل', icon: <MessageSquare /> },
    { id: 'profile', label: 'ملفي الشخصي', icon: <User /> },
    { id: 'settings', label: 'الإعدادات', icon: <Settings /> },
  ];

  return (
    <aside className={`w-64 flex flex-col fixed inset-y-0 right-0 z-50 transition-all ${isTeacher ? 'sidebar-gradient-teacher' : 'sidebar-gradient-student'}`}>
      <div className="p-6 flex flex-col items-center">
        <div className="w-16 h-16 bg-white/20 rounded-2xl flex items-center justify-center backdrop-blur-sm mb-4">
          <BookOpen className="text-white w-8 h-8" />
        </div>
        <h2 className="text-white font-bold text-lg">{user.name}</h2>
        <p className="text-white/60 text-xs">
          {isAdmin ? 'مدير المؤسسة' : isTeacher ? (user.subject || 'أستاذ') : (user.className || 'تلميذ')}
        </p>
      </div>

      <nav className="flex-1 px-4 py-4 space-y-1">
        {menuItems.map((item) => (
          <button
            key={item.id}
            onClick={() => setCurrentPage(item.id)}
            className={`flex items-center gap-3 w-full p-3 rounded-xl transition-all font-medium text-sm
              ${currentPage === item.id 
                ? 'bg-white/20 text-white shadow-sm' 
                : 'text-white/70 hover:text-white hover:bg-white/10'}
            `}
          >
            <span className={currentPage === item.id ? 'text-white' : 'text-white/60'}>
              {React.cloneElement(item.icon as React.ReactElement, { size: 18 })}
            </span>
            <span>{item.label}</span>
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
  );
}
