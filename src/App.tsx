/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { 
  BookOpen, FileText, Bell, MessageSquare, 
  Search, ChevronLeft, LayoutDashboard, Menu, X,
  Users, BarChart3, Settings, LogOut, User as UserIcon
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Sidebar } from './components/Sidebar';
import { TeacherDashboard } from './components/TeacherDashboard';
import { StudentDashboard } from './components/StudentDashboard';
import { AdminDashboard } from './components/AdminDashboard';
import { LessonManager } from './components/LessonManager';
import { ExamManager } from './components/ExamManager';
import { NewsManager } from './components/NewsManager';
import { MessagesManager } from './components/MessagesManager';
import { TeacherStudentManager } from './components/TeacherStudentManager';
import { SettingsManager } from './components/SettingsManager';
import { AIExamGenerator } from './components/AIExamGenerator';
import { LessonSummaries } from './components/LessonSummaries';
import { AttendanceManager } from './components/AttendanceManager';
import { StudentProfile } from './components/StudentProfile';
import { StudentAttendance } from './components/StudentAttendance';
import { api } from './services/api';
import { User as UserType } from './types';

// Types for navigation
type Page = 
  | 'dashboard' 
  | 'lessons' 
  | 'exams' 
  | 'news' 
  | 'messages' 
  | 'students'
  | 'stats'
  | 'settings'
  | 'ai-studio'
  | 'lesson-summaries'
  | 'teachers'
  | 'students'
  | 'classes'
  | 'profile'
  | 'student-attendance';

