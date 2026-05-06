import React, { useState, useEffect } from 'react';
import { AIExamGenerator } from './AIExamGenerator';
import { Plus, Trash2, Edit, FileText, Download, Upload, User, Clock, BookOpen, CheckSquare, ListTodo, ChevronRight, ChevronLeft, HelpCircle, Sparkles, Printer } from 'lucide-react';
import { motion } from 'motion/react';
import { api } from '../services/api';
import { QuizQuestion, Exam, QuizResult } from '../types';

export function ExamManager({ user }: any) {
  const [isAdding, setIsAdding] = useState(false);
  const [showAIGenerator, setShowAIGenerator] = useState(false);
  const [initialStudioMode, setInitialStudioMode] = useState<'exam' | 'infographic'>('exam');
  const [viewingAIExam, setViewingAIExam] = useState<any>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [editingExam, setEditingExam] = useState<any>(null);
  const [activeTab, setActiveTab] = useState<'exams' | 'submissions'>('exams');
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadStatus, setUploadStatus] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [teacherClasses, setTeacherClasses] = useState<any[]>([]);
  const [examsList, setExamsList] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  
  // Quiz creation state
  const [examType, setExamType] = useState<'file' | 'quiz'>('file');
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  
  // Student taking quiz state
  const [takingQuiz, setTakingQuiz] = useState<Exam | null>(null);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [answers, setAnswers] = useState<number[]>([]);
  const [quizFinished, setQuizFinished] = useState(false);
  const [quizScore, setQuizScore] = useState(0);

  // Submissions (Results) state
  const [submissions, setSubmissions] = useState<QuizResult[]>([]);
  const [submittingQuiz, setSubmittingQuiz] = useState(false);

  useEffect(() => {
    fetchTeacherClasses();
  }, [user.id]);

  const fetchExams = async () => {
    setLoading(true);
    try {
      const allExams = await api.getExams();
      let filtered = [];
      const currentUser = JSON.parse(localStorage.getItem('currentUser') || '{}');
      const adminId = user.adminId || currentUser.adminId || currentUser.id;

      if (user.role === 'admin') {
        filtered = allExams.filter((e: any) => e.adminId === user.id);
      } else if (user.role === 'teacher') {
        filtered = allExams.filter((e: any) => e.teacherId === user.id);
      } else {
        filtered = allExams.filter((e: any) => e.classId === user.classId);
      }
      setExamsList(filtered);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const fetchSubmissions = async () => {
    try {
      const allSubmissions = await api.getQuizResults();
      let filtered = [];
      const currentUser = JSON.parse(localStorage.getItem('currentUser') || '{}');
      const sid = user.id || currentUser.id;

      if (user.role === 'admin') {
        filtered = allSubmissions.filter((s: any) => s.adminId === user.id);
      } else if (user.role === 'teacher') {
        filtered = allSubmissions.filter((s: any) => s.teacherId === user.id);
      } else {
        filtered = allSubmissions.filter((s: any) => s.studentId === sid);
      }
      setSubmissions(filtered);
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    fetchExams();
    fetchSubmissions();
  }, [user.id, user.role, user.classId]);

  const fetchTeacherClasses = async () => {
    if (!user?.id) return;
    try {
      const teacherData = await api.getUsers('teacher');
      const myTeacher = teacherData.find((t: any) => t.id === user.id);
      if (myTeacher) {
        const rawAssigned = myTeacher.assignedClasses || [];
        const assignedClassIds = Array.isArray(rawAssigned) ? rawAssigned : (typeof rawAssigned === 'string' ? JSON.parse(rawAssigned || '[]') : []);
        const allClasses = await api.getClasses(user.adminId);
        setTeacherClasses(allClasses.filter((c: any) => assignedClassIds.includes(c.id)));
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleAddExam = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    try {
      setUploading(true);
      await api.createExam({
        type: examType,
        title: f.get('title'),
        subject: f.get('subject'),
        date: f.get('date'),
        classId: f.get('classId'),
        teacherId: user.id,
        adminId: user.adminId || '',
        createdAt: new Date().toISOString(),
        pdfUrl: f.get('pdfUrl') || '#',
        questions: examType === 'quiz' ? questions : []
      });
      setIsAdding(false);
      setQuestions([]);
      setExamType('file');
      fetchExams();
    } catch (err) {
      alert("Error adding exam");
    } finally {
      setUploading(false);
    }
  };

  const handleAddQuestion = () => {
    const newQuestion: QuizQuestion = {
      id: Date.now().toString(),
      text: '',
      options: ['', '', '', ''],
      correctAnswer: 0
    };
    setQuestions([...questions, newQuestion]);
  };

  const updateQuestion = (index: number, field: string, value: any) => {
    const newQuestions = [...questions];
    if (field === 'text') newQuestions[index].text = value;
    if (field === 'correctAnswer') newQuestions[index].correctAnswer = parseInt(value);
    setQuestions(newQuestions);
  };

  const updateOption = (qIndex: number, oIndex: number, value: string) => {
    const newQuestions = [...questions];
    newQuestions[qIndex].options[oIndex] = value;
    setQuestions(newQuestions);
  };

  const startQuiz = (exam: Exam) => {
    setTakingQuiz(exam);
    setCurrentQuestionIndex(0);
    setAnswers(new Array(exam.questions?.length || 0).fill(-1));
    setQuizFinished(false);
    setQuizScore(0);
  };

  const submitQuiz = async () => {
    if (!takingQuiz || submittingQuiz) return;
    
    setSubmittingQuiz(true);
    let score = 0;
    takingQuiz.questions?.forEach((q, idx) => {
      if (answers[idx] === q.correctAnswer) score++;
    });

    const currentUser = JSON.parse(localStorage.getItem('currentUser') || '{}');
    const result: QuizResult = {
      examId: takingQuiz.id || '',
      studentId: user.id || currentUser.id,
      studentName: user.name || currentUser.name,
      teacherId: takingQuiz.teacherId || '',
      classId: takingQuiz.classId || '',
      adminId: user.adminId || currentUser.adminId || '',
      score,
      totalQuestions: takingQuiz.questions?.length || 0,
      answers,
      submittedAt: new Date().toISOString()
    };

    try {
      setQuizScore(score);
      setQuizFinished(true);
      await api.createQuizResult(result);
      fetchSubmissions();
    } catch (err) {
      console.error("Quiz submission error:", err);
      alert("خطأ في إرسال النتيجة");
    } finally {
      setSubmittingQuiz(false);
    }
  };

  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [showConfirmDelete, setShowConfirmDelete] = useState<any>(null);

  const handleDeleteExam = async (exam: any) => {
    if (!exam?.id || deletingId) return;
    try {
      setDeletingId(exam.id);
      await api.deleteExam(exam.id);
      setShowConfirmDelete(null);
      fetchExams();
    } catch (err: any) {
      alert("خطأ في الحذف");
    } finally {
      setDeletingId(null);
    }
  };

  const handleEditExam = (e: React.MouseEvent, exam: any) => {
    e.preventDefault();
    e.stopPropagation();
    setEditingExam(exam);
    setExamType(exam.type || 'file');
    setQuestions(exam.questions || []);
    setIsEditing(true);
  };

  const handleUpdateExam = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!editingExam) return;

    const f = new FormData(e.currentTarget);
    try {
      setUploading(true);
      const updates: any = {
        title: f.get('title'),
        subject: f.get('subject'),
        date: f.get('date'),
        classId: f.get('classId'),
        updatedAt: new Date().toISOString(),
        questions: examType === 'quiz' ? questions : []
      };

      const pdfUrl = f.get('pdfUrl');
      if (pdfUrl) {
        updates.pdfUrl = pdfUrl;
      }

      await api.updateExam(editingExam.id, updates);
      
      setIsEditing(false);
      setEditingExam(null);
      setQuestions([]);
      fetchExams();
    } catch (err) {
      alert("Error updating exam");
    } finally {
      setUploading(false);
    }
  };

  const handlePrintPdf = (exam: any) => {
    if (!exam?.content) return;
    const printWindow = window.open('', '_blank');
    if (!printWindow) return;

    const isRTL = ['اللغة العربية', 'التربية الإسلامية', 'الاجتماعيات'].includes(exam.subject);

    printWindow.document.write(`
      <html>
        <head>
          <title>${exam.title}</title>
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
            th, td { border: 1px solid #e2e8f0; padding: 12px; text-align: ${isRTL ? 'right' : 'left'}; }
            h1, h2, h3 { color: #0f172a; border-bottom: 2px solid #f1f5f9; padding-bottom: 8px; }
            .markdown-body { line-height: 1.8; font-size: 15px; }
            @media print {
              body { padding: 0px; }
              @page { margin: 1.5cm; }
            }
          </style>
        </head>
        <body dir="${isRTL ? 'rtl' : 'ltr'}">
          <div class="paper markdown-body">
            ${exam.content}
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

  const handleDownloadWord = (exam: any) => {
    if (!exam?.content) return;
    const isRTL = ['اللغة العربية', 'التربية الإسلامية', 'الاجتماعيات'].includes(exam.subject);
    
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
      <body class="${isRTL ? 'rtl' : 'ltr'}">
    `;
    const footer = "</body></html>";
    const sourceHTML = header + exam.content + footer;

    const blob = new Blob(['\ufeff', sourceHTML], {
      type: 'application/msword'
    });
    
    const fileName = `الامتحان-${exam.title}.doc`;
    const url = URL.createObjectURL(blob);
    const link = document.body.appendChild(Object.assign(document.createElement("a"), {
      href: url,
      download: fileName
    }));
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6" dir="rtl">
      <div className="bg-white p-6 rounded-3xl card-shadow border border-slate-100 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <div className="p-3 bg-emerald-50 text-emerald-600 rounded-2xl">
            <FileText size={24} />
          </div>
          <div>
            <h2 className="text-xl font-bold text-slate-800">إدارة الامتحانات</h2>
            <p className="text-sm text-slate-500">مجموع الامتحانات: {examsList.length}</p>
          </div>
        </div>
        {user.role !== 'student' && (
          <div className="flex items-center gap-2">
            <button 
              onClick={() => { setInitialStudioMode('infographic'); setShowAIGenerator(true); }}
              className="bg-emerald-50 text-emerald-600 border border-emerald-100 px-6 py-3 rounded-xl font-bold flex items-center gap-2 hover:bg-emerald-100 transition-all shadow-sm"
            >
              <Sparkles size={18} className="text-emerald-500" />
              <span>توليد إنفوجرافيك</span>
            </button>
            <button 
              onClick={() => { setInitialStudioMode('exam'); setShowAIGenerator(true); }}
              className="bg-indigo-600 text-white px-6 py-3 rounded-xl font-bold flex items-center gap-2 hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-500/20"
            >
              <FileText size={18} />
              <span>إنتاج امتحان (AI)</span>
            </button>
            <button 
              onClick={() => setIsAdding(true)}
              className="bg-emerald-600 text-white px-6 py-3 rounded-xl font-bold flex items-center gap-2 hover:bg-emerald-700 transition-all shadow-lg shadow-emerald-500/20"
            >
              <Plus size={20} />
              <span>إضافة امتحان جديد</span>
            </button>
          </div>
        )}
      </div>

      <div className="bg-white rounded-3xl card-shadow border border-slate-100 overflow-hidden">
        <div className="flex border-b border-slate-100">
          <button onClick={() => setActiveTab('exams')} className={`flex-1 py-4 text-sm font-bold transition-all ${activeTab === 'exams' ? 'text-emerald-600 border-b-2 border-emerald-600 bg-emerald-50/20' : 'text-slate-400'}`}>قائمة الامتحانات</button>
          <button onClick={() => setActiveTab('submissions')} className={`flex-1 py-4 text-sm font-bold transition-all flex items-center justify-center gap-2 ${activeTab === 'submissions' ? 'text-emerald-600 border-b-2 border-emerald-600 bg-emerald-50/20' : 'text-slate-400'}`}>
            <span>الإجابات المستلمة</span>
            {submissions.length > 0 && (
              <span className="px-2 py-0.5 bg-red-500 text-white text-[10px] rounded-full">
                {submissions.length}
              </span>
            )}
          </button>
        </div>

        {activeTab === 'exams' ? (
          <div className="overflow-x-auto no-scrollbar">
            <table className="w-full text-right min-w-[900px]">
              <thead className="bg-slate-50 text-slate-400 text-[10px] uppercase tracking-widest font-bold">
                <tr>
                  <th className="px-6 py-4 text-right">الامتحان</th>
                  <th className="px-6 py-4 text-right">النوع</th>
                  <th className="px-6 py-4 text-right">المادة</th>
                  <th className="px-6 py-4 text-right">القسم</th>
                  <th className="px-6 py-4 text-right">التاريخ</th>
                  <th className="px-6 py-4 text-right">خيارات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {examsList.map((exam: any, idx: number) => (
                  <tr key={`${exam.id}-${idx}`} className="hover:bg-slate-50 transition-colors">
                    <td className="px-6 py-4 font-bold text-slate-900">{exam.title}</td>
                    <td className="px-6 py-4">
                      <span className={`px-3 py-1 rounded-full text-[10px] font-bold ${
                        exam.type === 'quiz' ? 'bg-amber-50 text-amber-600' : 
                        exam.type === 'ai_generated' ? 'bg-indigo-50 text-indigo-600' :
                        'bg-blue-50 text-blue-600'
                      }`}>
                        {exam.type === 'quiz' ? 'كويز (QCM)' : 
                         exam.type === 'ai_generated' ? 'ذكاء اصطناعي' :
                         'امتحان عادي'}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <span className="px-3 py-1 bg-emerald-50 text-emerald-600 rounded-full text-[10px] font-bold">{exam.subject}</span>
                    </td>
                    <td className="px-6 py-4">
                       <span className="text-xs font-bold text-slate-600 bg-slate-100 px-2 py-1 rounded-lg">
                          {teacherClasses.find(c => c.id === exam.classId)?.name || 'القسم'}
                       </span>
                    </td>
                    <td className="px-6 py-4 text-xs text-slate-500">{exam.date}</td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2">
                         {exam.type === 'ai_generated' && (
                           <button 
                             onClick={() => setViewingAIExam(exam)}
                             className="flex items-center gap-1 px-3 py-1 bg-indigo-50 text-indigo-600 rounded-lg text-xs font-bold hover:bg-indigo-100"
                           >
                              <Sparkles size={14} />
                              <span>عرض المحتوى</span>
                           </button>
                         )}
                         {user.role === 'student' && exam.type === 'quiz' && (
                           <button 
                             onClick={() => startQuiz(exam)}
                             className="flex items-center gap-1 px-4 py-2 bg-emerald-600 text-white rounded-xl text-xs font-bold hover:bg-emerald-700 shadow-lg shadow-emerald-500/20 transition-all"
                           >
                              <ListTodo size={14} />
                              <span>ابدأ الكويز</span>
                           </button>
                         )}
                         {user.role !== 'student' && (
                            <div className="flex items-center gap-1">
                              <button 
                                type="button"
                                onClick={(e) => handleEditExam(e, exam)} 
                                className="p-2 text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-lg transition-all"
                                title="تعديل الامتحان"
                              >
                                <Edit size={16} />
                              </button>
                              <button 
                                type="button"
                                disabled={deletingId === exam.id}
                                onClick={() => setShowConfirmDelete(exam)} 
                                className={`p-2 rounded-lg transition-all ${
                                  deletingId === exam.id 
                                    ? 'bg-slate-100 text-slate-300' 
                                    : 'text-slate-400 hover:text-red-500 hover:bg-red-50'
                                }`}
                                title="حذف الامتحان"
                              >
                                {deletingId === exam.id ? (
                                  <div className="w-4 h-4 border-2 border-slate-300 border-t-red-500 rounded-full animate-spin" />
                                ) : (
                                  <Trash2 size={16} />
                                )}
                              </button>
                            </div>
                         )}
                      </div>
                    </td>
                  </tr>
                ))}
                {!loading && examsList.length === 0 && (
                  <tr>
                    <td colSpan={6} className="p-20 text-center text-slate-400 font-bold">لا يوجد امتحانات حالياً</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="overflow-x-auto no-scrollbar">
             <table className="w-full text-right min-w-[800px]">
                <thead className="bg-slate-50 text-slate-400 text-[10px] uppercase tracking-widest font-bold">
                  <tr>
                    <th className="px-6 py-4 text-right">التلميذ</th>
                    <th className="px-6 py-4 text-right">الامتحان</th>
                    <th className="px-6 py-4 text-right">التنقيط</th>
                    <th className="px-6 py-4 text-right">التاريخ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {submissions.map((sub: any, idx: number) => (
                    <tr key={`${sub.id}-${idx}`} className="hover:bg-slate-50">
                      <td className="px-6 py-4">
                        <div className="font-bold text-slate-900">{sub.studentName}</div>
                      </td>
                      <td className="px-6 py-4 text-sm text-slate-600">
                        {examsList.find(e => e.id === sub.examId)?.title || 'امتحان محذوف'}
                      </td>
                      <td className="px-6 py-4">
                         <span className={`font-bold ${sub.score / sub.totalQuestions >= 0.5 ? 'text-emerald-600' : 'text-red-600'}`}>
                           {sub.score} / {sub.totalQuestions}
                         </span>
                      </td>
                      <td className="px-6 py-4 text-xs text-slate-400">
                        {new Date(sub.submittedAt).toLocaleString('ar-DZ')}
                      </td>
                    </tr>
                  ))}
                  {submissions.length === 0 && (
                    <tr>
                      <td colSpan={4} className="p-20 text-center text-slate-400 italic">لا توجد إجابات بعد</td>
                    </tr>
                  )}
                </tbody>
             </table>
          </div>
        )}
      </div>

      {(isAdding || isEditing) && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-6 bg-slate-900/40 backdrop-blur-sm overflow-y-auto">
          <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="bg-white rounded-[32px] w-full max-w-2xl p-8 card-shadow shadow-2xl my-auto">
            <h2 className="text-2xl font-bold text-slate-900 mb-8 font-display">{isEditing ? 'تعديل الامتحان' : 'نشر امتحان جديد'}</h2>
            <form className="space-y-6" onSubmit={isEditing ? handleUpdateExam : handleAddExam}>
              <div className="grid grid-cols-2 gap-4">
                <div className="col-span-2">
                  <input required name="title" defaultValue={editingExam?.title} placeholder="عنوان الامتحان" className="w-full px-5 py-4 rounded-2xl bg-slate-50 border-none outline-none focus:ring-2 focus:ring-emerald-500 text-sm font-medium" />
                </div>
                <select required name="classId" defaultValue={editingExam?.classId} className="w-full px-5 py-4 rounded-2xl bg-slate-50 border-none outline-none focus:ring-2 focus:ring-emerald-500 text-sm font-medium">
                   <option value="">اختر القسم...</option>
                   {teacherClasses.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
                <input required name="subject" defaultValue={editingExam?.subject || user.subject || ''} placeholder="المادة" className="w-full px-5 py-4 rounded-2xl bg-slate-50 border-none outline-none focus:ring-2 focus:ring-emerald-500 text-sm font-medium" />
                <div className="col-span-2 flex bg-slate-100 p-1 rounded-xl">
                   <button type="button" onClick={() => setExamType('file')} className={`flex-1 py-3 text-xs font-bold rounded-lg transition-all ${examType === 'file' ? 'bg-white shadow text-emerald-600' : 'text-slate-500'}`}>امتحان عادي</button>
                   <button type="button" onClick={() => setExamType('quiz')} className={`flex-1 py-3 text-xs font-bold rounded-lg transition-all ${examType === 'quiz' ? 'bg-white shadow text-emerald-600' : 'text-slate-500'}`}>كويز (QCM)</button>
                </div>
                <input required name="date" type="date" defaultValue={editingExam?.date} className="col-span-2 w-full px-5 py-4 rounded-2xl bg-slate-50 border-none outline-none focus:ring-2 focus:ring-emerald-500 text-sm font-medium text-right" />
              </div>

              {examType === 'file' && (
                <div className="space-y-6">
                  <div className="flex flex-col gap-2">
                    <label className="text-xs font-bold text-slate-500 px-2">رابط الامتحان (PDF أو صورة)</label>
                    <input 
                      name="pdfUrl" 
                      defaultValue={editingExam?.pdfUrl}
                      placeholder="أدخل رابط الملف المرفوع..." 
                      className="w-full px-5 py-4 rounded-2xl bg-emerald-50/30 border-2 border-emerald-100 outline-none focus:ring-2 focus:ring-emerald-500 text-sm font-medium" 
                    />
                  </div>
                </div>
              )}

              {examType === 'quiz' && (
                <div className="space-y-4 max-h-[300px] overflow-y-auto pr-2 custom-scrollbar">
                  <div className="flex items-center justify-between">
                    <h3 className="font-bold text-slate-800 text-sm">أسئلة الكويز ({questions.length})</h3>
                    <button type="button" onClick={handleAddQuestion} className="text-xs text-emerald-600 font-bold hover:underline">+ إضافة سؤال</button>
                  </div>
                  {questions.map((q, idx) => (
                    <div key={`${q.id}-${idx}`} className="p-4 bg-slate-50 rounded-2xl space-y-3 relative group">
                       <button type="button" onClick={() => setQuestions(questions.filter((_, i) => i !== idx))} className="absolute top-2 left-2 text-slate-300 hover:text-red-500 transition-colors opacity-0 group-hover:opacity-100"><Trash2 size={14}/></button>
                       <input required placeholder={`السؤال ${idx + 1}`} value={q.text || ''} onChange={(e) => updateQuestion(idx, 'text', e.target.value)} className="w-full bg-white px-4 py-2 rounded-lg border-none text-sm outline-none" />
                       <div className="grid grid-cols-2 gap-2">
                          {q.options.map((opt, oIdx) => (
                            <div key={oIdx} className="flex items-center gap-2 bg-white px-3 py-1 rounded-lg">
                               <input type="radio" checked={q.correctAnswer === oIdx} onChange={() => updateQuestion(idx, 'correctAnswer', oIdx)} />
                               <input required value={opt || ''} onChange={(e) => updateOption(idx, oIdx, e.target.value)} placeholder={`خيار ${oIdx + 1}`} className="flex-1 bg-transparent border-none text-xs outline-none" />
                            </div>
                          ))}
                       </div>
                    </div>
                  ))}
                  {questions.length === 0 && (
                    <div className="text-center py-6 border-2 border-dashed border-slate-100 rounded-2xl text-slate-300 text-xs italic">أضف بعض الأسئلة لهذا الكويز</div>
                  )}
                </div>
              )}

              <div className="flex gap-4 pt-4">
                <button type="button" disabled={uploading} onClick={() => { setIsAdding(false); setIsEditing(false); setEditingExam(null); }} className="flex-1 py-4 font-bold text-slate-400">إلغاء</button>
                <button type="submit" disabled={uploading || (examType === 'quiz' && questions.length === 0)} className="flex-1 py-4 bg-emerald-600 text-white rounded-2xl font-bold shadow-lg shadow-emerald-500/20 disabled:opacity-50">
                  {uploading ? 'جاري الحفظ...' : (isEditing ? 'تحديث الامتحان' : 'نشر الامتحان')}
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}

      {/* Quiz Modal for Students */}
      {takingQuiz && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-6 bg-slate-900/60 backdrop-blur-md">
           <motion.div initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="bg-white rounded-[40px] w-full max-w-2xl p-10 card-shadow">
              {!quizFinished ? (
                <>
                  <div className="flex items-center justify-between mb-8">
                     <div>
                        <h2 className="text-2xl font-bold text-slate-900">{takingQuiz.title}</h2>
                        <p className="text-sm text-slate-500 font-bold">{takingQuiz.subject}</p>
                     </div>
                     <div className="px-4 py-2 bg-emerald-50 rounded-2xl text-emerald-600 font-bold text-xs ring-4 ring-emerald-50/50 flex items-center gap-2">
                        <HelpCircle size={16} />
                        <span>سؤال {currentQuestionIndex + 1} من {takingQuiz.questions?.length}</span>
                     </div>
                  </div>

                  <div className="space-y-8">
                     <div className="p-8 bg-slate-50 rounded-[32px]">
                        <h3 className="text-xl font-bold text-slate-800 leading-relaxed text-center">
                          {takingQuiz.questions?.[currentQuestionIndex].text}
                        </h3>
                     </div>

                     <div className="grid grid-cols-1 gap-4">
                        {takingQuiz.questions?.[currentQuestionIndex].options.map((opt, idx) => (
                           <button 
                             key={idx}
                             onClick={() => {
                               const next = [...answers];
                               next[currentQuestionIndex] = idx;
                               setAnswers(next);
                             }}
                             className={`p-6 rounded-[24px] text-right font-bold transition-all border-2 flex items-center justify-between gap-4 ${
                               answers[currentQuestionIndex] === idx 
                                 ? 'bg-emerald-600 border-emerald-600 text-white shadow-xl shadow-emerald-600/30' 
                                 : 'bg-white border-slate-100 text-slate-700 hover:border-emerald-200'
                             }`}
                           >
                              <span className="flex-1">{opt}</span>
                              <div className={`w-8 h-8 rounded-full border-2 flex items-center justify-center font-mono text-xs ${
                                answers[currentQuestionIndex] === idx ? 'border-white/40 bg-white/20' : 'border-slate-100 bg-slate-50 text-slate-400'
                              }`}>
                                {String.fromCharCode(65 + idx)}
                              </div>
                           </button>
                        ))}
                     </div>

                     <div className="flex items-center justify-between pt-6">
                        <button 
                          disabled={currentQuestionIndex === 0}
                          onClick={() => setCurrentQuestionIndex(v => v - 1)}
                          className="flex items-center gap-2 text-slate-400 font-bold hover:text-slate-600 disabled:opacity-0"
                        >
                           <ChevronRight size={20} />
                           <span>السابق</span>
                        </button>
                        
                        {currentQuestionIndex === (takingQuiz.questions?.length || 0) - 1 ? (
                          <button 
                             onClick={submitQuiz}
                             disabled={answers.includes(-1) || submittingQuiz}
                             className="px-12 py-4 bg-emerald-600 text-white rounded-2xl font-bold hover:bg-emerald-700 transition-all shadow-xl shadow-emerald-500/20 disabled:opacity-50 flex items-center justify-center gap-2"
                          >
                             {submittingQuiz ? (
                                <>
                                  <div className="w-4 h-4 border-2 border-white/20 border-t-white rounded-full animate-spin" />
                                  <span>جاري الإرسال...</span>
                                </>
                             ) : 'إنهاء وإرسال'}
                          </button>
                        ) : (
                          <button 
                             onClick={() => setCurrentQuestionIndex(v => v + 1)}
                             className="flex items-center gap-2 bg-slate-900 text-white px-8 py-4 rounded-2xl font-bold hover:bg-slate-800 shadow-xl shadow-slate-900/10"
                          >
                             <span>التالي</span>
                             <ChevronLeft size={20} />
                          </button>
                        )}
                     </div>
                  </div>
                </>
              ) : (
                <div className="text-center py-10 space-y-6">
                   <div className="w-24 h-24 bg-emerald-50 text-emerald-500 rounded-full flex items-center justify-center mx-auto mb-6 scale-125">
                      <CheckSquare size={48} />
                   </div>
                   <div>
                      <h2 className="text-3xl font-black text-slate-900 mb-2">ممتاز! تم إكمال المهمة</h2>
                      <p className="text-slate-500 font-medium">تم إرسال إجاباتك بنجاح للأستاذ للتقييم.</p>
                   </div>
                   
                   <div className="bg-slate-50 rounded-[32px] p-8 flex items-center justify-around divide-x divide-x-reverse divide-slate-200">
                      <div>
                         <div className="text-[10px] uppercase tracking-wider font-black text-slate-400 mb-1">النتيجة النهائية</div>
                         <div className="text-4xl font-black text-emerald-600">{quizScore} / {takingQuiz.questions?.length}</div>
                      </div>
                      <div className="pr-12">
                         <div className="text-[10px] uppercase tracking-wider font-black text-slate-400 mb-1">النسبة المئوية</div>
                         <div className="text-4xl font-black text-slate-800">
                            {Math.round((quizScore / (takingQuiz.questions?.length || 1)) * 100)}%
                         </div>
                      </div>
                   </div>

                   <button 
                     onClick={() => {
                       setTakingQuiz(null);
                       setQuizFinished(false);
                     }}
                     className="w-full py-5 bg-slate-900 text-white rounded-2xl font-bold hover:bg-slate-800 transition-all shadow-2xl shadow-slate-900/20"
                   >
                     العودة للرئيسية
                   </button>
                </div>
              )}
           </motion.div>
        </div>
      )}

      {showAIGenerator && (
        <AIExamGenerator 
          user={user} 
          onClose={() => setShowAIGenerator(false)} 
          initialMode={initialStudioMode}
        />
      )}

      {viewingAIExam && (
        <div className="fixed inset-0 z-[110] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-6">
           <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="bg-white rounded-[40px] w-full max-w-4xl max-h-[90vh] overflow-hidden flex flex-col shadow-2xl">
              <div className="p-6 border-b border-slate-100 flex items-center justify-between">
                 <div className="flex items-center gap-4">
                    <h2 className="text-xl font-bold text-slate-800">{viewingAIExam.title}</h2>
                    <div className="flex items-center gap-2 pr-4 border-r border-slate-100">
                       <button 
                         onClick={() => handleDownloadWord(viewingAIExam)}
                         className="flex items-center gap-1 px-3 py-1.5 bg-white border border-slate-200 text-slate-700 rounded-lg text-xs font-bold hover:bg-slate-50 transition-all shadow-sm"
                       >
                          <Download size={14} className="text-blue-600" />
                          <span>تنزيل Word</span>
                       </button>
                       <button 
                         onClick={() => handlePrintPdf(viewingAIExam)}
                         className="flex items-center gap-1 px-3 py-1.5 bg-white border border-slate-200 text-slate-700 rounded-lg text-xs font-bold hover:bg-slate-50 transition-all shadow-sm"
                       >
                          <Printer size={14} className="text-slate-900" />
                          <span>طباعة PDF</span>
                       </button>
                    </div>
                 </div>
                 <button onClick={() => setViewingAIExam(null)} className="p-2 text-slate-400 hover:text-slate-600 font-bold">إغلاق</button>
              </div>
              <div className="flex-1 overflow-y-auto p-10 bg-slate-50/50">
                 <div 
                   className="bg-white p-12 rounded-[32px] border border-slate-100 card-shadow prose prose-slate max-w-none prose-img:rounded-3xl prose-headings:font-display prose-headings:font-bold prose-p:leading-relaxed"
                   dangerouslySetInnerHTML={{ __html: viewingAIExam.content }} 
                   dir={['اللغة العربية', 'التربية الإسلامية', 'الاجتماعيات'].includes(viewingAIExam.subject) ? 'rtl' : 'ltr'}
                 />
              </div>
           </motion.div>
        </div>
      )}

      {showConfirmDelete && (
        <div className="fixed inset-0 z-[120] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-6">
           <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="bg-white rounded-[32px] w-full max-w-sm p-8 text-center shadow-2xl">
              <div className="w-16 h-16 bg-red-50 text-red-500 rounded-full flex items-center justify-center mx-auto mb-6">
                 <Trash2 size={32} />
              </div>
              <h3 className="text-xl font-bold text-slate-900 mb-2">تأكيد الحذف</h3>
              <p className="text-slate-500 mb-8 font-medium">هل أنت متأكد من حذف هذا الامتحان؟ لا يمكن التراجع عن هذا العمل.</p>
              <div className="flex gap-4">
                 <button onClick={() => setShowConfirmDelete(null)} className="flex-1 py-4 font-bold text-slate-400">إلغاء</button>
                 <button 
                   onClick={() => handleDeleteExam(showConfirmDelete)}
                   className="flex-1 py-4 bg-red-600 text-white rounded-2xl font-bold shadow-lg shadow-red-500/20"
                 >
                   حذف الآن
                 </button>
              </div>
           </motion.div>
        </div>
      )}
    </div>
  );
}
