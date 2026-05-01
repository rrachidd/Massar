import React, { useState, useEffect } from 'react';
import { Plus, Trash2, FileText, Download, Upload, User, Clock, BookOpen, CheckSquare, ListTodo, ChevronRight, ChevronLeft, HelpCircle } from 'lucide-react';
import { motion } from 'motion/react';
import { db, storage, handleFirestoreError, OperationType } from '../lib/firebase';
import { 
  collection, query, where, orderBy, onSnapshot, 
  addDoc, deleteDoc, doc, getDocs, serverTimestamp 
} from 'firebase/firestore';
import { ref, uploadBytesResumable, getDownloadURL } from 'firebase/storage';
import { QuizQuestion, Exam, QuizResult } from '../types';

export function ExamManager({ user }: any) {
  const [isAdding, setIsAdding] = useState(false);
  const [activeTab, setActiveTab] = useState<'exams' | 'submissions'>('exams');
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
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

  useEffect(() => {
    fetchTeacherClasses();
  }, [user.id]);

  useEffect(() => {
    if (!user?.id) return;
    let q;
    if (user.role === 'admin') {
      q = query(collection(db, 'exams'), orderBy('createdAt', 'desc'));
    } else if (user.role === 'teacher') {
      q = query(collection(db, 'exams'), where('teacherId', '==', user.id), orderBy('createdAt', 'desc'));
    } else {
      if (!user.classId) return;
      q = query(collection(db, 'exams'), where('classId', '==', user.classId), orderBy('createdAt', 'desc'));
    }

    const unsubscribe = onSnapshot(q, (snap) => {
      setExamsList(snap.docs.map(d => ({ id: d.id, ...d.data() })));
      setLoading(false);
    }, (err) => {
      handleFirestoreError(err, OperationType.GET, 'exams');
    });

    return () => unsubscribe();
  }, [user.id, user.classId]);

  useEffect(() => {
    if (!user?.id || user.role === 'student' || activeTab !== 'submissions') return;
    
    // Fetch submissions for teacher's exams
    const q = query(collection(db, 'quiz_results'), orderBy('submittedAt', 'desc'));
    
    const unsubscribe = onSnapshot(q, (snap) => {
      setSubmissions(snap.docs.map(d => ({ id: d.id, ...d.data() } as QuizResult)));
    });

    return () => unsubscribe();
  }, [user.id, activeTab]);

  const fetchTeacherClasses = async () => {
    if (!user?.email) return;
    try {
      const userSnap = await getDocs(query(collection(db, 'users'), where('email', '==', user.email)));
      if (!userSnap.empty) {
        const userData = userSnap.docs[0].data();
        const currentAssignedClasses = userData.assignedClasses || [];
        
        if (currentAssignedClasses.length > 0) {
          const snapClasses = await getDocs(collection(db, 'classes'));
          const fetchedClasses = snapClasses.docs
            .map(d => ({ id: d.id, ...d.data() }))
            .filter(c => currentAssignedClasses.includes(c.id));
          setTeacherClasses(fetchedClasses);
        }
      }
    } catch (e) {
      handleFirestoreError(e, OperationType.LIST, 'users/classes');
    }
  };

  const handleAddExam = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const path = 'exams';
    try {
      let fileUrl = '#';
      
      if (examType === 'file' && selectedFile) {
        setUploading(true);
        setUploadProgress(0);
        
        try {
          console.log("Starting exam upload:", selectedFile.name, "Size:", selectedFile.size);
          const fileNameSafe = `${Date.now()}_${selectedFile.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
          const storageRef = ref(storage, `exams/${fileNameSafe}`);
          const uploadTask = uploadBytesResumable(storageRef, selectedFile);

          fileUrl = await new Promise<string>((resolve, reject) => {
            const timeout = setTimeout(() => {
              uploadTask.cancel();
              reject(new Error("انتهت مهلة الرفع (Timeout). يرجى التحقق من جودة الإنترنت."));
            }, 60000);

            uploadTask.on('state_changed', 
              (snapshot) => {
                const progress = (snapshot.bytesTransferred / snapshot.totalBytes) * 100;
                setUploadProgress(Math.round(progress));
                console.log("Exam upload progress:", Math.round(progress), "%");
              }, 
              (error) => {
                clearTimeout(timeout);
                console.error("Exam upload error:", error);
                reject(error);
              }, 
              () => {
                clearTimeout(timeout);
                getDownloadURL(uploadTask.snapshot.ref)
                  .then(url => {
                    console.log("Exam upload complete:", url);
                    resolve(url);
                  })
                  .catch(reject);
              }
            );
          });
        } catch (uploadErr: any) {
          console.error("Critical exam upload error:", uploadErr);
          alert(`فشل رفع ملف الامتحان: ${uploadErr.message}`);
          setUploading(false);
          return;
        }
      }

      await addDoc(collection(db, path), {
        type: examType,
        title: f.get('title'),
        subject: f.get('subject'),
        date: f.get('date'),
        classId: f.get('classId'),
        teacherId: user.id,
        createdAt: new Date().toISOString(),
        pdfUrl: fileUrl,
        fileUrl: fileUrl, // Keep both for safety
        questions: examType === 'quiz' ? questions : [],
        submissions: []
      });
      setIsAdding(false);
      setQuestions([]);
      setExamType('file');
      setSelectedFile(null);
      setUploadProgress(0);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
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
    if (!takingQuiz) return;
    
    let score = 0;
    takingQuiz.questions?.forEach((q, idx) => {
      if (answers[idx] === q.correctAnswer) score++;
    });

    const result: QuizResult = {
      examId: takingQuiz.id,
      studentId: user.id,
      studentName: user.name,
      score,
      totalQuestions: takingQuiz.questions?.length || 0,
      answers,
      submittedAt: new Date().toISOString()
    };

    try {
      await addDoc(collection(db, 'quiz_results'), result);
      setQuizScore(score);
      setQuizFinished(true);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'quiz_results');
    }
  };

  const handleDeleteExam = async (id: string) => {
    if (confirm('حذف هذا الامتحان؟')) {
      const path = `exams/${id}`;
      try {
        await deleteDoc(doc(db, 'exams', id));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    }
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
          <button 
            onClick={() => setIsAdding(true)}
            className="bg-emerald-600 text-white px-6 py-3 rounded-xl font-bold flex items-center gap-2 hover:bg-emerald-700 transition-all shadow-lg shadow-emerald-500/20"
          >
            <Plus size={20} />
            <span>إضافة امتحان جديد</span>
          </button>
        )}
      </div>

      <div className="bg-white rounded-3xl card-shadow border border-slate-100 overflow-hidden">
        <div className="flex border-b border-slate-100">
          <button onClick={() => setActiveTab('exams')} className={`flex-1 py-4 text-sm font-bold transition-all ${activeTab === 'exams' ? 'text-emerald-600 border-b-2 border-emerald-600 bg-emerald-50/20' : 'text-slate-400'}`}>قائمة الامتحانات</button>
          <button onClick={() => setActiveTab('submissions')} className={`flex-1 py-4 text-sm font-bold transition-all ${activeTab === 'submissions' ? 'text-emerald-600 border-b-2 border-emerald-600 bg-emerald-50/20' : 'text-slate-400'}`}>الإجابات المستلمة</button>
        </div>

        {activeTab === 'exams' ? (
          <table className="w-full text-right">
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
              {examsList.map((exam: any) => (
                <tr key={exam.id} className="hover:bg-slate-50 transition-colors">
                  <td className="px-6 py-4 font-bold text-slate-900">{exam.title}</td>
                  <td className="px-6 py-4">
                    <span className={`px-3 py-1 rounded-full text-[10px] font-bold ${
                      exam.type === 'quiz' ? 'bg-amber-50 text-amber-600' : 'bg-blue-50 text-blue-600'
                    }`}>
                      {exam.type === 'quiz' ? 'كويز (QCM)' : 'امتحان عادي'}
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
                       {user.role === 'student' && exam.type === 'quiz' && (
                         <button 
                           onClick={() => startQuiz(exam)}
                           className="flex items-center gap-1 px-3 py-1 bg-amber-500 text-white rounded-lg text-xs font-bold hover:bg-amber-600"
                         >
                            <ListTodo size={14} />
                            <span>ابدأ الكويز</span>
                         </button>
                       )}
                       {user.role !== 'student' && (
                          <button onClick={() => handleDeleteExam(exam.id)} className="p-2 text-red-500 hover:bg-white rounded-lg transition-all"><Trash2 size={16} /></button>
                       )}
                    </div>
                  </td>
                </tr>
              ))}
              {!loading && examsList.length === 0 && (
                <tr>
                  <td colSpan={5} className="p-20 text-center text-slate-400 font-bold">لا يوجد امتحانات حالياً</td>
                </tr>
              )}
            </tbody>
          </table>
        ) : (
          <div className="overflow-hidden">
             <table className="w-full text-right">
                <thead className="bg-slate-50 text-slate-400 text-[10px] uppercase tracking-widest font-bold">
                  <tr>
                    <th className="px-6 py-4 text-right">التلميذ</th>
                    <th className="px-6 py-4 text-right">الامتحان</th>
                    <th className="px-6 py-4 text-right">التنقيط</th>
                    <th className="px-6 py-4 text-right">التاريخ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {submissions.map((sub: any) => (
                    <tr key={sub.id} className="hover:bg-slate-50">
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

      {isAdding && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-6 bg-slate-900/40 backdrop-blur-sm overflow-y-auto">
          <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="bg-white rounded-[32px] w-full max-w-2xl p-8 card-shadow shadow-2xl my-auto">
            <h2 className="text-2xl font-bold text-slate-900 mb-8 font-display">نشر امتحان جديد</h2>
            <form className="space-y-6" onSubmit={handleAddExam}>
              <div className="grid grid-cols-2 gap-4">
                <div className="col-span-2">
                  <input required name="title" placeholder="عنوان الامتحان" className="w-full px-5 py-4 rounded-2xl bg-slate-50 border-none outline-none focus:ring-2 focus:ring-emerald-500 text-sm font-medium" />
                </div>
                <select required name="classId" className="w-full px-5 py-4 rounded-2xl bg-slate-50 border-none outline-none focus:ring-2 focus:ring-emerald-500 text-sm font-medium">
                   <option value="">اختر القسم...</option>
                   {teacherClasses.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
                <input required name="subject" defaultValue={user.subject || ''} placeholder="المادة" className="w-full px-5 py-4 rounded-2xl bg-slate-50 border-none outline-none focus:ring-2 focus:ring-emerald-500 text-sm font-medium" />
                <div className="col-span-2 flex bg-slate-100 p-1 rounded-xl">
                   <button type="button" onClick={() => setExamType('file')} className={`flex-1 py-3 text-xs font-bold rounded-lg transition-all ${examType === 'file' ? 'bg-white shadow text-emerald-600' : 'text-slate-500'}`}>امتحان عادي</button>
                   <button type="button" onClick={() => setExamType('quiz')} className={`flex-1 py-3 text-xs font-bold rounded-lg transition-all ${examType === 'quiz' ? 'bg-white shadow text-emerald-600' : 'text-slate-500'}`}>كويز (QCM)</button>
                </div>
                <input required name="date" type="date" className="col-span-2 w-full px-5 py-4 rounded-2xl bg-slate-50 border-none outline-none focus:ring-2 focus:ring-emerald-500 text-sm font-medium text-right" />
              </div>

              {examType === 'file' && (
                <div className="flex flex-col gap-2">
                   <label className="text-xs font-bold text-slate-500 px-2">إرفاق ملف الامتحان (PDF أو صورة)</label>
                   <div className="relative">
                      <input 
                        type="file" 
                        onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                        accept=".pdf,image/*"
                        className="hidden" 
                        id="exam-file"
                      />
                      <label 
                        htmlFor="exam-file"
                        className="flex items-center justify-between w-full px-5 py-4 rounded-2xl bg-slate-50 border-2 border-dashed border-slate-200 cursor-pointer hover:border-emerald-400 transition-colors"
                      >
                         <span className="text-sm text-slate-400">
                           {selectedFile ? selectedFile.name : 'اختر ملفاً...'}
                         </span>
                         <Upload size={18} className="text-slate-400" />
                      </label>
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
                    <div key={q.id} className="p-4 bg-slate-50 rounded-2xl space-y-3 relative group">
                       <button type="button" onClick={() => setQuestions(questions.filter((_, i) => i !== idx))} className="absolute top-2 left-2 text-slate-300 hover:text-red-500 transition-colors opacity-0 group-hover:opacity-100"><Trash2 size={14}/></button>
                       <input required placeholder={`السؤال ${idx + 1}`} value={q.text} onChange={(e) => updateQuestion(idx, 'text', e.target.value)} className="w-full bg-white px-4 py-2 rounded-lg border-none text-sm outline-none" />
                       <div className="grid grid-cols-2 gap-2">
                          {q.options.map((opt, oIdx) => (
                            <div key={oIdx} className="flex items-center gap-2 bg-white px-3 py-1 rounded-lg">
                               <input type="radio" checked={q.correctAnswer === oIdx} onChange={() => updateQuestion(idx, 'correctAnswer', oIdx)} />
                               <input required value={opt} onChange={(e) => updateOption(idx, oIdx, e.target.value)} placeholder={`خيار ${oIdx + 1}`} className="flex-1 bg-transparent border-none text-xs outline-none" />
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

              <div className="flex flex-col gap-4 pt-4">
                {uploading && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-[10px] font-bold text-emerald-600 px-1">
                      <span>جاري الرفع...</span>
                      <span>{uploadProgress}%</span>
                    </div>
                    <div className="h-1.5 w-full bg-emerald-50 rounded-full overflow-hidden">
                       <motion.div 
                         className="h-full bg-emerald-600"
                         initial={{ width: 0 }}
                         animate={{ width: `${uploadProgress}%` }}
                       />
                    </div>
                  </div>
                )}
                
                <div className="flex gap-4">
                  <button type="button" disabled={uploading} onClick={() => setIsAdding(false)} className="flex-1 py-4 font-bold text-slate-400">إلغاء</button>
                  <button type="submit" disabled={uploading || (examType === 'quiz' && questions.length === 0)} className="flex-1 py-4 bg-emerald-600 text-white rounded-2xl font-bold shadow-lg shadow-emerald-500/20 disabled:opacity-50">
                    {uploading ? 'جاري الحفظ...' : 'نشر الامتحان'}
                  </button>
                </div>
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
                             disabled={answers.includes(-1)}
                             className="px-12 py-4 bg-emerald-600 text-white rounded-2xl font-bold hover:bg-emerald-700 transition-all shadow-xl shadow-emerald-500/20 disabled:opacity-50"
                          >
                             إنهاء وإرسال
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
    </div>
  );
}