export default function App() {
  const [currentUser, setCurrentUser] = useState<UserType | null>(() => {
    const saved = localStorage.getItem('currentUser');
    if (!saved) return null;
    try {
      const user = JSON.parse(saved);
      if (user && typeof user.assignedClasses === 'string') {
        user.assignedClasses = JSON.parse(user.assignedClasses || '[]');
      }
      return user;
    } catch (e) {
      console.error("Error parsing saved user:", e);
      return null;
    }
  });
  const [loading, setLoading] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  
  const [currentPage, setCurrentPage] = useState<Page>('dashboard');
  const [globalSettings, setGlobalSettings] = useState<any>(null);

  // Mark user as active (SQL backend)
  useEffect(() => {
    if (!currentUser) return;
    
    // In SQL mode, we could update lastActive via API
    // api.updateActive(currentUser.id);
  }, [currentUser]);

  const [selectedLoginRole, setSelectedLoginRole] = useState<'teacher' | 'student' | 'admin' | null>(null);
  
  const handleLogin = async (role: 'teacher' | 'student' | 'admin', credentials: { username?: string, email?: string, password?: string }) => {
    setLoading(true);
    try {
      const res = await api.login({ ...credentials, role });
      if (res.success) {
        const user = res.user;
        setCurrentUser(user);
        localStorage.setItem('currentUser', JSON.stringify(user));
        setCurrentPage('dashboard');
        setSelectedLoginRole(null);
      } else {
        throw new Error(res.message || "فشل تسجيل الدخول");
      }
    } catch (e: any) {
      console.error("Login failed:", e);
      alert(e.message || "خطأ في تسجيل الدخول. تأكد من البيانات.");
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    setCurrentUser(null);
    setGlobalSettings(null);
    localStorage.removeItem('currentUser');
    setCurrentPage('dashboard');
  };

  if (!currentUser) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6 bg-[radial-gradient(circle_at_top_left,_var(--tw-gradient-stops))] from-blue-100 via-slate-50 to-white">
        <div className="max-w-md w-full text-center">
          <AnimatePresence mode="wait">
            {!selectedLoginRole ? (
              <motion.div 
                key="role-selection"
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, x: -100 }}
              >
                <div className="inline-flex items-center justify-center w-20 h-20 bg-blue-700 text-white rounded-3xl shadow-2xl mb-8">
                  <BookOpen className="w-10 h-10" />
                </div>
                <h1 className="text-4xl font-bold text-slate-900 mb-4 font-display">منصة تواصل التعليمية</h1>
                <p className="text-slate-500 mb-12">بوابتك الرقمية للتعلم والتميز الأكاديمي</p>
                
                <div className="space-y-4">
                  <LoginBtn role="المدير" desc="إدارة الفريق الأكاديمي والبيانات" icon={<Settings />} onClick={() => setSelectedLoginRole('admin')} />
                  <LoginBtn role="الأستاذ" desc="إدارة الدروس، الامتحانات، والتواصل" icon={<UserIcon />} onClick={() => setSelectedLoginRole('teacher')} />
                  <LoginBtn role="التلميذ" desc="الوصول للمستجدات، الدروس والامتحانات" icon={<BookOpen />} onClick={() => setSelectedLoginRole('student')} />
                </div>
              </motion.div>
            ) : (
              <motion.div 
                key="login-form"
                initial={{ opacity: 0, x: 100 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, scale: 0.9 }}
                className="bg-white p-10 rounded-[40px] card-shadow border border-slate-100 text-right"
              >
                <button 
                  onClick={() => setSelectedLoginRole(null)}
                  className="mb-8 text-slate-400 hover:text-blue-600 flex items-center gap-2 text-sm font-bold"
                >
                  <ChevronLeft className="rotate-180" size={18} /> العودة للرئيسية
                </button>
                
                <h2 className="text-2xl font-black text-slate-900 mb-2">تسجيل دخول {selectedLoginRole === 'admin' ? 'المدير' : selectedLoginRole === 'teacher' ? 'الأستاذ' : 'التلميذ'}</h2>
                <p className="text-sm text-slate-400 mb-8 font-medium">
                  {selectedLoginRole === 'admin' 
                    ? "يرجى إدخال البريد الإلكتروني وكلمة المرور للمدير"
                    : selectedLoginRole === 'teacher'
                    ? "يرجى إدخال اسم المستخدم وكلمة المرور المسلمة لك" 
                    : "يرجى إدخال البيانات المعتمدة للوصول لفضاء عملك"}
                </p>
                
                <form className="space-y-6" onSubmit={(e) => {
                  e.preventDefault();
                  const f = new FormData(e.currentTarget);
                  handleLogin(selectedLoginRole, {
                    email: f.get('email') as string,
                    username: f.get('username') as string,
                    password: f.get('password') as string
                  });
                }}>
                  {selectedLoginRole === 'student' ? (
                    <div className="space-y-2">
                      <label className="text-xs font-bold text-slate-500 mr-2">رقم مسار (اسم المستخدم)</label>
                      <input required name="username" placeholder="R1234567..." className="w-full px-5 py-4 rounded-2xl bg-slate-50 border-none outline-none focus:ring-2 focus:ring-blue-600 font-medium" />
                    </div>
                  ) : selectedLoginRole === 'admin' ? (
                    <div className="space-y-2">
                      <label className="text-xs font-bold text-slate-500 mr-2">البريد الإلكتروني</label>
                      <input required type="email" name="email" placeholder="admin@school.com" className="w-full px-5 py-4 rounded-2xl bg-slate-50 border-none outline-none focus:ring-2 focus:ring-blue-600 font-medium text-right" dir="ltr" />
                    </div>
                  ) : (
                    <div className="space-y-2">
                       <label className="text-xs font-bold text-slate-500 mr-2">اسم المستخدم</label>
                       <input required name="username" placeholder="اسم المستخدم" className="w-full px-5 py-4 rounded-2xl bg-slate-50 border-none outline-none focus:ring-2 focus:ring-blue-600 font-medium" />
                    </div>
                  )}
                  
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-500 mr-2">كلمة المرور</label>
                    <input required type="password" name="password" placeholder="••••••••" className="w-full px-5 py-4 rounded-2xl bg-slate-50 border-none outline-none focus:ring-2 focus:ring-blue-600 font-medium" />
                  </div>

                  <button 
                    disabled={loading}
                    type="submit" 
                    className="w-full py-5 bg-blue-700 text-white rounded-2xl font-bold font-display shadow-2xl shadow-blue-700/20 hover:scale-[1.02] active:scale-[0.98] transition-all disabled:opacity-50"
                  >
                    {loading ? 'جاري التحقق...' : 'دخول للمنصة'}
                  </button>
                </form>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-slate-50">
      <Sidebar 
        user={currentUser} 
        currentPage={currentPage} 
        setCurrentPage={(page) => {
          setCurrentPage(page);
          setIsSidebarOpen(false);
        }} 
        onLogout={handleLogout}
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
      />

      {/* Mobile Overlay */}
      <AnimatePresence>
        {isSidebarOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setIsSidebarOpen(false)}
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-40 lg:hidden"
          />
        )}
      </AnimatePresence>

      <main className="flex-1 w-full lg:mr-64 transition-all duration-300">
        {/* Top Header */}
        <header className="h-20 lg:h-24 bg-white/80 backdrop-blur-md border-b border-slate-100 sticky top-0 z-30 px-4 lg:px-10 flex items-center justify-between">
           <div className="flex items-center gap-3 lg:gap-6">
              <button 
                onClick={() => setIsSidebarOpen(true)}
                className="lg:hidden p-2 text-slate-600 hover:bg-slate-100 rounded-xl"
              >
                <Menu size={24} />
              </button>
              <div className="w-10 h-10 lg:w-12 lg:h-12 bg-blue-700 text-white rounded-xl shadow-lg flex items-center justify-center shrink-0">
                 <BookOpen size={20} className="lg:hidden" />
                 <BookOpen size={24} className="hidden lg:block" />
              </div>
              <div className="text-right overflow-hidden">
                 <h2 className="text-base lg:text-xl font-extrabold text-blue-900 font-display truncate">
                    {globalSettings?.schoolName || 'تطبيق تواصل الأستاذ والتلاميذ'}
                 </h2>
                 <div className="flex items-center gap-2 lg:gap-3 mt-0.5">
                    <p className="text-[8px] lg:text-[10px] text-slate-400 font-bold uppercase tracking-widest truncate">{globalSettings?.academyRegion || 'منصة تعليمية متكاملة'}</p>
                    {globalSettings?.schoolYear && <p className="text-[8px] lg:text-[10px] bg-blue-50 text-blue-600 px-1.5 lg:px-2 py-0.5 rounded-full font-bold">{globalSettings.schoolYear}</p>}
                 </div>
              </div>
           </div>
           
           <div className="hidden sm:flex items-center gap-4 lg:gap-8">
              <div className="flex items-center gap-4 lg:gap-6 text-slate-400">
                 <HeaderStat icon={<MessageSquare size={18} className="lg:hidden" />} desktopIcon={<MessageSquare size={20} />} label="رسائل" onClick={() => setCurrentPage('messages')} />
                 <HeaderStat icon={<Bell size={18} className="lg:hidden" />} desktopIcon={<Bell size={20} />} label="مستجدات" onClick={() => setCurrentPage('news')} />
                 <HeaderStat icon={<FileText size={18} className="lg:hidden" />} desktopIcon={<FileText size={20} />} label="امتحانات" onClick={() => setCurrentPage('exams')} />
                 <HeaderStat icon={<BookOpen size={18} className="lg:hidden" />} desktopIcon={<BookOpen size={20} />} label="دروس" onClick={() => setCurrentPage('lessons')} />
              </div>
           </div>
        </header>

        <div className="p-4 lg:p-10 max-w-7xl mx-auto min-h-[calc(100vh-5rem)] lg:min-h-[calc(100vh-6rem)]">
          <AnimatePresence mode="wait">
            <motion.div
              key={currentPage}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
            >
              {currentUser.role?.toLowerCase() === 'admin' && ['dashboard', 'teachers', 'students', 'classes', 'admin-attendance', 'admin-stats', 'residency'].includes(currentPage) && (
                <AdminDashboard initialTab={
                  currentPage === 'admin-attendance' ? 'attendance' : 
                  currentPage === 'admin-stats' ? 'admin-stats' : 
                  currentPage as any
                } />
              )}
              {currentPage === 'dashboard' && currentUser.role?.toLowerCase() === 'teacher' && (
                <TeacherDashboard user={currentUser} setCurrentPage={setCurrentPage} />
              )}
              {currentPage === 'dashboard' && currentUser.role?.toLowerCase() === 'student' && (
                <StudentDashboard user={currentUser} setCurrentPage={setCurrentPage} globalSettings={globalSettings} />
              )}
              {currentPage === 'students' && currentUser.role?.toLowerCase() === 'teacher' && (
                <TeacherStudentManager user={currentUser} />
              )}
              {currentPage === 'lessons' && (
                <LessonManager user={currentUser} />
              )}
              {currentPage === 'exams' && (
                <ExamManager user={currentUser} />
              )}
              {currentPage === 'news' && (
                <NewsManager user={currentUser} />
              )}
              {currentPage === 'messages' && (
                <MessagesManager user={currentUser} />
              )}
              {currentPage === 'settings' && (
                <SettingsManager user={currentUser} globalSettings={globalSettings} />
              )}
              {currentPage === 'ai-studio' && (
                <AIExamGenerator user={currentUser} embedded={true} />
              )}
              {currentPage === 'lesson-summaries' && (
                <LessonSummaries />
              )}
              {currentPage === 'attendance' && currentUser.role?.toLowerCase() === 'teacher' && (
                <AttendanceManager user={currentUser} />
              )}
              {currentPage === 'profile' && (
                <StudentProfile user={currentUser} globalSettings={globalSettings} />
              )}
              {currentPage === 'student-attendance' && currentUser.role?.toLowerCase() === 'student' && (
                <StudentAttendance user={currentUser} />
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </main>
    </div>
  );
}

