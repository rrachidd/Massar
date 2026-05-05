import React, { useState, useEffect } from 'react';
import { 
  BookOpen, FileText, Bell, MessageSquare, 
  Download, Upload, CheckCircle2, ChevronLeft, Send, Sparkles, Printer, X,
  XCircle, AlertCircle, Clock
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { db } from '../lib/firebase';
import { 
  collection, query, where, orderBy, onSnapshot, limit, getDocs
} from 'firebase/firestore';

export function StudentDashboard({ user, setCurrentPage }: { user: any, setCurrentPage: (page: any) => void }) {
  const [studentLessons, setStudentLessons] = useState<any[]>([]);
  const [studentExams, setStudentExams] = useState<any[]>([]);
  const [studentNews, setStudentNews] = useState<any[]>([]);
  const [studentMessages, setStudentMessages] = useState<any[]>([]);
  const [studentAttendance, setStudentAttendance] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewingLesson, setViewingLesson] = useState<any>(null);

  const handlePrintPdf = (lesson: any) => {
    if (!lesson?.content) return;
    const printWindow = window.open('', '_blank');
    if (!printWindow) return;

    const isRTLSubject = ['اللغة العربية', 'التربية الإسلامية', 'الاجتماعيات'].includes(lesson.subject);

    printWindow.document.write(`
      <html>
        <head>
          <title>${lesson.title}</title>
          <style>
            @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;700&display=swap');
            body { 
              font-family: 'Inter', sans-serif; 
              padding: 40px; 
              margin: 0;
              color: #1e293b;
            }
            .paper {
              max-width: 800px;
              margin: 0 auto;
            }
            table { width: 100%; border-collapse: collapse; margin: 20px 0; }
            th, td { border: 1px solid #e2e8f0; padding: 12px; text-align: ${isRTLSubject ? 'right' : 'left'}; }
            h1, h2, h3 { color: #0f172a; border-bottom: 2px solid #f1f5f9; padding-bottom: 8px; }
            .markdown-body { line-height: 1.8; font-size: 15px; }
            @media print {
              body { padding: 0px; }
              @page { margin: 1.5cm; }
            }
          </style>
        </head>
        <body dir="${isRTLSubject ? 'rtl' : 'ltr'}">
          <div class="paper markdown-body">
            ${lesson.content}
          </div>
          <script>
            window.onload = function() {
              window.print();
              setTimeout(() => window.close(), 750);
            };
          </script>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  const handleDownloadWord = (lesson: any) => {
    if (!lesson?.content) return;
    const isRTLSubject = ['اللغة العربية', 'التربية الإسلامية', 'الاجتماعيات'].includes(lesson.subject);
    
    const header = `
      <html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40'>
      <head>
        <meta charset='utf-8'>
        <title>Export HTML to Word</title>
        <style>
          body { font-family: 'Arial', sans-serif; }
          .rtl { direction: rtl; text-align: right; }
          .ltr { direction: ltr; text-align: left; }
        </style>
      </head>
      <body class="${isRTLSubject ? 'rtl' : 'ltr'}">
    `;
    const footer = "</body></html>";
    const sourceHTML = header + lesson.content + footer;

    const blob = new Blob(['\ufeff', sourceHTML], {
      type: 'application/msword'
    });
    
    const fileName = `درس-${lesson.title}.doc`;
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  useEffect(() => {
    if (!user.classId) return;

    // Lessons
    const qL = query(collection(db, 'lessons'), where('classId', '==', user.classId), orderBy('createdAt', 'desc'), limit(5));
    const unsubL = onSnapshot(qL, (snap) => {
      setStudentLessons(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    });

    // Exams
    const qE = query(collection(db, 'exams'), where('classId', '==', user.classId), orderBy('createdAt', 'desc'), limit(5));
    const unsubE = onSnapshot(qE, (snap) => {
      setStudentExams(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    });

    // News (Announcements for their class or 'all')
    const qN = query(collection(db, 'announcements'), where('classId', 'in', [user.classId, 'all']), orderBy('createdAt', 'desc'), limit(5));
    const unsubN = onSnapshot(qN, (snap) => {
      setStudentNews(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    });

    // Messages (Received)
    const qM = query(collection(db, 'messages'), where('receiverId', '==', user.id), orderBy('createdAt', 'desc'));
    const unsubM = onSnapshot(qM, (snap) => {
      setStudentMessages(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    });

    // Attendance
    const qA = query(
      collection(db, 'attendance'), 
      where('classId', '==', user.classId),
      orderBy('submittedAt', 'desc'),
      limit(20)
    );
    const unsubA = onSnapshot(qA, (snap) => {
      const allAttendance = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      // Filter for the specific student
      const userAttendance = allAttendance.filter((record: any) => 
        record.records.some((r: any) => r.studentId === user.id && (r.status === 'absent' || r.status === 'late'))
      );
      setStudentAttendance(userAttendance);
    });

    return () => {
      unsubL();
      unsubE();
      unsubN();
      unsubM();
      unsubA();
    };
  }, [user.classId]);

  const stats = [
    { label: 'دروسي', value: `${studentLessons.length} درس`, icon: <BookOpen />, color: 'bg-emerald-50 text-emerald-600' },
    { label: 'الامتحانات', value: `${studentExams.length} امتحان`, icon: <FileText />, color: 'bg-orange-50 text-orange-600' },
    { label: 'الغيابات', value: `${studentAttendance.filter(a => a.records.find((r: any) => r.studentId === user.id && r.status === 'absent')).length} غياب`, icon: <XCircle size={24} />, color: 'bg-red-50 text-red-600' },
    { label: 'الرسائل', value: `${studentMessages.length} رسالة`, icon: <MessageSquare />, color: 'bg-indigo-50 text-indigo-600' },
  ];

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500 text-right" dir="rtl">
      <div className="bg-white p-8 rounded-[40px] border border-slate-100 card-shadow flex items-center justify-between">
        <div className="flex items-center gap-6">
           <div className="w-16 h-16 bg-emerald-600 text-white rounded-3xl flex items-center justify-center shadow-lg">
              <CheckCircle2 size={32} />
           </div>
           <div>
              <h1 className="text-2xl font-black text-slate-900">مرحبا بك، {user.name} 👋</h1>
              <div className="flex items-center gap-4 mt-1">
                <p className="text-slate-500 text-sm">أنت تتابع دراستك بالقسم: <span className="font-bold text-emerald-600">{user.className || 'غير محدد'}</span></p>
                <div className="w-1 h-1 rounded-full bg-slate-300"></div>
                <p className="text-xs text-slate-400">رقم مسار: {user.massarId}</p>
              </div>
           </div>
        </div>
      </div>

      {/* Quick Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        {stats.map((stat, i) => (
          <div key={i} className="bg-white p-6 rounded-2xl card-shadow flex flex-col items-center text-center border border-slate-100">
            <div className={`p-4 rounded-full mb-3 ${stat.color}`}>
              {React.cloneElement(stat.icon as React.ReactElement, { size: 24 })}
            </div>
            <p className="text-slate-900 font-bold">{stat.label}</p>
            <p className="text-slate-500 text-xs">{stat.value}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-6">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-bold text-slate-800">آخر الدروس الملقاة</h3>
            <button 
              onClick={() => setCurrentPage('lessons')}
              className="text-emerald-600 text-sm font-bold"
            >
              عرض جميع الدروس
            </button>
          </div>
          <div className="space-y-4">
            {studentLessons.map((lesson: any, i: number) => (
              <div key={lesson.id} className="bg-white p-5 rounded-2xl border border-slate-100 flex items-center justify-between group hover:border-emerald-200 transition-all">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-xl bg-slate-50 flex items-center justify-center text-slate-400 group-hover:bg-emerald-50 group-hover:text-emerald-600 transition-all">
                    <BookOpen size={24} />
                  </div>
                  <div>
                    <h4 className="font-bold text-slate-900 text-sm">{lesson.title}</h4>
                    <p className="text-xs text-slate-400 mt-1">{lesson.subject} • {lesson.createdAt ? new Date(lesson.createdAt).toLocaleDateString('ar-MA') : '---'}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                   {lesson.type === 'ai_generated' && (
                     <button 
                       onClick={() => setViewingLesson(lesson)}
                       className="px-4 py-1.5 bg-indigo-50 text-indigo-700 rounded-lg text-xs font-bold border border-indigo-100 hover:bg-indigo-600 hover:text-white transition-all flex items-center gap-1"
                     >
                       <Sparkles size={12} />
                       <span>معاينة الدرس</span>
                     </button>
                   )}
                   {(lesson.fileUrl || lesson.pdfUrl) && (
                     <a 
                      href={lesson.fileUrl || lesson.pdfUrl} 
                      target="_blank" 
                      rel="noreferrer"
                      className="px-4 py-1.5 bg-emerald-50 text-emerald-700 rounded-lg text-xs font-bold border border-emerald-100 hover:bg-emerald-600 hover:text-white transition-all"
                     >
                       تحميل / معاينة
                     </a>
                   )}
                </div>
              </div>
            ))}
            {studentLessons.length === 0 && (
              <div className="text-center py-10 bg-slate-50 rounded-2xl border border-dashed border-slate-200 text-slate-400 italic text-sm">
                لا توجد دروس متاحة حالياً لقسمك
              </div>
            )}
          </div>

          <div className="flex items-center justify-between mt-8">
            <h3 className="text-lg font-bold text-slate-800">الامتحانات المبرمجة</h3>
            <button 
              onClick={() => setCurrentPage('exams')}
              className="text-emerald-600 text-sm font-bold"
            >
              عرض جميع الامتحانات
            </button>
          </div>
          <div className="space-y-4">
            {studentExams.map((exam: any, i: number) => (
              <div key={exam.id} className="bg-white p-5 rounded-2xl border border-slate-100 flex items-center justify-between group hover:border-orange-200 transition-all">
                <div className="flex items-center gap-4">
                  <div className={`font-bold text-xs px-3 py-2 rounded-xl border ${
                    exam.type === 'quiz' ? 'bg-amber-50 text-amber-600 border-amber-100' : 'bg-orange-50 text-orange-600 border-orange-100'
                  }`}>
                    {exam.type === 'quiz' ? 'كويز (QCM)' : exam.date}
                  </div>
                  <div>
                    <h4 className="font-bold text-slate-900 text-sm">{exam.title}</h4>
                    <p className="text-xs text-slate-400">{exam.subject} {exam.type === 'quiz' ? '' : `• ${exam.date}`}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {exam.type === 'quiz' ? (
                    <button 
                      className="px-4 py-1.5 bg-amber-500 text-white rounded-lg text-xs font-bold hover:bg-amber-600 transition-all shadow-sm shadow-amber-500/10"
                      onClick={() => setCurrentPage('exams')}
                    >
                      بدء الكويز
                    </button>
                  ) : (
                    (exam.fileUrl || exam.pdfUrl) && (
                      <a 
                        href={exam.fileUrl || exam.pdfUrl} 
                        target="_blank"
                        rel="noreferrer"
                        className="px-4 py-1.5 bg-slate-50 text-slate-700 rounded-lg text-xs font-bold hover:bg-orange-600 hover:text-white transition-all"
                      >
                        تحميل الامتحان
                      </a>
                    )
                  )}
                </div>
              </div>
            ))}
            {studentExams.length === 0 && (
              <div className="text-center py-10 bg-slate-50 rounded-2xl border border-dashed border-slate-200 text-slate-400 italic text-sm">
                لا توجد امتحانات مبرمجة حالياً
              </div>
            )}
          </div>

          <div className="flex items-center justify-between mt-8">
            <h3 className="text-lg font-bold text-slate-800">تتبع الغيابات والتأخرات</h3>
          </div>
          <div className="bg-white rounded-3xl border border-slate-100 overflow-hidden card-shadow">
             <div className="p-0">
                <table className="w-full text-right">
                   <thead className="bg-slate-50 border-b border-slate-100">
                      <tr>
                         <th className="px-6 py-4 text-xs font-black text-slate-400 uppercase">اليوم</th>
                         <th className="px-6 py-4 text-xs font-black text-slate-400 uppercase">الحصة</th>
                         <th className="px-6 py-4 text-xs font-black text-slate-400 uppercase">الحالة</th>
                         <th className="px-6 py-4 text-xs font-black text-slate-400 uppercase">الأستاذ</th>
                      </tr>
                   </thead>
                   <tbody className="divide-y divide-slate-50">
                      {studentAttendance.map((record) => {
                        const myRecord = record.records.find((r: any) => r.studentId === user.id);
                        return (
                          <tr key={record.id} className="hover:bg-slate-50/50 transition-colors">
                             <td className="px-6 py-4">
                                <div className="text-sm font-bold text-slate-800">{record.date}</div>
                             </td>
                             <td className="px-6 py-4">
                                <div className="text-xs font-medium text-slate-500">
                                   {record.session === 'morning_1' ? 'الحصة 1 ص' : 
                                    record.session === 'morning_2' ? 'الحصة 2 ص' : 
                                    record.session === 'afternoon_1' ? 'الحصة 3 م' : 'الحصة 4 م'}
                                </div>
                             </td>
                             <td className="px-6 py-4">
                                {myRecord?.status === 'absent' ? (
                                  <span className="flex items-center gap-1.5 text-red-600 text-xs font-black">
                                     <XCircle size={14} />
                                     <span>غياب</span>
                                  </span>
                                ) : (
                                  <span className="flex items-center gap-1.5 text-amber-600 text-xs font-black">
                                     <AlertCircle size={14} />
                                     <span>تأخر</span>
                                  </span>
                                )}
                             </td>
                             <td className="px-6 py-4 text-xs text-slate-400">
                                {record.teacherName}
                             </td>
                          </tr>
                        );
                      })}
                      {studentAttendance.length === 0 && (
                        <tr>
                           <td colSpan={4} className="px-6 py-10 text-center text-slate-300 text-sm italic">
                              لا توجد سجلات غياب مسجلة لك حالياً
                           </td>
                        </tr>
                      )}
                   </tbody>
                </table>
             </div>
          </div>
        </div>

        <div className="space-y-6">
          <h3 className="text-lg font-bold text-slate-800">آخر المستجدات</h3>
          <div className="bg-white rounded-3xl border border-slate-100 overflow-hidden card-shadow">
            <div className="p-6 space-y-6">
              {studentNews.map((item: any) => (
                <NewsItem 
                  key={item.id} 
                  title={item.title} 
                  time={item.createdAt ? new Date(item.createdAt).toLocaleDateString('ar-MA') : '---'} 
                  color="bg-blue-50 text-blue-500" 
                />
              ))}
              {studentNews.length === 0 && (
                <div className="text-center py-6 text-slate-300 text-xs italic">لا توجد مستجدات</div>
              )}
            </div>
            <button className="w-full py-4 bg-slate-50 text-emerald-600 font-bold text-xs border-t border-slate-50 hover:bg-slate-100 transition-all">عرض جميع المستجدات</button>
          </div>

          <h3 className="text-lg font-bold text-slate-800">آخر الرسائل</h3>
          <div className="bg-white rounded-3xl border border-slate-100 overflow-hidden card-shadow">
            <div className="p-6 space-y-4">
              {studentMessages.slice(0, 3).map((msg: any) => (
                <div key={msg.id} className="flex items-center gap-4">
                  <div className="w-10 h-10 rounded-full bg-slate-100 flex items-center justify-center font-bold text-slate-400 text-xs shrink-0">
                    {msg.senderName?.charAt(0) || 'U'}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between">
                      <h4 className="font-bold text-slate-900 text-sm truncate">{msg.senderName || 'مستخدم'}</h4>
                      <span className="text-[10px] text-slate-400 shrink-0">{msg.createdAt ? new Date(msg.createdAt.seconds * 1000).toLocaleDateString('ar-MA') : '---'}</span>
                    </div>
                    <p className="text-xs text-slate-500 truncate mt-1">{msg.content}</p>
                  </div>
                  {!msg.read && <div className="w-2 h-2 rounded-full bg-blue-500"></div>}
                </div>
              ))}
              {studentMessages.length === 0 && (
                <div className="text-center py-6 text-slate-300 text-xs italic">لا توجد رسائل</div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* AI Lesson Viewer */}
      <AnimatePresence>
        {viewingLesson && (
          <div className="fixed inset-0 z-[110] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-6 text-right" dir="rtl">
            <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }} className="bg-white rounded-[40px] w-full max-w-4xl max-h-[90vh] overflow-hidden flex flex-col shadow-2xl">
                <div className="p-6 border-b border-slate-100 flex items-center justify-between">
                  <div className="flex items-center gap-4">
                      <h2 className="text-xl font-bold text-slate-800">{viewingLesson.title}</h2>
                      <div className="flex items-center gap-2 pr-4 border-r border-slate-100 mr-4">
                        <button 
                          onClick={() => handleDownloadWord(viewingLesson)}
                          className="flex items-center gap-1 px-3 py-1.5 bg-white border border-slate-200 text-slate-700 rounded-lg text-xs font-bold hover:bg-slate-50 transition-all shadow-sm"
                        >
                            <Download size={14} className="text-blue-600" />
                            <span>تنزيل Word</span>
                        </button>
                        <button 
                          onClick={() => handlePrintPdf(viewingLesson)}
                          className="flex items-center gap-1 px-3 py-1.5 bg-white border border-slate-200 text-slate-700 rounded-lg text-xs font-bold hover:bg-slate-50 transition-all shadow-sm"
                        >
                            <Printer size={14} className="text-slate-900" />
                            <span>طباعة PDF</span>
                        </button>
                      </div>
                  </div>
                  <button onClick={() => setViewingLesson(null)} className="p-2 text-slate-400 hover:text-slate-600 font-bold flex items-center gap-1">
                    <span>إغلاق</span>
                    <X size={20} />
                  </button>
                </div>
                <div className="flex-1 overflow-y-auto p-12 bg-slate-50">
                  <div className="bg-white min-h-full rounded-2xl p-12 shadow-sm border border-slate-100 markdown-body">
                      <div dangerouslySetInnerHTML={{ __html: viewingLesson.content }} />
                  </div>
                </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

function NewsItem({ title, time, color }: any) {
  return (
    <div className="flex gap-4">
      <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${color}`}>
        <Bell size={18} />
      </div>
      <div>
        <p className="text-[10px] text-slate-400 font-medium">{time}</p>
        <h5 className="text-xs font-bold text-slate-900 leading-snug">{title}</h5>
      </div>
    </div>
  );
}
