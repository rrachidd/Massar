import React, { useState, useEffect } from 'react';
import { 
  Users, Calendar, Clock, CheckCircle2, XCircle, 
  AlertCircle, ChevronLeft, Save, Search, Filter, Loader2 
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { db, auth, handleFirestoreError, OperationType } from '../lib/firebase';
import { 
  collection, query, where, getDocs, addDoc, 
  serverTimestamp, doc, getDoc, orderBy, limit 
} from 'firebase/firestore';

interface AttendanceRecord {
  studentId: string;
  studentName: string;
  status: 'present' | 'absent' | 'late';
  note: string;
}

export function AttendanceManager({ user }: { user: any }) {
  const [classes, setClasses] = useState<any[]>([]);
  const [selectedClass, setSelectedClass] = useState<string>('');
  const [students, setStudents] = useState<any[]>([]);
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [session, setSession] = useState('morning_1'); 
  const [records, setRecords] = useState<Record<string, { status: 'present' | 'absent' | 'late', note: string }>>({});
  const [history, setHistory] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    fetchClasses();
    fetchHistory();
  }, [user.id]);

  const fetchHistory = async () => {
    try {
      const tId = auth.currentUser?.uid || user.id;
      if (!tId) return;
      
      const q = query(
        collection(db, 'attendance'), 
        where('teacherId', '==', tId),
        orderBy('submittedAt', 'desc'),
        limit(20)
      );
      const snap = await getDocs(q);
      setHistory(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    } catch (e) {
      console.error("Error fetching attendance history:", e);
    }
  };

  const fetchClasses = async () => {
    try {
      // First, get the teacher's profile to see their assigned classes
      const qUser = query(collection(db, 'users'), where('email', '==', user.email));
      const userSnap = await getDocs(qUser);
      let assignedClassIds: string[] = [];
      
      if (!userSnap.empty) {
        const userData = userSnap.docs[0].data();
        assignedClassIds = userData.assignedClasses || [];
      }

      if (assignedClassIds.length > 0) {
        const snap = await getDocs(query(collection(db, 'classes'), where('adminId', '==', user.adminId)));
        const fetchedClasses = snap.docs
          .map(d => ({ id: d.id, ...d.data() }))
          .filter(c => assignedClassIds.includes(c.id));
        setClasses(fetchedClasses);
      } else {
        // Fallback for legacy data/direct assignment
        const q = query(collection(db, 'classes'), where('teacherId', '==', user.id));
        const snap = await getDocs(q);
        setClasses(snap.docs.map(d => ({ id: d.id, ...d.data() })));
      }
    } catch (e) {
      console.error("Error fetching teacher classes:", e);
    }
  };

  const fetchStudents = async (classId: string) => {
    setLoading(true);
    try {
      const q = query(collection(db, 'users'), where('classId', '==', classId), where('role', '==', 'student'));
      const snap = await getDocs(q);
      const studentData = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      setStudents(studentData);
      
      // Initialize records
      const initial: any = {};
      studentData.forEach(s => {
        initial[s.id] = { status: 'present', note: '' };
      });
      setRecords(initial);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleStatusChange = (studentId: string, status: 'present' | 'absent' | 'late') => {
    setRecords(prev => ({
      ...prev,
      [studentId]: { ...prev[studentId], status }
    }));
  };

  const handleNoteChange = (studentId: string, note: string) => {
    setRecords(prev => ({
      ...prev,
      [studentId]: { ...prev[studentId], note }
    }));
  };

  const handleSubmit = async () => {
    if (!selectedClass || submitting) return;
    setSubmitting(true);
    
    try {
        const tId = auth.currentUser?.uid;
        const tName = auth.currentUser?.displayName || user?.name || 'Teacher';

        if (!tId) {
            throw new Error("لم يتم العثور على جلسة مستخدم نشطة. يرجى إعادة تسجيل الدخول.");
        }

        const absentStudentIds = Object.entries(records)
            .filter(([_, data]: [string, any]) => data.status === 'absent')
            .map(([id, _]) => id);
        
        const lateStudentIds = Object.entries(records)
            .filter(([_, data]: [string, any]) => data.status === 'late')
            .map(([id, _]) => id);

        const attendanceData = {
            classId: selectedClass,
            className: classes.find(c => c.id === selectedClass)?.name || 'Unknown Class',
            teacherId: tId,
            teacherName: tName,
            adminId: user.adminId || '',
            date,
            session,
            absentStudentIds,
            lateStudentIds,
            records: Object.entries(records).map(([studentId, data]: [string, any]) => ({
                studentId,
                studentName: students.find(s => s.id === studentId)?.name || 'Unknown Student',
                status: data.status,
                note: data.note || ''
            })),
            submittedAt: serverTimestamp()
        };

        console.log("Submitting attendance data to Firestore...");

        await addDoc(collection(db, 'attendance'), attendanceData);
        setSuccess(true);
        fetchHistory(); // Refresh history
        setTimeout(() => setSuccess(false), 3000);
    } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, 'attendance');
    } finally {
        setSubmitting(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-8 pb-20" dir="rtl">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
           <h1 className="text-3xl font-black text-slate-800">تسجيل الغياب والتأخرات</h1>
           <p className="text-slate-500">قم بتوثيق حضور التلاميذ وإرسال التقرير للإدارة</p>
        </div>
        <div className="flex bg-white p-2 rounded-2xl shadow-sm border border-slate-100 gap-4">
           <div className="flex flex-col">
              <label className="text-[10px] font-bold text-slate-400 mr-2 mb-1">تاريخ الحصة</label>
              <input 
                type="date" 
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="px-4 py-2 bg-slate-50 border-none rounded-xl text-sm font-bold outline-none"
              />
           </div>
           <div className="flex flex-col">
              <label className="text-[10px] font-bold text-slate-400 mr-2 mb-1">الفترة الزمنية</label>
              <select 
                value={session}
                onChange={(e) => setSession(e.target.value)}
                className="px-4 py-2 bg-slate-50 border-none rounded-xl text-sm font-bold outline-none"
              >
                 <option value="morning_1">الحصة 1 (صباحاً)</option>
                 <option value="morning_2">الحصة 2 (صباحاً)</option>
                 <option value="afternoon_1">الحصة 3 (بعد الزوال)</option>
                 <option value="afternoon_2">الحصة 4 (بعد الزوال)</option>
              </select>
           </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
        {/* Class Selection */}
        <div className="lg:col-span-1 space-y-4">
           <div className="bg-white p-6 rounded-[32px] shadow-sm border border-slate-100">
              <h3 className="text-lg font-bold text-slate-800 mb-4 flex items-center gap-2">
                 <Filter size={18} className="text-blue-600" />
                 <span>اختر القسم</span>
              </h3>
              <div className="space-y-2">
                 {classes.map((c, idx) => (
                   <button
                    key={`${c.id}-${idx}`}
                    onClick={() => {
                        setSelectedClass(c.id);
                        fetchStudents(c.id);
                    }}
                    className={`w-full text-right px-4 py-4 rounded-2xl font-bold transition-all flex items-center justify-between ${selectedClass === c.id ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/20' : 'bg-slate-50 text-slate-600 hover:bg-slate-100'}`}
                   >
                      <span>{c.name}</span>
                      <ChevronLeft size={16} className={selectedClass === c.id ? 'opacity-100' : 'opacity-0'} />
                   </button>
                 ))}
                 {classes.length === 0 && (
                   <div className="text-center py-10">
                      <p className="text-slate-400 text-sm italic">لم يتم تعيين أقسام لك بعد</p>
                   </div>
                 )}
              </div>
           </div>
        </div>

        {/* Student List */}
        <div className="lg:col-span-3">
           {!selectedClass ? (
             <div className="bg-white p-20 rounded-[40px] shadow-sm border border-slate-100 text-center">
                <div className="w-20 h-20 bg-slate-50 text-slate-300 rounded-full flex items-center justify-center mx-auto mb-6">
                   <Users size={40} />
                </div>
                <h3 className="text-xl font-bold text-slate-800">يرجى اختيار قسم أولاً</h3>
                <p className="text-slate-500">سيظهر تلاميذ القسم المختار هنا لتسجيل حضورهم</p>
             </div>
           ) : loading ? (
             <div className="flex items-center justify-center py-20">
                <Loader2 className="animate-spin text-blue-600" size={40} />
             </div>
           ) : (
             <div className="space-y-6">
                <div className="bg-white rounded-[40px] shadow-sm border border-slate-100 overflow-hidden overflow-x-auto">
                   <table className="w-full text-right min-w-[600px]">
                      <thead className="bg-slate-50 border-b border-slate-100">
                         <tr>
                            <th className="px-6 py-4 text-xs font-black text-slate-400 uppercase">التلميذ</th>
                            <th className="px-6 py-4 text-xs font-black text-slate-400 uppercase text-center">الحالة</th>
                            <th className="px-6 py-4 text-xs font-black text-slate-400 uppercase">ملاحظات</th>
                         </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-50">
                         {students.map((student, idx) => (
                           <tr key={`${student.id}-${idx}`} className="hover:bg-slate-50/50 transition-colors">
                              <td className="px-6 py-5">
                                 <div className="text-sm font-bold text-slate-800">{student.name}</div>
                                 <div className="text-[10px] text-slate-400">رقم المسار: {student.uid?.slice(0, 8) || '---'}</div>
                              </td>
                              <td className="px-6 py-5">
                                 <div className="flex items-center justify-center gap-2">
                                    <button 
                                      onClick={() => handleStatusChange(student.id, 'present')}
                                      className={`p-2 rounded-xl border-2 transition-all ${records[student.id]?.status === 'present' ? 'bg-emerald-50 border-emerald-500 text-emerald-600' : 'bg-white border-slate-100 text-slate-300 hover:border-emerald-200'}`}
                                      title="حاضر"
                                    >
                                       <CheckCircle2 size={20} />
                                    </button>
                                    <button 
                                      onClick={() => handleStatusChange(student.id, 'absent')}
                                      className={`p-2 rounded-xl border-2 transition-all ${records[student.id]?.status === 'absent' ? 'bg-red-50 border-red-500 text-red-600' : 'bg-white border-slate-100 text-slate-300 hover:border-red-200'}`}
                                      title="غائب"
                                    >
                                       <XCircle size={20} />
                                    </button>
                                    <button 
                                      onClick={() => handleStatusChange(student.id, 'late')}
                                      className={`p-2 rounded-xl border-2 transition-all ${records[student.id]?.status === 'late' ? 'bg-amber-50 border-amber-500 text-amber-600' : 'bg-white border-slate-100 text-slate-300 hover:border-amber-200'}`}
                                      title="متأخر"
                                    >
                                       <AlertCircle size={20} />
                                    </button>
                                 </div>
                              </td>
                              <td className="px-6 py-5">
                                 <input 
                                   type="text" 
                                   placeholder="مثلاً: مبرر..."
                                   value={records[student.id]?.note || ''}
                                   onChange={(e) => handleNoteChange(student.id, e.target.value)}
                                   className="w-full bg-slate-50 border-none rounded-xl px-4 py-2 text-xs outline-none focus:ring-1 focus:ring-blue-500"
                                 />
                              </td>
                           </tr>
                         ))}
                      </tbody>
                   </table>
                </div>

                <div className="flex justify-end pr-4">
                   <button 
                     onClick={handleSubmit}
                     disabled={submitting || students.length === 0}
                     className="px-10 py-5 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-200 text-white rounded-2xl font-black text-lg transition-all shadow-xl shadow-blue-600/20 flex items-center gap-3"
                   >
                      {submitting ? <Loader2 className="animate-spin" /> : <Save />}
                      <span>إرسال التقرير للإدارة</span>
                   </button>
                </div>
             </div>
           )}
        </div>
      </div>

      {/* History Section */}
      <div className="bg-white p-8 rounded-[40px] shadow-sm border border-slate-100">
         <div className="flex items-center justify-between mb-8">
            <div>
               <h2 className="text-xl font-bold text-slate-800">تاريخ التقارير المرسلة</h2>
               <p className="text-sm text-slate-500">آخر 20 تقرير قمت بإرساله</p>
            </div>
            <div className="bg-blue-50 text-blue-600 px-4 py-2 rounded-xl text-xs font-bold">
               {history.length} تقرير
            </div>
         </div>

         <div className="overflow-x-auto">
            <table className="w-full text-right">
               <thead className="bg-slate-50 border-b border-slate-100">
                  <tr>
                     <th className="px-6 py-4 text-xs font-black text-slate-400 uppercase">التاريخ</th>
                     <th className="px-6 py-4 text-xs font-black text-slate-400 uppercase">القسم</th>
                     <th className="px-6 py-4 text-xs font-black text-slate-400 uppercase">الفترة</th>
                     <th className="px-6 py-4 text-xs font-black text-slate-400 uppercase">الإحصائيات</th>
                     <th className="px-6 py-4 text-xs font-black text-slate-400 uppercase">التلاميذ</th>
                     <th className="px-6 py-4 text-xs font-black text-slate-400 uppercase">الحالة</th>
                  </tr>
               </thead>
               <tbody className="divide-y divide-slate-50">
                  {history.map((log, idx) => {
                    const absents = log.absentStudentIds?.length || 0;
                    const lates = log.lateStudentIds?.length || 0;
                    const affectedStudents = log.records?.filter((r: any) => r.status === 'absent' || r.status === 'late') || [];
                    return (
                      <tr key={`${log.id}-${idx}`} className="hover:bg-slate-50/50 transition-colors">
                         <td className="px-6 py-5">
                            <div className="text-sm font-bold text-slate-800">{log.date}</div>
                         </td>
                         <td className="px-6 py-5">
                            <span className="bg-slate-100 text-slate-600 px-3 py-1 rounded-lg text-xs font-bold">{log.className}</span>
                         </td>
                         <td className="px-6 py-5">
                            <div className="text-xs font-medium text-slate-600">
                               {log.session === 'morning_1' ? 'الحصة 1 ص' : 
                                log.session === 'morning_2' ? 'الحصة 2 ص' : 
                                log.session === 'afternoon_1' ? 'الحصة 3 م' : 'الحصة 4 م'}
                            </div>
                         </td>
                         <td className="px-6 py-5">
                            <div className="flex gap-4">
                               <div className="flex items-center gap-1">
                                  <XCircle size={14} className="text-red-500" />
                                  <span className="text-xs font-bold text-red-500">{absents}</span>
                               </div>
                               <div className="flex items-center gap-1">
                                  <AlertCircle size={14} className="text-amber-500" />
                                  <span className="text-xs font-bold text-amber-500">{lates}</span>
                               </div>
                            </div>
                         </td>
                         <td className="px-6 py-5 max-w-[200px]">
                            <div className="flex flex-wrap gap-1">
                               {affectedStudents.map((r: any, sidx: number) => (
                                 <span 
                                   key={`${r.studentId}-${sidx}`} 
                                   className={`px-2 py-0.5 rounded text-[10px] font-bold ${r.status === 'absent' ? 'bg-red-50 text-red-600' : 'bg-amber-50 text-amber-600'}`}
                                 >
                                    {r.studentName}
                                 </span>
                               ))}
                               {affectedStudents.length === 0 && <span className="text-[10px] text-slate-300 italic">لا يوجد</span>}
                            </div>
                         </td>
                         <td className="px-6 py-5">
                            <div className="flex items-center gap-2 text-emerald-600">
                               <CheckCircle2 size={16} />
                               <span className="text-xs font-bold">تم الإرسال</span>
                            </div>
                         </td>
                      </tr>
                    );
                  })}
                  {history.length === 0 && (
                    <tr>
                       <td colSpan={6} className="px-6 py-20 text-center text-slate-400 font-bold italic">
                          لا يوجد تاريخ مسجل حالياً
                       </td>
                    </tr>
                  )}
               </tbody>
            </table>
         </div>
      </div>

      <AnimatePresence>
        {success && (
          <motion.div 
            initial={{ opacity: 0, y: 50 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 50 }}
            className="fixed bottom-10 left-1/2 -translate-x-1/2 bg-emerald-500 text-white px-8 py-4 rounded-2xl shadow-2xl font-bold flex items-center gap-3 z-[100]"
          >
            <CheckCircle2 />
            <span>تم إرسال تقرير الغياب بنجاح</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
