import React, { useState, useEffect } from 'react';
import { 
  BookOpen, FileText, Bell, MessageSquare, 
  Download, Upload, CheckCircle2, ChevronLeft, Send, Sparkles, Printer, X,
  XCircle, AlertCircle, Clock
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { api } from '../services/api';

export function StudentDashboard({ user, setCurrentPage, globalSettings }: { user: any, setCurrentPage: (page: any) => void, globalSettings: any }) {
  const [studentLessons, setStudentLessons] = useState<any[]>([]);
  const [studentExams, setStudentExams] = useState<any[]>([]);
  const [studentNews, setStudentNews] = useState<any[]>([]);
  const [studentMessages, setStudentMessages] = useState<any[]>([]);
  const [studentAttendance, setStudentAttendance] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewingLesson, setViewingLesson] = useState<any>(null);
  const [viewingNews, setViewingNews] = useState<any>(null);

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
    const cid = user.classId;
    const uid = user.id;
    const cname = user.className;

    const fetchData = async () => {
      try {
        // Lessons
        const lessons = await api.getLessons();
        setStudentLessons(lessons.filter((l: any) => 
          (cid && l.classId === cid) || 
          l.classId === 'all' || 
          (!cid && l.level === cname)
        ).slice(0, 5));

        // Exams
        const exams = await api.getExams();
        setStudentExams(exams.filter((e: any) => 
          (cid && e.classId === cid) || 
          e.classId === 'all' || 
          (!cid && e.level === cname)
        ).slice(0, 5));

        // News
        const news = await api.getNews();
        setStudentNews(news.filter((n: any) => 
          n.classId === 'all' || 
          (cid && n.classId === cid)
        ).slice(0, 5));

        // Messages
        const messages = await api.getMessages(uid);
        setStudentMessages(messages);

        // Attendance
        if (cid) {
          const attendance = await api.getAttendance(cid);
          const userAttendance = attendance.filter((record: any) => 
            record.records.some((r: any) => r.studentId === uid && (r.status === 'absent' || r.status === 'late'))
          );
          setStudentAttendance(userAttendance);
        }
      } catch (e) {
        console.error("Fetch student data failed:", e);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [user.classId, user.id, user.className]);

  const stats = [
    { label: 'دروسي', value: `${studentLessons.length} درس`, icon: <BookOpen />, color: 'bg-emerald-50 text-emerald-600' },
    { label: 'الامتحانات', value: `${studentExams.length} امتحان`, icon: <FileText />, color: 'bg-orange-50 text-orange-600' },
    { label: 'الغيابات', value: `${studentAttendance.filter(a => a.records.find((r: any) => r.studentId === user.id && r.status === 'absent')).length} غياب`, icon: <XCircle size={24} />, color: 'bg-red-50 text-red-600' },
    { label: 'الرسائل', value: `${studentMessages.length} رسالة`, icon: <MessageSquare />, color: 'bg-indigo-50 text-indigo-600' },
  ];

  return (
    <div className="space-y-4 lg:space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500 text-right" dir="rtl">
      <div className="bg-white p-4 lg:p-8 rounded-[32px] lg:rounded-[40px] border border-slate-100 card-shadow flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-4 lg:gap-6 w-full sm:w-auto">
           <div className="w-12 h-12 lg:w-16 lg:h-16 bg-emerald-600 text-white rounded-2xl lg:rounded-3xl flex items-center justify-center shadow-lg shrink-0">
              <CheckCircle2 size={24} className="lg:hidden" />
              <CheckCircle2 size={32} className="hidden lg:block" />
           </div>
           <div className="min-w-0">
              <h1 className="text-xl lg:text-2xl font-black text-slate-900 truncate">مرحبا بك، {user.name} 👋</h1>
              <div className="flex flex-wrap items-center gap-2 lg:gap-4 mt-1">
                <p className="text-slate-500 text-[10px] lg:text-sm whitespace-nowrap">القسم: <span className="font-bold text-emerald-600">{user.className || 'غير محدد'}</span></p>
                <div className="hidden sm:block w-1 h-1 rounded-full bg-slate-300"></div>
                <p className="text-[10px] lg:text-xs text-slate-400 whitespace-nowrap">رقم مسار: {user.massarId}</p>
                <div className="hidden sm:block w-1 h-1 rounded-full bg-slate-300"></div>
                <p className="text-[10px] lg:text-xs text-emerald-600 font-bold whitespace-nowrap">{globalSettings?.schoolName || 'الإعدادية المعتمدة'}</p>
              </div>
           </div>
        </div>
      </div>

      {/* Quick Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 lg:gap-6">
        {stats.map((stat, i) => (
          <div key={i} className="bg-white p-4 lg:p-6 rounded-2xl lg:rounded-[32px] card-shadow flex flex-col items-center text-center border border-slate-100">
            <div className={`p-3 lg:p-4 rounded-full mb-2 lg:mb-3 ${stat.color}`}>
              {React.isValidElement(stat.icon) ? React.cloneElement(stat.icon as any, { size: 20 }) : stat.icon}
            </div>
            <p className="text-slate-900 font-bold text-xs lg:text-sm">{stat.label}</p>
            <p className="text-slate-500 text-[10px] lg:text-xs">{stat.value}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 lg:gap-8">
        <div className="lg:col-span-2 space-y-4 lg:space-y-6">
          <div className="flex items-center justify-between">
            <h3 className="text-base lg:text-lg font-bold text-slate-800">آخر الدروس الملقاة</h3>
            <button 
              onClick={() => setCurrentPage('lessons')}
              className="text-emerald-600 text-[10px] lg:text-sm font-bold"
            >
              عرض جميع الدروس
            </button>
          </div>
          <div className="space-y-3 lg:space-y-4">
            {studentLessons.map((lesson: any, i: number) => (
              <div key={lesson.id} className="bg-white p-4 lg:p-5 rounded-xl lg:rounded-2xl border border-slate-100 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 group hover:border-emerald-200 transition-all">
                <div className="flex items-center gap-3 lg:gap-4">
                  <div className="w-10 h-10 lg:w-12 lg:h-12 rounded-xl bg-slate-50 flex items-center justify-center text-slate-400 group-hover:bg-emerald-50 group-hover:text-emerald-600 transition-all shrink-0">
                    <BookOpen size={20} className="lg:hidden" />
                    <BookOpen size={24} className="hidden lg:block" />
                  </div>
                  <div className="min-w-0">
                    <h4 className="font-bold text-slate-900 text-xs lg:text-sm truncate">{lesson.title}</h4>
                    <p className="text-[10px] lg:text-xs text-slate-400 mt-0.5 whitespace-nowrap">{lesson.subject} • {lesson.createdAt ? new Date(lesson.createdAt).toLocaleDateString('ar-MA') : '---'}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2 w-full sm:w-auto">
                   {lesson.type === 'ai_generated' && (
                     <button 
                       onClick={() => setViewingLesson(lesson)}
                       className="flex-1 sm:flex-none px-3 py-1.5 bg-indigo-50 text-indigo-700 rounded-lg text-[10px] lg:text-xs font-bold border border-indigo-100 hover:bg-indigo-600 hover:text-white transition-all flex items-center justify-center gap-1"
                     >
                       <Sparkles size={10} className="lg:hidden" />
                       <Sparkles size={12} className="hidden lg:block" />
                       <span>معاينة الدرس</span>
                     </button>
                   )}
                   {(lesson.fileUrl || lesson.pdfUrl) && (
                     <a 
                      href={lesson.fileUrl || lesson.pdfUrl} 
                      target="_blank" 
                      rel="noreferrer"
                      className="flex-1 sm:flex-none px-3 py-1.5 bg-emerald-50 text-emerald-700 rounded-lg text-[10px] lg:text-xs font-bold border border-emerald-100 hover:bg-emerald-600 hover:text-white transition-all text-center"
                     >
                       تحميل / معاينة
                     </a>
                   )}
                </div>
              </div>
            ))}
            {studentLessons.length === 0 && (
              <div className="text-center py-6 lg:py-10 bg-slate-50 rounded-2xl border border-dashed border-slate-200 text-slate-400 italic text-xs lg:text-sm">
                لا توجد دروس متاحة حالياً لقسمك
              </div>
            )}
          </div>

          <div className="flex items-center justify-between mt-6 lg:mt-8">
            <h3 className="text-base lg:text-lg font-bold text-slate-800">الامتحانات المبرمجة</h3>
            <button 
              onClick={() => setCurrentPage('exams')}
              className="text-emerald-600 text-[10px] lg:text-sm font-bold"
            >
              عرض جميع الامتحانات
            </button>
          </div>
          <div className="space-y-3 lg:space-y-4">
            {studentExams.map((exam: any, i: number) => (
              <div key={exam.id} className="bg-white p-4 lg:p-5 rounded-xl lg:rounded-2xl border border-slate-100 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 group hover:border-orange-200 transition-all">
                <div className="flex items-center gap-3 lg:gap-4">
                  <div className={`font-bold text-[10px] lg:text-xs px-2 lg:px-3 py-1.5 lg:py-2 rounded-lg lg:rounded-xl border shrink-0 ${
                    exam.type === 'quiz' ? 'bg-amber-50 text-amber-600 border-amber-100' : 'bg-orange-50 text-orange-600 border-orange-100'
                  }`}>
                    {exam.type === 'quiz' ? 'كويز (QCM)' : exam.date}
                  </div>
                  <div className="min-w-0">
                    <h4 className="font-bold text-slate-900 text-xs lg:text-sm truncate">{exam.title}</h4>
                    <p className="text-[10px] lg:text-xs text-slate-400 truncate">{exam.subject} {exam.type === 'quiz' ? '' : `• ${exam.date}`}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2 w-full sm:w-auto">
                  {exam.type === 'quiz' ? (
                    <div className="flex-1 sm:flex-none px-4 py-1.5 bg-slate-50 text-slate-500 rounded-lg text-[10px] lg:text-xs font-black border border-slate-100">
                      كويز للمراجعة
                    </div>
                  ) : (
                    (exam.fileUrl || exam.pdfUrl) && (
                      <a 
                        href={exam.fileUrl || exam.pdfUrl} 
                        target="_blank"
                        rel="noreferrer"
                        className="flex-1 sm:flex-none px-4 py-1.5 bg-emerald-50 text-emerald-700 rounded-lg text-[10px] lg:text-xs font-bold border border-emerald-100 hover:bg-emerald-600 hover:text-white transition-all text-center flex items-center justify-center gap-2"
                      >
                        <Download size={14} />
                        <span>تحميل / معاينة</span>
                      </a>
                    )
                  )}
                </div>
              </div>
            ))}
            {studentExams.length === 0 && (
              <div className="text-center py-6 lg:py-10 bg-slate-50 rounded-2xl border border-dashed border-slate-200 text-slate-400 italic text-xs lg:text-sm">
                لا توجد امتحانات مبرمجة حالياً
              </div>
            )}
          </div>

          <div className="flex items-center justify-between mt-6 lg:mt-8 h-8">
            <h3 className="text-base lg:text-lg font-bold text-slate-800">تتبع الغيابات والتأخرات</h3>
          </div>
          <div className="bg-white rounded-2xl lg:rounded-3xl border border-slate-100 overflow-hidden card-shadow">
             <div className="overflow-x-auto">
                <table className="w-full text-right min-w-[500px]">
                   <thead className="bg-slate-50 border-b border-slate-100">
                      <tr>
                         <th className="px-4 lg:px-6 py-3 lg:py-4 text-[10px] lg:text-xs font-black text-slate-400 uppercase whitespace-nowrap">اليوم</th>
                         <th className="px-4 lg:px-6 py-3 lg:py-4 text-[10px] lg:text-xs font-black text-slate-400 uppercase whitespace-nowrap">الحصة</th>
                         <th className="px-4 lg:px-6 py-3 lg:py-4 text-[10px] lg:text-xs font-black text-slate-400 uppercase whitespace-nowrap">الحالة</th>
                         <th className="px-4 lg:px-6 py-3 lg:py-4 text-[10px] lg:text-xs font-black text-slate-400 uppercase whitespace-nowrap">الأستاذ</th>
                      </tr>
                   </thead>
                   <tbody className="divide-y divide-slate-50">
                      {studentAttendance.map((record) => {
                        const myRecord = record.records.find((r: any) => r.studentId === user.id);
                        return (
                          <tr key={record.id} className="hover:bg-slate-50/50 transition-colors">
                             <td className="px-4 lg:px-6 py-3 lg:py-4">
                                <div className="text-xs lg:text-sm font-bold text-slate-800 whitespace-nowrap">{record.date}</div>
                             </td>
                             <td className="px-4 lg:px-6 py-3 lg:py-4">
                                <div className="text-[10px] lg:text-xs font-medium text-slate-500 whitespace-nowrap">
                                   {record.session === 'morning_1' ? 'الحصة 1 ص' : 
                                    record.session === 'morning_2' ? 'الحصة 2 ص' : 
                                    record.session === 'afternoon_1' ? 'الحصة 3 م' : 'الحصة 4 م'}
                                </div>
                             </td>
                             <td className="px-4 lg:px-6 py-3 lg:py-4">
                                {myRecord?.status === 'absent' ? (
                                  <span className="flex items-center gap-1.5 text-red-600 text-[10px] lg:text-xs font-black whitespace-nowrap">
                                     <XCircle size={14} />
                                     <span>غياب</span>
                                  </span>
                                ) : (
                                  <span className="flex items-center gap-1.5 text-amber-600 text-[10px] lg:text-xs font-black whitespace-nowrap">
                                     <AlertCircle size={14} />
                                     <span>تأخر</span>
                                  </span>
                                )}
                             </td>
                             <td className="px-4 lg:px-6 py-3 lg:py-4 text-[10px] lg:text-xs text-slate-400 whitespace-nowrap">
                                {record.teacherName}
                             </td>
                          </tr>
                        );
                      })}
                      {studentAttendance.length === 0 && (
                        <tr>
                           <td colSpan={4} className="px-4 lg:px-6 py-6 lg:py-10 text-center text-slate-300 text-[10px] lg:text-sm italic">
                               لا توجد سجلات غياب مسجلة لك حالياً
                           </td>
                        </tr>
                      )}
                   </tbody>
                </table>
             </div>
          </div>
        </div>

        <div className="space-y-4 lg:space-y-6">
          <h3 className="text-base lg:text-lg font-bold text-slate-800">آخر المستجدات</h3>
          <div className="bg-white rounded-[24px] lg:rounded-3xl border border-slate-100 overflow-hidden card-shadow">
            <div className="p-4 lg:p-6 space-y-4 lg:space-y-6">
              {studentNews.map((item: any) => (
                <NewsItem 
                  key={item.id} 
                  title={item.title} 
                  content={item.content}
                  time={item.createdAt ? new Date(item.createdAt).toLocaleDateString('ar-MA') : '---'} 
                  color="bg-blue-50 text-blue-500"
                  onClick={() => setViewingNews(item)}
                />
              ))}
              {studentNews.length === 0 && (
                <div className="text-center py-6 text-slate-300 text-[10px] lg:text-xs italic">لا توجد مستجدات</div>
              )}
            </div>
            <button 
              onClick={() => setCurrentPage('news')}
              className="w-full py-4 bg-slate-50 text-emerald-600 font-bold text-[10px] lg:text-xs border-t border-slate-50 hover:bg-slate-100 transition-all uppercase tracking-wider"
            >
              عرض جميع المستجدات
            </button>
          </div>

          <h3 className="text-base lg:text-lg font-bold text-slate-800">آخر الرسائل</h3>
          <div className="bg-white rounded-[24px] lg:rounded-3xl border border-slate-100 overflow-hidden card-shadow">
            <div className="p-4 lg:p-6 space-y-3 lg:space-y-4">
              {studentMessages.slice(0, 3).map((msg: any) => (
                <div key={msg.id} className="flex items-center gap-3 lg:gap-4">
                  <div className="w-8 h-8 lg:w-10 lg:h-10 rounded-full bg-slate-100 flex items-center justify-center font-bold text-slate-400 text-[10px] lg:text-xs shrink-0">
                    {msg.senderName?.charAt(0) || 'U'}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="font-bold text-slate-900 text-[11px] lg:text-sm truncate">{msg.senderName || 'مستخدم'}</h4>
                      <span className="text-[8px] lg:text-[10px] text-slate-400 shrink-0">{msg.createdAt ? new Date(msg.createdAt).toLocaleDateString('ar-MA') : '---'}</span>
                    </div>
                    <p className="text-[10px] lg:text-xs text-slate-500 truncate mt-0.5">{msg.content}</p>
                  </div>
                  {!msg.read && <div className="w-1.5 h-1.5 bg-blue-500 rounded-full shrink-0"></div>}
                </div>
              ))}
              {studentMessages.length === 0 && (
                <div className="text-center py-6 text-slate-300 text-[10px] lg:text-xs italic">لا توجد رسائل</div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* AI Lesson Viewer */}
      <AnimatePresence>
        {viewingLesson && (
          <div className="fixed inset-0 z-[110] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-0 lg:p-6 text-right" dir="rtl">
            <motion.div initial={{ y: '100%', opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: '100%', opacity: 0 }} className="bg-white rounded-none lg:rounded-[40px] w-full max-w-4xl h-full lg:max-h-[90vh] overflow-hidden flex flex-col shadow-2xl">
                <div className="p-4 lg:p-6 border-b border-slate-100 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                  <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2 lg:gap-4 w-full">
                      <h2 className="text-base lg:text-xl font-bold text-slate-800 truncate max-w-xs">{viewingLesson.title}</h2>
                      <div className="flex items-center gap-2 w-full sm:w-auto overflow-x-auto">
                        <button 
                          onClick={() => handleDownloadWord(viewingLesson)}
                          className="whitespace-nowrap flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-200 text-slate-700 rounded-lg text-[10px] lg:text-xs font-bold hover:bg-slate-50 transition-all shadow-sm"
                        >
                            <Download size={14} className="text-blue-600" />
                            <span>Word</span>
                        </button>
                        <button 
                          onClick={() => handlePrintPdf(viewingLesson)}
                          className="whitespace-nowrap flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-200 text-slate-700 rounded-lg text-[10px] lg:text-xs font-bold hover:bg-slate-50 transition-all shadow-sm"
                        >
                            <Printer size={14} className="text-slate-900" />
                            <span>PDF</span>
                        </button>
                      </div>
                  </div>
                  <button onClick={() => setViewingLesson(null)} className="absolute top-4 left-4 lg:static p-2 text-slate-400 hover:text-slate-600 font-bold flex items-center gap-1">
                    <span className="hidden lg:block">إغلاق</span>
                    <X size={24} />
                  </button>
                </div>
                <div className="flex-1 overflow-y-auto p-4 lg:p-12 bg-slate-50">
                  <div className="bg-white min-h-full rounded-2xl p-6 lg:p-12 shadow-sm border border-slate-100 markdown-body">
                      <div dangerouslySetInnerHTML={{ __html: viewingLesson.content }} />
                  </div>
                </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* News Viewer Modal */}
      <AnimatePresence>
        {viewingNews && (
          <div className="fixed inset-0 z-[110] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 lg:p-6 text-right" dir="rtl">
            <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }} className="bg-white rounded-3xl w-full max-w-2xl overflow-hidden flex flex-col shadow-2xl">
                <div className="p-6 border-b border-slate-100 flex items-center justify-between">
                   <h2 className="text-xl font-black text-slate-900">{viewingNews.title}</h2>
                   <button onClick={() => setViewingNews(null)} className="p-2 text-slate-400 hover:text-slate-600">
                      <X size={24} />
                   </button>
                </div>
                <div className="p-8 overflow-y-auto max-h-[70vh]">
                   <p className="text-slate-400 text-xs mb-4">{viewingNews.createdAt ? new Date(viewingNews.createdAt).toLocaleString('ar-MA') : '---'}</p>
                   <div className="text-slate-700 leading-relaxed whitespace-pre-wrap font-medium">
                      {viewingNews.content}
                   </div>
                </div>
                <div className="p-4 bg-slate-50 border-t border-slate-100 text-center">
                   <button onClick={() => setViewingNews(null)} className="px-8 py-2 bg-emerald-600 text-white rounded-xl font-bold">حسنا واصل</button>
                </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

function NewsItem({ title, content, time, color, onClick }: any) {
  return (
    <div className="flex gap-4 cursor-pointer group" onClick={onClick}>
      <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${color} group-hover:scale-110 transition-transform`}>
        <Bell size={18} />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-[10px] text-slate-400 font-medium">{time}</p>
        <h5 className="text-xs font-bold text-slate-900 leading-snug group-hover:text-emerald-600 transition-colors">{title}</h5>
        {content && (
          <p className="text-[10px] text-slate-500 line-clamp-1 mt-1 font-medium">{content}</p>
        )}
      </div>
    </div>
  );
}
