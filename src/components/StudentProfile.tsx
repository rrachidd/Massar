import React, { useState, useEffect } from 'react';
import { 
  User, Mail, Hash, BookOpen, GraduationCap, 
  School, Calendar, Shield, MessageSquare, FileText
} from 'lucide-react';
import { db } from '../lib/firebase';
import { collection, query, where, getDocs } from 'firebase/firestore';

export function StudentProfile({ user, globalSettings }: { user: any, globalSettings: any }) {
  const [stats, setStats] = useState({
    lessons: 0,
    exams: 0,
    messages: 0
  });

  useEffect(() => {
    const fetchStats = async () => {
      if (!user.classId || !user.adminId) return;
      
      try {
        const [lessonsSnap, examsSnap, messagesSnap] = await Promise.all([
          getDocs(query(collection(db, 'lessons'), where('classId', '==', user.classId))),
          getDocs(query(collection(db, 'exams'), where('classId', '==', user.classId))),
          getDocs(query(collection(db, 'messages'), where('receiverId', '==', user.id)))
        ]);

        setStats({
          lessons: lessonsSnap.size,
          exams: examsSnap.size,
          messages: messagesSnap.size
        });
      } catch (error) {
        console.error("Error fetching profile stats:", error);
      }
    };

    fetchStats();
  }, [user.classId, user.adminId, user.id]);

  return (
    <div className="space-y-6 lg:space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500 text-right" dir="rtl">
      {/* Header Profile Card */}
      <div className="bg-white rounded-[32px] lg:rounded-[40px] border border-slate-100 card-shadow overflow-hidden">
        <div className="h-32 lg:h-48 bg-gradient-to-l from-emerald-600 to-teal-500 relative">
          <div className="absolute -bottom-12 lg:-bottom-16 right-8 lg:right-12">
            <div className="w-24 h-24 lg:w-32 lg:h-32 rounded-[24px] lg:rounded-[32px] bg-white p-1 lg:p-2 shadow-xl">
              <div className="w-full h-full rounded-[20px] lg:rounded-[28px] bg-slate-100 flex items-center justify-center text-emerald-600">
                <User size={48} className="lg:hidden" />
                <User size={64} className="hidden lg:block" />
              </div>
            </div>
          </div>
        </div>
        <div className="pt-16 lg:pt-20 pb-8 lg:pb-12 px-8 lg:px-12">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6">
            <div>
              <h1 className="text-2xl lg:text-3xl font-black text-slate-900">{user.name}</h1>
              <p className="text-slate-500 font-medium mt-1">تلميذ(ة) بالمنصة التعليمية</p>
            </div>
            <div className="flex items-center gap-3">
              <div className="px-4 py-2 bg-emerald-50 text-emerald-700 rounded-xl text-xs lg:text-sm font-bold border border-emerald-100">
                الحالة: نشط حالياً
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 lg:gap-8">
        {/* Statistics Column */}
        <div className="space-y-6 lg:space-y-8">
          <h3 className="text-lg font-bold text-slate-800 mr-2">نظرة عامة على النشاط</h3>
          <div className="bg-white p-6 lg:p-8 rounded-[32px] border border-slate-100 card-shadow space-y-6">
            <StatRow 
              icon={<BookOpen size={20} />} 
              label="الدروس المتاحة" 
              value={`${stats.lessons} درس`} 
              color="text-emerald-600" 
              bgColor="bg-emerald-50"
            />
            <StatRow 
              icon={<FileText size={20} />} 
              label="الامتحانات المبرمجة" 
              value={`${stats.exams} امتحان`} 
              color="text-orange-600" 
              bgColor="bg-orange-50"
            />
            <StatRow 
              icon={<MessageSquare size={20} />} 
              label="الرسائل المستلمة" 
              value={`${stats.messages} رسالة`} 
              color="text-indigo-600" 
              bgColor="bg-indigo-50"
            />
          </div>

          <div className="bg-emerald-600 rounded-[32px] p-6 lg:p-8 text-white relative overflow-hidden group">
            <div className="relative z-10">
              <GraduationCap size={40} className="mb-4 opacity-80" />
              <h4 className="text-lg font-bold mb-2">مسار التميز الدراسي</h4>
              <p className="text-emerald-50 text-xs leading-relaxed opacity-90">
                أنت الآن جزء من القسم <span className="font-bold underline">{user.className || 'غير محدد'}</span>. استمر في متابعة دروسك بانتظام لتحقيق أفضل النتائج.
              </p>
            </div>
            <BookOpen className="absolute -left-4 -bottom-4 w-32 h-32 text-white/10 rotate-12 group-hover:rotate-0 transition-transform duration-500" />
          </div>
        </div>

        {/* Details Column */}
        <div className="lg:col-span-2 space-y-6 lg:space-y-8">
          <h3 className="text-lg font-bold text-slate-800 mr-2">المعلومات الشخصية والأكاديمية</h3>
          
          <div className="bg-white rounded-[32px] border border-slate-100 card-shadow overflow-hidden">
            <div className="grid grid-cols-1 sm:grid-cols-2">
              <ProfileDetail 
                icon={<User size={20} />} 
                label="الاسم الكامل" 
                value={user.name} 
              />
              <ProfileDetail 
                icon={<Mail size={20} />} 
                label="البريد الإلكتروني الدراسي" 
                value={user.email} 
              />
              <ProfileDetail 
                icon={<Hash size={20} />} 
                label="رقم مسار" 
                value={user.massarId || '---'} 
              />
              <ProfileDetail 
                icon={<School size={20} />} 
                label="المؤسسة التعليمية" 
                value={globalSettings?.schoolName || '---'} 
              />
              <ProfileDetail 
                icon={<School size={20} />} 
                label="القسم الحالي" 
                value={user.className || 'غير محدد'} 
              />
              <ProfileDetail 
                icon={<Calendar size={20} />} 
                label="تاريخ الانضمام" 
                value={user.createdAt ? new Date(user.createdAt).toLocaleDateString('ar-MA') : '---'} 
              />
              <ProfileDetail 
                icon={<Shield size={20} />} 
                label="نوع الحساب" 
                value="تلميذ" 
              />
            </div>
          </div>

          <div className="p-6 lg:p-8 bg-slate-50 rounded-[32px] border border-dashed border-slate-200">
            <div className="flex items-start gap-4">
              <div className="p-3 bg-amber-50 text-amber-600 rounded-2xl shrink-0">
                <Shield size={24} />
              </div>
              <div>
                <h4 className="text-slate-800 font-bold mb-2">أمن الحساب وكلمات المرور</h4>
                <p className="text-slate-500 text-xs leading-relaxed">
                  تذكر أن كلمة المرور الخاصة بك سرية. لا تقم بمشاركتها مع أي شخص آخر. في حال واجهت مشكلة في الدخول، يرجى التواصل مع إدارة المؤسسة أو أستاذك المباشر.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function StatRow({ icon, label, value, color, bgColor }: any) {
  return (
    <div className="flex items-center justify-between group">
      <div className="flex items-center gap-3">
        <div className={`p-2.5 rounded-xl ${bgColor} ${color} transition-transform group-hover:scale-110`}>
          {icon}
        </div>
        <span className="text-slate-600 text-sm font-medium">{label}</span>
      </div>
      <span className={`font-black text-sm ${color}`}>{value}</span>
    </div>
  );
}

function ProfileDetail({ icon, label, value }: any) {
  return (
    <div className="p-6 lg:p-8 border-b border-l border-slate-50 last:border-b-0 hover:bg-slate-50/50 transition-colors">
      <div className="flex items-center gap-3 text-slate-400 mb-2">
        {icon}
        <span className="text-[10px] lg:text-xs font-bold uppercase tracking-wider">{label}</span>
      </div>
      <p className="text-sm lg:text-base font-bold text-slate-800 truncate">{value}</p>
    </div>
  );
}
