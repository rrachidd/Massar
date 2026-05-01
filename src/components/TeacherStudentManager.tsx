import React, { useState, useEffect } from 'react';
import { Search, Filter, GraduationCap, MessageSquare, Printer } from 'lucide-react';
import { db } from '../lib/firebase';
import { collection, query, where, getDocs } from 'firebase/firestore';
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
      // 1. Re-fetch teacher to get updated assignedClasses
      const userSnap = await getDocs(query(collection(db, 'users'), where('email', '==', user.email)));
      let currentAssignedClasses: string[] = [];
      if (!userSnap.empty) {
        const userData = userSnap.docs[0].data();
        currentAssignedClasses = userData.assignedClasses || [];
      }

      // 2. Fetch classes details
      let myClasses: any[] = [];
      if (currentAssignedClasses.length > 0) {
        const snapClasses = await getDocs(collection(db, 'classes'));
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
              {filteredStudents.map((student, idx) => (
                <tr key={student.id} className="hover:bg-slate-50/50 transition-colors group">
                  <td className="px-6 py-5 text-center font-bold text-slate-300">{idx + 1}</td>
                  <td className="px-6 py-5 font-mono text-slate-500 font-medium">{student.massarId || '---'}</td>
                  <td className="px-6 py-5 font-bold text-slate-800">{student.lastName || student.name?.split(' ')[0] || '---'}</td>
                  <td className="px-6 py-5 font-bold text-slate-800">{student.firstName || student.name?.split(' ').slice(1).join(' ') || '---'}</td>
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
                       <button className="p-2 text-slate-400 hover:text-blue-600 hover:bg-white rounded-xl shadow-sm transition-all" title="إرسال رسالة">
                         <MessageSquare size={16} />
                       </button>
                       <button className="p-2 text-slate-400 hover:text-indigo-600 hover:bg-white rounded-xl shadow-sm transition-all" title="عرض الإحصائيات">
                         <GraduationCap size={16} />
                       </button>
                    </div>
                  </td>
                </tr>
              ))}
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
