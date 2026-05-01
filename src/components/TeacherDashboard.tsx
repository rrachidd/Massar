import React, { useState, useEffect } from 'react';
import { 
  BookOpen, FileText, Users, Mail, Bell, MessageSquare, 
  PlusCircle, LayoutDashboard, ChevronLeft, MoreHorizontal, Send,
  Settings, User, School
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { db } from '../lib/firebase';
import { collection, query, where, getDocs, orderBy } from 'firebase/firestore';

export function TeacherDashboard({ setCurrentPage, user }: { setCurrentPage: (page: string) => void, user: any }) {
  const [studentCount, setStudentCount] = useState(0);
  const [profile, setProfile] = useState<any>(null);
  const [myClassList, setMyClassList] = useState<any[]>([]);
  const [recentActivity, setRecentActivity] = useState<any[]>([]);
  const [stats, setStats] = useState<any[]>([]);
  const [myMessages, setMyMessages] = useState<any[]>([]);

  useEffect(() => {
    const fetchData = async () => {
      if (!user?.email || !user?.id) return;
      try {
        // Profile and Classes
        const userSnap = await getDocs(query(collection(db, 'users'), where('email', '==', user.email)));
        let currentAssignedClasses: string[] = [];
        if (!userSnap.empty) {
          const userData = userSnap.docs[0].data();
          setProfile(userData);
          currentAssignedClasses = userData.assignedClasses || [];
        }

        let fetchedClasses: any[] = [];
        if (currentAssignedClasses.length > 0) {
          // Use multiple queries or chunks if > 10, but usually teachers have < 10 classes
          const qClasses = query(collection(db, 'classes'));
          const snapClasses = await getDocs(qClasses);
          fetchedClasses = snapClasses.docs
            .map(d => ({ id: d.id, ...d.data() }))
            .filter(c => currentAssignedClasses.includes(c.id));
        }
        
        setMyClassList(fetchedClasses);
        const myClassIds = fetchedClasses.map(c => c.id);

        let sCount = 0;
        if (myClassIds.length > 0) {
          // If more than 30 classes, we might need to chunk this
          const qStudents = query(collection(db, 'users'), where('role', '==', 'student'), where('classId', 'in', myClassIds.slice(0, 30)));
          const snapStudents = await getDocs(qStudents);
          sCount = snapStudents.size;
          setStudentCount(sCount);
        }

        // Stats and Recent Activity
        const qLessons = query(collection(db, 'lessons'), where('teacherId', '==', user.id), orderBy('createdAt', 'desc'));
        const qExams = query(collection(db, 'exams'), where('teacherId', '==', user.id), orderBy('createdAt', 'desc'));
        const qMessages = query(collection(db, 'messages'), where('receiverId', '==', user.id), orderBy('createdAt', 'desc'));
        
        const [snapLessons, snapExams, snapMessages] = await Promise.all([
          getDocs(qLessons), 
          getDocs(qExams),
          getDocs(qMessages)
        ]);
        
        const lessons = snapLessons.docs.map(d => ({ id: d.id, type: 'lesson', ...d.data() }));
        const exams = snapExams.docs.map(d => ({ id: d.id, type: 'exam', ...d.data() }));
        const messages = snapMessages.docs.map(d => ({ id: d.id, ...d.data() }));
        
        setMyMessages(messages);

        const activity = [...lessons, ...exams]
          .sort((a: any, b: any) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
          .slice(0, 3);
          
        setRecentActivity(activity);

        setStats([
          { label: 'عدد الدروس', value: lessons.length, icon: <BookOpen />, color: 'text-blue-500' },
          { label: 'عدد الامتحانات', value: exams.length, icon: <FileText />, color: 'text-indigo-500' },
          { label: 'عدد التلاميذ', value: sCount, icon: <Users />, color: 'text-blue-600' },
          { label: 'الرسائل', value: messages.length, icon: <Mail />, color: 'text-orange-500' },
        ]);

      } catch (e) {
        console.error(e);
      }
    };
    fetchData();
  }, [user.id, user.email]);


  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500 text-right" dir="rtl">
      {/* Search Header */}
      <div className="bg-white p-8 rounded-[40px] border border-slate-100 card-shadow flex items-center justify-between">
        <div className="flex items-center gap-6">
           <div className="w-16 h-16 bg-blue-600 text-white rounded-3xl flex items-center justify-center shadow-lg">
              <User size={32} />
           </div>
           <div>
              <h1 className="text-2xl font-black text-slate-900">أهلاً بك، {profile?.name || user.name}</h1>
              <div className="flex items-center gap-4 mt-1">
                 <span className="text-xs font-bold text-blue-600 bg-blue-50 px-3 py-1 rounded-lg flex items-center gap-2">
                    <BookOpen size={14} /> مادة {profile?.subject || 'غير محددة'}
                 </span>
                 <span className="text-xs font-bold text-slate-400 flex items-center gap-2">
                    <School size={14} /> {profile?.schoolName || 'المؤسسة التعليمية'}
                 </span>
                 {profile?.schoolYear && (
                   <span className="text-[10px] font-bold text-slate-300">
                     الموسم: {profile.schoolYear}
                   </span>
                 )}
              </div>
           </div>
        </div>
        <button onClick={() => setCurrentPage('settings')} className="p-3 bg-slate-50 text-slate-400 rounded-2xl hover:bg-white hover:text-blue-600 hover:shadow-md transition-all">
           <Settings size={24} />
        </button>
      </div>

      {/* Classes Header */}
      <div className="bg-white p-6 rounded-[32px] border border-slate-100 card-shadow">
        <div className="flex items-center gap-4 mb-4">
          <div className="p-3 bg-blue-50 text-blue-600 rounded-2xl">
            <School size={24} />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-800">الأقسام التي أشرف عليها</h2>
            <p className="text-xs text-slate-400">لديك {myClassList.length} أقسام مفعلة حالياً</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-3">
          {myClassList.map(c => (
            <div key={c.id} className="px-6 py-3 bg-slate-50 border border-slate-100 rounded-2xl flex items-center gap-3 group hover:border-blue-200 transition-all">
              <div className="w-8 h-8 rounded-full bg-white flex items-center justify-center text-xs font-black text-blue-600 shadow-sm border border-slate-100 group-hover:scale-110 transition-transform">
                {c.name.charAt(0)}
              </div>
              <span className="font-bold text-slate-700">{c.name}</span>
            </div>
          ))}
          {myClassList.length === 0 && (
            <div className="w-full py-6 text-center text-slate-400 italic text-sm border-2 border-dashed border-slate-100 rounded-3xl">
              لم يتم تعيين أي أقسام لك بعد من طرف الإدارة
            </div>
          )}
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        {stats.map((stat, i) => (
          <div key={i} className="bg-white p-6 rounded-2xl card-shadow flex items-center justify-between border border-slate-100">
            <div>
              <p className="text-slate-500 text-sm font-medium mb-1">{stat.label}</p>
              <h3 className="text-3xl font-bold text-slate-900">{stat.value}</h3>
            </div>
            <div className={`p-4 rounded-2xl bg-slate-50 ${stat.color}`}>
              {React.cloneElement(stat.icon as React.ReactElement, { size: 28 })}
            </div>
          </div>
        ))}
      </div>

      {/* Updates and Messages */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Last Activity */}
        <div className="bg-white p-6 rounded-2xl card-shadow border border-slate-100">
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-lg font-bold text-slate-800">آخر نشاطاتك</h3>
            <button onClick={() => setCurrentPage('lessons')} className="text-blue-600 text-sm font-bold">إدارة الدروس</button>
          </div>
          <div className="space-y-6">
            {recentActivity.map((item) => (
              <div key={item.id} className="flex gap-4 items-start">
                <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${item.type === 'lesson' ? 'bg-blue-50 text-blue-600' : 'bg-emerald-50 text-emerald-600'}`}>
                  {item.type === 'lesson' ? <BookOpen size={20} /> : <FileText size={20} />}
                </div>
                <div>
                  <div className="flex items-center justify-between w-full gap-4">
                    <h4 className="font-bold text-slate-900 text-sm">{item.title}</h4>
                    <span className="text-xs text-slate-400 shrink-0">{new Date(item.createdAt).toLocaleDateString('ar-MA')}</span>
                  </div>
                  <p className="text-xs text-slate-500 mt-1 line-clamp-1">{item.type === 'lesson' ? item.description : `امتحان ${item.subject}`}</p>
                </div>
              </div>
            ))}
            {recentActivity.length === 0 && (
              <div className="text-center py-10 text-slate-400 italic text-sm">
                لا توجد نشاطات جارية حالياً
              </div>
            )}
          </div>
        </div>

        {/* New Messages */}
        <div className="bg-white p-6 rounded-2xl card-shadow border border-slate-100">
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-lg font-bold text-slate-800">الرسائل الأخيرة</h3>
            <button onClick={() => setCurrentPage('messages')} className="text-blue-600 text-sm font-bold">فتح البريد</button>
          </div>
          <div className="space-y-6">
            {myMessages.slice(0, 3).map((msg: any) => (
              <div key={msg.id} className="flex items-center gap-4">
                <div className="w-10 h-10 rounded-full bg-slate-100 flex items-center justify-center font-bold text-slate-400 text-xs shrink-0">
                  {msg.senderName.charAt(0)}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between">
                    <h4 className="font-bold text-slate-900 text-sm truncate">{msg.senderName}</h4>
                    <span className="text-[10px] text-slate-400 shrink-0">{new Date(msg.createdAt).toLocaleDateString('ar-MA')}</span>
                  </div>
                  <p className="text-xs text-slate-500 truncate mt-1">{msg.content}</p>
                </div>
                {msg.senderId !== user.id && !msg.read && <div className="w-2 h-2 rounded-full bg-blue-500"></div>}
              </div>
            ))}
            {myMessages.length === 0 && (
              <div className="text-center py-10 text-slate-400 italic text-sm">
                لا توجد رسائل حالياً
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Management Quick Actions */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        <ActionButton onClick={() => setCurrentPage('lessons')} icon={<BookOpen />} label="إدارة الدروس" desc="إضافة، تعديل، حذف الدروس" color="bg-indigo-600" />
        <ActionButton onClick={() => setCurrentPage('exams')} icon={<FileText />} label="إدارة الامتحانات" desc="إضافة امتحان واستقبال الإجابات" color="bg-emerald-600" />
        <ActionButton onClick={() => setCurrentPage('news')} icon={<Bell />} label="المستجدات" desc="نشر الإعلانات لجميع التلاميذ" color="bg-orange-500" />
        <ActionButton onClick={() => setCurrentPage('messages')} icon={<MessageSquare />} label="الرسائل" desc="إرسال رسائل للتلاميذ" color="bg-blue-600" />
        <ActionButton onClick={() => setCurrentPage('students')} icon={<Users />} label="التلاميذ" desc="عرض قائمة التلاميذ" color="bg-teal-600" />
      </div>
    </div>
  );
}

function ActionButton({ icon, label, desc, color, onClick }: any) {
  return (
    <button onClick={onClick} className="bg-white p-6 rounded-2xl card-shadow border border-slate-100 flex flex-col items-center text-center group hover:scale-105 transition-all">
      <div className={`p-4 rounded-xl text-white mb-4 ${color} transition-transform group-hover:rotate-12`}>
        {React.cloneElement(icon as React.ReactElement, { size: 24 })}
      </div>
      <h4 className="font-bold text-slate-900 text-sm mb-1">{label}</h4>
      <p className="text-[10px] text-slate-400 leading-tight mb-4">{desc}</p>
      <div className={`px-4 py-1.5 rounded-lg text-white text-[10px] font-bold ${color}`}>
        {label.includes('إدارة') ? label : `فتح ${label}`}
      </div>
    </button>
  );
}