function LoginBtn({ role, desc, icon, onClick }: any) {
  return (
    <button onClick={onClick} className="w-full p-6 bg-white border border-slate-200 rounded-3xl flex items-center gap-6 hover:border-blue-600 transition-all text-right group card-shadow">
       <div className="w-14 h-14 rounded-2xl bg-slate-50 text-slate-400 flex items-center justify-center group-hover:bg-blue-600 group-hover:text-white transition-all shadow-inner">
          {React.cloneElement(icon, { size: 28 })}
       </div>
       <div className="flex-1">
          <h3 className="text-lg font-bold text-slate-900 leading-none mb-2">فضاء {role}</h3>
          <p className="text-xs text-slate-400 font-medium">{desc}</p>
       </div>
       <ChevronLeft className="text-slate-200 group-hover:text-blue-600 transition-all group-hover:-translate-x-2" />
    </button>
  );
}

function HeaderStat({ icon, desktopIcon, label, onClick }: any) {
  return (
    <div 
      onClick={onClick}
      className="flex flex-col items-center gap-1 cursor-pointer hover:text-blue-600 transition-colors"
    >
       <div className="hidden lg:block">{desktopIcon}</div>
       <div className="lg:hidden">{icon}</div>
       <span className="text-[9px] lg:text-[10px] font-bold">{label}</span>
    </div>
  );
}
