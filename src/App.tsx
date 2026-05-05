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

import { 
  signInWithPopup, 
  GoogleAuthProvider,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  onAuthStateChanged
} from 'firebase/auth';
import { auth, db, handleFirestoreError, OperationType } from './lib/firebase';
import firebaseConfig from '../firebase-applet-config.json';
import { doc, getDoc, setDoc, updateDoc, collection, query, where, getDocs, onSnapshot } from 'firebase/firestore';

export default function App() {
  const [currentUser, setCurrentUser] = useState<UserType | null>(() => {
    const saved = localStorage.getItem('currentUser');
    return saved ? JSON.parse(saved) : null;
  });
  const [loading, setLoading] = useState(true);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  
  const [currentPage, setCurrentPage] = useState<Page>('dashboard');
  const [globalSettings, setGlobalSettings] = useState<any>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      console.log("Auth state changed:", user ? `UID: ${user.uid}` : "Logged out");
      if (user) {
        try {
          // 1. First, always try searching by authUid field (most reliable for linked users)
          const q = query(collection(db, 'users'), where('authUid', '==', user.uid));
          const snap = await getDocs(q);
          
          let data: any = null;
          if (!snap.empty) {
            data = snap.docs[0].data();
            data.id = snap.docs[0].id;
          } else {
            // 2. Fallback to direct ID check (primary for admins or first-time setups)
            try {
              const userDoc = await getDoc(doc(db, 'users', user.uid));
              if (userDoc.exists()) {
                data = userDoc.data();
                data.id = userDoc.id;
              }
            } catch (e) {
              console.log("Direct UID fetch skipped (likely permissions or not an admin ID)");
            }
          }

          if (data) {
            const updatedUser = { ...data, id: data.id || user.uid } as UserType;
            setCurrentUser(updatedUser);
            localStorage.setItem('currentUser', JSON.stringify(updatedUser));

            // Mirror role to lookup document for security rules
            // This ensures isRole() works in firestore.rules
            const mirrorData: any = {
              isProfileLookup: true,
              linkedId: updatedUser.id,
              lastUpdate: new Date().toISOString()
            };
            if (updatedUser.role) mirrorData.role = updatedUser.role;

            setDoc(doc(db, 'users', user.uid), mirrorData, { merge: true }).catch(() => {});
          } else {
            // Check if this is a pseudo-user (emails like student-xxx or teacher-xxx)
            const isPseudo = user.email?.endsWith('@pseudo.com');
            
            if (isPseudo) {
              console.log("Pseudo-user detected, waiting for manual linking in handleLogin...");
              // We don't auto-register pseudo-users as admin
            } else {
              console.log("No user document found for UID, automatically registering as admin...");
              const newUser = {
                name: user.displayName || 'مدير جديد',
                email: user.email || '',
                role: 'admin',
                adminId: user.uid,
                createdAt: new Date().toISOString(),
                avatar: user.photoURL || ''
              };
              await setDoc(doc(db, 'users', user.uid), newUser);
              const currentUserObj = { id: user.uid, ...newUser } as UserType;
              setCurrentUser(currentUserObj);
              localStorage.setItem('currentUser', JSON.stringify(currentUserObj));
            }
          }
        } catch (e) {
          console.error("Session restoration failed:", e);
        }
      } else {
        // Logged out in Firebase
        setCurrentUser(null);
        setGlobalSettings(null);
        localStorage.removeItem('currentUser');
      }
      setLoading(false);
    });

    const settingsId = currentUser?.adminId || currentUser?.id;
    let unsubSettings = () => {};
    if (settingsId) {
      unsubSettings = onSnapshot(doc(db, 'settings', settingsId), (snap) => {
        if (snap.exists()) setGlobalSettings(snap.data());
      });
    }

    return () => {
      unsubscribe();
      unsubSettings();
    };
  }, [currentUser?.id, currentUser?.adminId]);

  // Heartbeat to mark user as active
  useEffect(() => {
    if (!currentUser || !auth.currentUser) return;
    
    const updateActive = () => {
      const uid = auth.currentUser?.uid;
      if (uid) {
        // Try updating the mirror/auth document first as it's the most reliable for security rules
        setDoc(doc(db, 'users', uid), { 
          lastActive: new Date().toISOString(),
          lastRole: currentUser.role
        }, { merge: true })
          .catch(e => console.log("Presence update mirror failed (ignore if expected):", e));
        
        // Also try updating the profile document if it's different and we are linked
        if (currentUser.id && currentUser.id !== uid) {
          updateDoc(doc(db, 'users', currentUser.id), { 
            lastActive: new Date().toISOString() 
          }).catch(() => {}); // This might fail if rules aren't synced yet, ignore
        }
      }
    };
    
    updateActive();
    const interval = setInterval(updateActive, 120000); // Every 2 minutes
    return () => clearInterval(interval);
  }, [currentUser]);

  const [selectedLoginRole, setSelectedLoginRole] = useState<'teacher' | 'student' | 'admin' | null>(null);
  
  const handleLogin = async (role: 'teacher' | 'student' | 'admin', credentials: { username?: string, email?: string, password?: string }) => {
    setLoading(true);
    try {
      let userFound: UserType | null = null;
      
      if (role === 'admin') {
        const provider = new GoogleAuthProvider();
        const result = await signInWithPopup(auth, provider);
        const fbUser = result.user;
        
        const email = fbUser.email;
        if (!email) throw new Error("لم يتم العثور على بريد إلكتروني في حساب Google");
        
        // Search for user in Firestore by email
        const usersRef = collection(db, 'users');
        const q = query(usersRef, where('email', '==', email));
        const snap = await getDocs(q);
        
        if (snap.empty) {
           const newUser = {
             name: fbUser.displayName || 'مدير جديد',
             email: fbUser.email,
             role: 'admin',
             adminId: fbUser.uid,
             createdAt: new Date().toISOString(),
             avatar: fbUser.photoURL || ''
           };
           await setDoc(doc(db, 'users', fbUser.uid), newUser);
           userFound = { id: fbUser.uid, ...newUser } as UserType;
        } else {
           const userData = snap.docs[0].data();
           // Allow system admin even if role in DB is different (to prevent lockout)
           const isSystemEmail = fbUser.email && ['rrachidv4@gmail.com', 'moulayidrisselazhar@gmail.com'].includes(fbUser.email);
           if (userData.role !== 'admin' && !isSystemEmail) {
             await auth.signOut();
             throw new Error("عذراً، هذا الحساب ليس له صلاحيات مدير.");
           }
           userFound = { id: fbUser.uid, ...userData, role: isSystemEmail ? 'admin' : userData.role } as UserType;
        }
      } else {
        const usersRef = collection(db, 'users');
        let email = '';
        let password = '';
        let tempUserFound: any = null;

        if (role === 'teacher') {
          const loginId = credentials.username?.trim().toLowerCase() || '';
          const providedPassword = credentials.password?.trim() || '';
          
          // Try fetching by username or email
          let q = query(usersRef, where('username', '==', loginId), where('role', '==', 'teacher'));
          let snap = await getDocs(q);
          
          if (snap.empty) {
            q = query(usersRef, where('email', '==', loginId), where('role', '==', 'teacher'));
            snap = await getDocs(q);
          }

          if (snap.empty) {
            throw new Error("اسم المستخدم أو البريد الإلكتروني غير موجود");
          }

          tempUserFound = { id: snap.docs[0].id, ...snap.docs[0].data() };
          const correctPassword = tempUserFound.initialPassword || tempUserFound.username;
          
          if (providedPassword !== correctPassword) {
            throw new Error("كلمة المرور غير صحيحة");
          }

          email = `teacher-${tempUserFound.id.toLowerCase()}@pseudo.com`;
        } else {
          const massarId = (credentials.username?.trim() || '').toUpperCase();
          const providedPassword = credentials.password?.trim() || '';
          
          let q = query(usersRef, where('massarId', '==', massarId), where('role', '==', 'student'));
          let snap = await getDocs(q);
          
          if (snap.empty) {
            // Also try lowercase just in case
            q = query(usersRef, where('massarId', '==', massarId.toLowerCase()), where('role', '==', 'student'));
            snap = await getDocs(q);
          }

          if (snap.empty) {
            throw new Error("رقم مسار غير موجود");
          }

          tempUserFound = { id: snap.docs[0].id, ...snap.docs[0].data() };
          const correctPassword = tempUserFound.tempPassword;

          if (providedPassword !== correctPassword) {
            throw new Error("كلمة المرور غير صحيحة");
          }

          email = `student-${tempUserFound.id.toLowerCase()}@pseudo.com`;
        }

        // Now authenticate with Firebase Auth using a STABLE internal password
        const INTERNAL_STABLE_PWD = "permanent-auth-password-123";
        let fbUser;
        try {
          const res = await signInWithEmailAndPassword(auth, email, INTERNAL_STABLE_PWD);
          fbUser = res.user;
        } catch (signInErr: any) {
          if (signInErr.code === 'auth/user-not-found' || signInErr.code === 'auth/invalid-credential' || signInErr.code === 'auth/invalid-email') {
            try {
              const res = await createUserWithEmailAndPassword(auth, email, INTERNAL_STABLE_PWD);
              fbUser = res.user;
            } catch (createErr: any) {
              const consoleUrl = `https://console.firebase.google.com/project/${firebaseConfig.projectId}/authentication/providers`;
              if (createErr.code === 'auth/email-already-in-use') {
                 const res = await signInWithEmailAndPassword(auth, email, INTERNAL_STABLE_PWD);
                 fbUser = res.user;
              } else if (createErr.code === 'auth/operation-not-allowed' || createErr.code === 'auth/admin-restricted-operation') {
                throw new Error(`خطأ: خدمة تسجيل الدخول غير مفعلة.\n1. افتح الرابط: ${consoleUrl}\n2. قم بتفعيل "Email/Password" و "Anonymous" في قائمة Sign-in method.`);
              } else {
                throw createErr;
              }
            }
          } else {
             throw signInErr;
          }
        }

          if (fbUser) {
            try {
              // 1. Update the original profile user document with the authUid to link them
              await updateDoc(doc(db, 'users', tempUserFound.id), {
                authUid: fbUser.uid,
                linkedAt: new Date().toISOString()
              });

              // 2. Create/Update the mirror document (Auth UID -> Profile ID) 
              // for immediate security rules authorization
              await setDoc(doc(db, 'users', fbUser.uid), {
                role: tempUserFound.role,
                linkedId: tempUserFound.id,
                isProfileLookup: true,
                lastUpdate: new Date().toISOString()
              }, { merge: true });

            } catch (e) {
              handleFirestoreError(e, OperationType.WRITE, `users/${tempUserFound.id}`);
              throw e;
            }
            userFound = { ...tempUserFound, authUid: fbUser.uid };
          }
      }

      if (userFound) {
        setCurrentUser(userFound);
        localStorage.setItem('currentUser', JSON.stringify(userFound));
        setCurrentPage('dashboard');
        setSelectedLoginRole(null);
      }
    } catch (e: any) {
      console.error("Login failed:", e);
      alert(e.message || "خطأ في تسجيل الدخول. تأكد من البيانات وإعدادات النظام.");
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    try {
      await auth.signOut();
      setCurrentUser(null);
      setGlobalSettings(null);
      localStorage.removeItem('currentUser');
      setCurrentPage('dashboard');
    } catch (e) {
      console.error("Logout failed:", e);
    }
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
                    ? "يرجى الدخول باستخدام حساب Google المعتمد للمدير"
                    : selectedLoginRole === 'teacher'
                    ? "يرجى إدخال اسم المستخدم وكلمة المرور المسلمة لك" 
                    : "يرجى إدخال البيانات المعتمدة للوصول لفضاء عملك"}
                </p>
                
                {selectedLoginRole === 'admin' ? (
                  <button 
                    disabled={loading}
                    onClick={() => handleLogin('admin', {})}
                    className="w-full py-5 bg-white border-2 border-slate-100 rounded-2xl flex items-center justify-center gap-4 hover:bg-slate-50 transition-all font-bold text-slate-700 shadow-sm"
                  >
                    {loading ? (
                       <div className="w-6 h-6 border-2 border-blue-600/30 border-t-blue-600 rounded-full animate-spin" />
                    ) : (
                      <>
                        <svg className="w-6 h-6" viewBox="0 0 48 48">
                          <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                          <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                          <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24s.92 7.54 2.56 10.78l7.97-6.19z" />
                          <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
                        </svg>
                        الدخول عبر Google
                      </>
                    )}
                  </button>
                ) : (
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
                )}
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
              {currentPage === 'dashboard' && (
                currentUser.role === 'admin' 
                  ? <AdminDashboard initialTab="dashboard" /> 
                  : currentUser.role === 'teacher'
                    ? <TeacherDashboard user={currentUser} setCurrentPage={setCurrentPage} /> 
                    : <StudentDashboard user={currentUser} setCurrentPage={setCurrentPage} globalSettings={globalSettings} />
              )}
              {(currentPage === 'teachers' || currentPage === 'classes' || (currentPage === 'students' && currentUser.role === 'admin')) && (
                <AdminDashboard initialTab={currentPage === 'teachers' ? 'teachers' : currentPage === 'students' ? 'students' : 'classes'} />
              )}
              {currentPage === 'students' && currentUser.role === 'teacher' && (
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
              {currentPage === 'attendance' && (
                <AttendanceManager user={currentUser} />
              )}
              {currentPage === 'admin-attendance' && (
                <AdminDashboard initialTab="attendance" />
              )}
              {currentPage === 'profile' && (
                <StudentProfile user={currentUser} globalSettings={globalSettings} />
              )}
              {currentPage === 'student-attendance' && currentUser.role === 'student' && (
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
