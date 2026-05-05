import React, { useState, useEffect } from 'react';
import { Search, Filter, GraduationCap, MessageSquare, Printer } from 'lucide-react';
import { db } from '../lib/firebase';
import { collection, query, where, getDocs, doc, getDoc } from 'firebase/firestore';
import { printStudentList } from '../lib/printUtils';

export function TeacherStudentManager({ user }: { user: any }) {
  const [students, setStudents] = useState<any[]>([]);
  const [classes, setClasses] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [classFilter, setClassFilter] = useState('all');

  useEffect(() => {
    fetchMyStudents();
  }, [user.id]);

  const fetchMyStudents = async () => {
    setLoading(true);
    try {
      // 1. Re-fetch teacher to get updated assignedClasses using stable doc ID
      const userDoc = await getDoc(doc(db, 'users', user.id));
      let currentAssignedClasses: string[] = [];
      if (userDoc.exists()) {
        const userData = userDoc.data();
        currentAssignedClasses = userData.assignedClasses || [];
      }

      // 2. Fetch classes details
      let myClasses: any[] = [];
      const adminId = user.adminId;
      if (currentAssignedClasses.length > 0 && adminId) {
        const snapClasses = await getDocs(query(collection(db, 'classes'), where('adminId', '==', adminId)));
        myClasses = snapClasses.docs
          .map(d => ({ id: d.id, ...d.data() }))
          .filter(c => currentAssignedClasses.includes(c.id));
        setClasses(myClasses);
      }

      if (myClasses.length > 0) {
        // 3. Fetch students belonging to these classes
        const classIds = myClasses.map(c => c.id);
        const qStudents = query(
          collection(db, 'users'), 
          where('role', '==', 'student'), 
          where('classId', 'in', classIds.slice(0, 10)) // Firestore limit
        );
        const snapStudents = await getDocs(qStudents);
        setStudents(snapStudents.docs.map(d => ({ id: d.id, ...d.data() })));
      } else {
        setStudents([]);
        setClasses([]);
      }
    } catch (e) {
      console.error("Error fetching students:", e);
    }
    setLoading(false);
  };

  const filteredStudents = students.filter(s => {
    const searchLower = searchTerm.toLowerCase();
    const fullName = `${s.firstName || ''} ${s.lastName || ''} ${s.name || ''}`.toLowerCase();
    const matchesSearch = fullName.includes(searchLower) || 
                         s.massarId?.toLowerCase().includes(searchLower);
    const matchesClass = classFilter === 'all' || s.classId === classFilter;
    return matchesSearch && matchesClass;
  });

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500 text-right" dir="rtl">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">لائحة تلاميذي</h1>
          <p className="text-sm text-slate-500">عرض وإدارة التلاميذ المسجلين في أقسامك</p>
        </div>
        
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
            <input 
              type="text" 
              placeholder="البحث بالاسم أو رقم مسار..." 
              className="pr-12 pl-4 py-3 bg-white border border-slate-100 rounded-2xl w-64 text-sm outline-none focus:ring-2 focus:ring-blue-600 transition-all"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>

          <div className="relative">
            <Filter className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
            <select
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value)}
              className="pr-12 pl-8 py-3 bg-white border border-slate-100 rounded-2xl text-sm outline-none appearance-none focus:ring-2 focus:ring-blue-600 transition-all min-w-[140px]"
            >
              <option value="all">كل الأقسام</option>
              {classes.map(c => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>

          <button 
            onClick={() => {
              const classTitle = classFilter === 'all' ? 'جميع الأقسام' : classes.find(c => c.id === classFilter)?.name || 'القسم';
              printStudentList(filteredStudents, classTitle);
            }}
            className="flex items-center gap-2 bg-indigo-50 text-indigo-700 px-5 py-3 rounded-2xl font-bold hover:bg-indigo-100 transition-all shadow-sm"
          >
            <Printer size={18} />
            <span className="hidden sm:inline">طباعة اللائحة</span>
          </button>
        </div>
      </div>

      {loading ? (
        <div className="flex flex-col items-center justify-center p-20 bg-white rounded-[32px] border border-slate-100 italic text-slate-400">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mb-4"></div>
          جاري تحميل لائحة التلاميذ...
        </div>
      ) : (
        <div className="bg-white rounded-[32px] card-shadow border border-slate-100 overflow-hidden overflow-x-auto">
          <table className="w-full text-right text-sm min-w-[1000px]">
            <thead className="bg-slate-50 text-slate-400 text-[10px] uppercase font-bold tracking-widest border-b border-slate-100">
              <tr>
                <th className="px-6 py-5 text-center">ر.ت</th>
                <th className="px-6 py-5">الرمز</th>
                <th className="px-6 py-5">النسب</th>
                <th className="px-6 py-5">الإسم</th>
                <th className="px-6 py-5 text-center">النوع</th>
                <th className="px-6 py-5">تاريخ الإزدياد</th>
                <th className="px-6 py-5">مكان الازدياد</th>
                <th className="px-6 py-5 text-center">القسم</th>
                <th className="px-6 py-5 text-center">كلمة المرور</th>
                <th className="px-6 py-5 text-center">الإجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
                {filteredStudents.map((student, idx) => {
                  const isOnline = student.lastActive && (new Date().getTime() - new Date(student.lastActive).getTime()) < 600000;
                  return (
                    <tr key={student.id} className="hover:bg-slate-50/50 transition-colors group">
                      <td className="px-6 py-5 text-center font-bold text-slate-300">{idx + 1}</td>
                      <td className="px-6 py-5 font-mono text-slate-500 font-medium">
                        <div className="flex items-center gap-2">
                           <div className={`w-2 h-2 rounded-full shrink-0 ${isOnline ? 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)]' : 'bg-slate-200'}`} />
                           {student.massarId || '---'}
                        </div>
                      </td>
                      <td className="px-6 py-5 font-bold text-slate-800">{student.lastName || student.name?.split(' ')[0] || '---'}</td>
                      <td className="px-6 py-5 font-bold text-slate-800">{student.firstName || student.name?.split(' ')?.slice(1).join(' ') || '---'}</td>
                  <td className="px-6 py-5 text-center">
                    <span className={`px-3 py-1 rounded-full text-[10px] font-bold ${student.gender === 'إناث' || student.gender === 'أنثى' ? 'bg-pink-50 text-pink-600' : 'bg-blue-50 text-blue-600'}`}>
                      {student.gender || '---'}
                    </span>
                  </td>
                  <td className="px-6 py-5 text-slate-500 text-xs font-mono">{student.birthDate || '---'}</td>
                  <td className="px-6 py-5 text-slate-500 text-xs">{student.birthPlace || '---'}</td>
                  <td className="px-6 py-5 text-center">
                    <span className="px-3 py-1 bg-slate-100 rounded-lg font-bold text-[10px] text-slate-600">
                      {classes.find(c => c.id === student.classId)?.name || 'غير محدد'}
                    </span>
                  </td>
                  <td className="px-6 py-5 text-center">
                    <span className="px-3 py-1 bg-emerald-50 text-emerald-700 rounded-lg font-mono text-[11px] font-bold">
                       {student.tempPassword || '******'}
                    </span>
                  </td>
                  <td className="px-6 py-5">
                    <div className="flex items-center justify-center gap-2">
                       {student.phone && (
                         <a 
                           href={`https://wa.me/${student.phone.replace(/\s+/g, '')}`} 
                           target="_blank" 
                           rel="noreferrer"
                           className="p-2 text-emerald-500 hover:text-emerald-700 hover:bg-emerald-50 rounded-xl shadow-sm transition-all" 
                           title="مراسلة عبر واتساب"
                         >
                           <svg className="w-5 h-5 fill-current" viewBox="0 0 24 24">
                             <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
                           </svg>
                         </a>
                       )}
                       <button className="p-2 text-slate-400 hover:text-blue-600 hover:bg-white rounded-xl shadow-sm transition-all" title="إرسال رسالة">
                         <MessageSquare size={16} />
                       </button>
                       <button className="p-2 text-slate-400 hover:text-indigo-600 hover:bg-white rounded-xl shadow-sm transition-all" title="عرض الإحصائيات">
                         <GraduationCap size={16} />
                       </button>
                    </div>
                  </td>
                    </tr>
                  )
                })}
              {filteredStudents.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-8 py-20 text-center text-slate-300 italic">
                    لا يوجد تلاميذ مطابقين للبحث أو مسجلين في أقسامك.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
