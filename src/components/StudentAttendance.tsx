import React, { useState, useEffect } from 'react';
import { 
  Calendar, Clock, CheckCircle2, XCircle, 
  AlertCircle, ChevronLeft, Search, Filter, Loader2,
  TrendingDown, TrendingUp, Info
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { db, auth } from '../lib/firebase';
import { 
  collection, query, where, getDocs, orderBy, limit 
} from 'firebase/firestore';

export function StudentAttendance({ user }: { user: any }) {
  const [history, setHistory] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({
    absent: 0,
    late: 0,
    present: 0,
    total: 0
  });

  useEffect(() => {
    fetchAttendance();
  }, [user.id]);

  const fetchAttendance = async () => {
    setLoading(true);
    try {
      const q = query(
        collection(db, 'attendance'), 
        where('classId', '==', user.classId),
        orderBy('submittedAt', 'desc'),
        limit(50)
      );
      const snap = await getDocs(q);
      
      const studentRecords: any[] = [];
      let absentCount = 0;
      let lateCount = 0;
      let presentCount = 0;

      snap.docs.forEach(doc => {
        const data = doc.data();
        const myRecord = data.records?.find((r: any) => r.studentId === user.id);
        if (myRecord) {
          studentRecords.push({
            id: doc.id,
            date: data.date,
            session: data.session,
            teacherName: data.teacherName,
            status: myRecord.status,
            note: myRecord.note,
            submittedAt: data.submittedAt
          });

          if (myRecord.status === 'absent') absentCount++;
          else if (myRecord.status === 'late') lateCount++;
          else presentCount++;
        }
      });

      setHistory(studentRecords);
      setStats({
        absent: absentCount,
        late: lateCount,
        present: presentCount,
        total: studentRecords.length
      });
    } catch (e) {
      console.error("Error fetching student attendance:", e);
    } finally {
      setLoading(false);
    }
  };

  const absenceRate = stats.total > 0 ? Math.round((stats.absent / stats.total) * 100) : 0;

  return (
    <div className="max-w-6xl mx-auto space-y-8 pb-20 animate-in fade-in slide-in-from-bottom-4 duration-500" dir="rtl">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
           <h1 className="text-3xl font-black text-slate-800">تتبع الغيابات والتأخرات</h1>
           <p className="text-slate-500">سجل حضورك وحالتك في مختلف الحصص الدراسية</p>
        </div>
        <div className="bg-white px-6 py-3 rounded-2xl shadow-sm border border-slate-100 flex items-center gap-3">
          <Calendar className="text-emerald-500" size={20} />
          <span className="text-sm font-bold text-slate-700">{new Date().toLocaleDateString('ar-MA', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</span>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard 
          icon={<CheckCircle2 size={24} />} 
          label="الحضور" 
          value={stats.present} 
          color="emerald" 
          desc="إجمالي الحصص الحاضر فيها"
        />
        <StatCard 
          icon={<XCircle size={24} />} 
          label="الغيابات" 
          value={stats.absent} 
          color="red" 
          desc="إجمالي حصص الغياب المسجلة"
        />
        <StatCard 
          icon={<AlertCircle size={24} />} 
          label="التأخرات" 
          value={stats.late} 
          color="amber" 
          desc="إجمالي عدد مرات التأخر"
        />
        <div className="bg-white p-6 rounded-[32px] border border-slate-100 card-shadow flex flex-col justify-between overflow-hidden relative group">
          <div className="relative z-10">
            <p className="text-slate-400 text-xs font-black uppercase tracking-wider mb-1">نسبة الغياب</p>
            <h3 className={`text-3xl font-black ${absenceRate > 15 ? 'text-red-500' : 'text-emerald-500'}`}>{absenceRate}%</h3>
            <p className="text-[10px] text-slate-400 mt-2">من أصل {stats.total} حصة مسجلة</p>
          </div>
          {absenceRate > 15 ? (
            <TrendingUp size={64} className="absolute -left-4 -bottom-4 text-red-50/50 group-hover:scale-110 transition-transform" />
          ) : (
            <TrendingDown size={64} className="absolute -left-4 -bottom-4 text-emerald-50/50 group-hover:scale-110 transition-transform" />
          )}
        </div>
      </div>

      {/* History Table */}
      <div className="bg-white p-8 rounded-[40px] shadow-sm border border-slate-100 min-h-[400px]">
         <div className="flex items-center justify-between mb-8">
            <div>
               <h2 className="text-xl font-bold text-slate-800">سجل الحضور التفصيلي</h2>
               <p className="text-sm text-slate-500">مراجعة حالتك في كل حصة دراسية مسجلة</p>
            </div>
            <button 
              onClick={fetchAttendance}
              className="p-2 bg-slate-50 text-slate-400 rounded-xl hover:bg-slate-100 transition-colors"
              title="تحديث"
            >
              <Loader2 className={loading ? 'animate-spin' : ''} size={20} />
            </button>
         </div>

         {loading ? (
           <div className="flex flex-col items-center justify-center py-20">
              <Loader2 className="animate-spin text-emerald-600 mb-4" size={40} />
              <p className="text-slate-400 font-medium">جاري تحميل السجل...</p>
           </div>
         ) : history.length === 0 ? (
           <div className="text-center py-20 bg-slate-50 rounded-[32px] border border-dashed border-slate-200">
              <Info size={48} className="text-slate-300 mx-auto mb-4" />
              <h3 className="text-lg font-bold text-slate-600">لا توجد بيانات مسجلة</h3>
              <p className="text-slate-400 text-sm">لم يتم تسجيل حضورك في أي حصة بعد</p>
           </div>
         ) : (
           <div className="overflow-x-auto">
              <table className="w-full text-right">
                 <thead className="bg-slate-50 border-b border-slate-100">
                    <tr>
                       <th className="px-6 py-4 text-xs font-black text-slate-400 uppercase">التاريخ</th>
                       <th className="px-6 py-4 text-xs font-black text-slate-400 uppercase">الحصة</th>
                       <th className="px-6 py-4 text-xs font-black text-slate-400 uppercase">الأستاذ</th>
                       <th className="px-6 py-4 text-xs font-black text-slate-400 uppercase">الحالة</th>
                       <th className="px-6 py-4 text-xs font-black text-slate-400 uppercase">ملاحظات</th>
                    </tr>
                 </thead>
                 <tbody className="divide-y divide-slate-50">
                    {history.map((log, idx) => (
                      <tr key={log.id} className="hover:bg-slate-50/50 transition-colors">
                         <td className="px-6 py-5">
                            <div className="text-sm font-bold text-slate-800">{log.date}</div>
                         </td>
                         <td className="px-6 py-5">
                            <div className="text-xs font-medium text-slate-600">
                               {log.session === 'morning_1' ? 'الحصة 1 ص' : 
                                log.session === 'morning_2' ? 'الحصة 2 ص' : 
                                log.session === 'afternoon_1' ? 'الحصة 3 م' : 'الحصة 4 م'}
                            </div>
                         </td>
                         <td className="px-6 py-5 text-sm font-medium text-slate-600">
                            {log.teacherName}
                         </td>
                         <td className="px-6 py-5">
                            <StatusBadge status={log.status} />
                         </td>
                         <td className="px-6 py-5">
                            <span className="text-[10px] text-slate-400 italic">
                               {log.note || '---'}
                            </span>
                         </td>
                      </tr>
                    ))}
                 </tbody>
              </table>
           </div>
         )}
      </div>

      <div className="p-6 bg-amber-50 rounded-[32px] border border-amber-100 flex items-start gap-4">
        <Info className="text-amber-500 shrink-0 mt-1" size={24} />
        <div className="space-y-1">
          <h4 className="text-amber-800 font-bold text-sm">معلومات هامة حول الغياب</h4>
          <p className="text-amber-700/80 text-xs leading-relaxed">
            في حالة الغياب المبرر، يرجى تقديم الشهادة الطبية أو المبرر القانوني لإدارة المؤسسة في أقرب وقت ممكن ليتم تحيين وضعيتك. الغيابات المتكررة قد تؤثر على مسارك الدراسي.
          </p>
        </div>
      </div>
    </div>
  );
}

function StatCard({ icon, label, value, color, desc }: any) {
  const colorClasses: any = {
    emerald: 'bg-emerald-50 text-emerald-600 border-emerald-100',
    red: 'bg-red-50 text-red-600 border-red-100',
    amber: 'bg-amber-50 text-amber-600 border-amber-100'
  };

  return (
    <div className="bg-white p-6 rounded-[32px] border border-slate-100 card-shadow">
      <div className={`w-12 h-12 rounded-2xl flex items-center justify-center mb-4 border ${colorClasses[color]}`}>
        {icon}
      </div>
      <p className="text-slate-400 text-xs font-black uppercase tracking-wider mb-1">{label}</p>
      <h3 className="text-3xl font-black text-slate-800">{value}</h3>
      <p className="text-[10px] text-slate-400 mt-2">{desc}</p>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  if (status === 'present') {
    return (
      <div className="flex items-center gap-1.5 text-emerald-600 bg-emerald-50 px-3 py-1 rounded-full w-fit">
        <CheckCircle2 size={14} />
        <span className="text-xs font-bold">حاضر</span>
      </div>
    );
  }
  if (status === 'absent') {
    return (
      <div className="flex items-center gap-1.5 text-red-600 bg-red-50 px-3 py-1 rounded-full w-fit">
        <XCircle size={14} />
        <span className="text-xs font-bold">غـائب</span>
      </div>
    );
  }
  return (
    <div className="flex items-center gap-1.5 text-amber-600 bg-amber-50 px-3 py-1 rounded-full w-fit">
      <AlertCircle size={14} />
      <span className="text-xs font-bold">متـأخر</span>
    </div>
  );
}
