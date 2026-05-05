import React, { useState, useEffect } from 'react';
import { Plus, Trash2, Edit, Download, BookOpen, Search, Filter, FileUp, File as FileIcon, Sparkles, FileText, Printer, X } from 'lucide-react';
import { motion } from 'motion/react';
import { AIExamGenerator } from './AIExamGenerator';
import { db, storage, handleFirestoreError, OperationType } from '../lib/firebase';
import { 
  collection, query, where, orderBy, onSnapshot, 
  getDoc, addDoc, deleteDoc, doc, getDocs, updateDoc, serverTimestamp 
} from 'firebase/firestore';
import { ref, uploadBytesResumable, getDownloadURL, uploadBytes, deleteObject } from 'firebase/storage';

export function LessonManager({ user }: any) {
  const [isAdding, setIsAdding] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editingLesson, setEditingLesson] = useState<any>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadStatus, setUploadStatus] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [teacherClasses, setTeacherClasses] = useState<any[]>([]);
  const [lessonsList, setLessonsList] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAIGenerator, setShowAIGenerator] = useState(false);
  const [initialStudioMode, setInitialStudioMode] = useState<'exam' | 'infographic'>('infographic');

  useEffect(() => {
    fetchTeacherClasses();
  }, [user.id]);

  useEffect(() => {
    if (!user?.id) return;
    let q;
    const adminId = user.adminId;
    if (user.role === 'admin') {
      q = query(collection(db, 'lessons'), where('adminId', '==', user.id), orderBy('createdAt', 'desc'));
    } else if (user.role === 'teacher') {
      q = query(collection(db, 'lessons'), where('adminId', '==', adminId || ''), where('teacherId', '==', user.id), orderBy('createdAt', 'desc'));
    } else {
      if (!user.classId) {
        setLoading(false);
        return;
      }
      q = query(collection(db, 'lessons'), where('adminId', '==', adminId || ''), where('classId', '==', user.classId), orderBy('createdAt', 'desc'));
    }

    const unsubscribe = onSnapshot(q, (snap) => {
      setLessonsList(snap.docs.map(d => ({ id: d.id, ...d.data() })));
      setLoading(false);
    }, (err) => {
      handleFirestoreError(err, OperationType.GET, 'lessons');
    });

    return () => unsubscribe();
  }, [user.id, user.classId]);

  const fetchTeacherClasses = async () => {
    if (!user?.id) return;
    try {
      // Reload user profile to get latest assignedClasses
      const userDoc = await getDoc(doc(db, 'users', user.id));
      if (userDoc.exists()) {
        const userData = userDoc.data();
        const currentAssignedClasses = userData.assignedClasses || [];
        
        if (currentAssignedClasses.length > 0) {
          // Optimization: Only fetch classes for this admin
          const snapClasses = await getDocs(query(
            collection(db, 'classes'), 
            where('adminId', '==', user.adminId || '')
          ));
          const fetchedClasses = snapClasses.docs
            .map(d => ({ id: d.id, ...d.data() }))
            .filter(c => currentAssignedClasses.includes(c.id));
          setTeacherClasses(fetchedClasses);
        }
      }
    } catch (e) {
      handleFirestoreError(e, OperationType.LIST, 'classes');
    }
  };

  const [viewingLessonContent, setViewingLessonContent] = useState<any>(null);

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

  const handleAddLesson = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const path = 'lessons';
    try {
      let fileUrl = f.get('pdfUrl') || '';
      let fileName = '';
      let fileType = '';

      if (selectedFile) {
        if (selectedFile.size > 15 * 1024 * 1024) {
          if (!confirm("حجم الملف كبير جداً (أكثر من 15 ميجابايت). قد يفشل الرفع أو يستغرق وقتاً طويلاً. هل تريد الاستمرار؟")) {
            return;
          }
        }
        setUploading(true);
        setUploadProgress(0);
        setUploadStatus('جاري التحضير...');
        
        try {
          // Log for debugging
          console.log("Starting upload for file:", selectedFile.name, "Size:", selectedFile.size);
          
          const fileNameSafe = `${Date.now()}_${selectedFile.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
          const storageRef = ref(storage, `lessons/${fileNameSafe}`);
          
          let downloadUrl = '';
          
          if (selectedFile.size < 512 * 1024) {
             // Small file: use direct upload for speed
             setUploadStatus('جاري الرفع السريع...');
             const uploadResult = await uploadBytes(storageRef, selectedFile);
             setUploadStatus('جاري الحصول على الرابط...');
             downloadUrl = await getDownloadURL(uploadResult.ref);
          } else {
             // Large file: use resumable with progress tracking
             const uploadTask = uploadBytesResumable(storageRef, selectedFile);
             
             downloadUrl = await new Promise<string>((resolve, reject) => {
               const timeout = setTimeout(() => {
                 uploadTask.cancel();
                 reject(new Error("انتهت مهلة الرفع. يرجى التأكد من جودة الاتصال بالإنترنت."));
               }, 600000); // 10 minutes for very large files

               uploadTask.on('state_changed', 
                 (snapshot) => {
                   const progress = (snapshot.bytesTransferred / snapshot.totalBytes) * 100;
                   setUploadProgress(Math.round(progress));
                   setUploadStatus(`جاري الرفع: ${Math.round(progress)}%`);
                 }, 
                 (error) => {
                   clearTimeout(timeout);
                   console.error("Storage upload error details:", error.code, error.message);
                   if (error.code === 'storage/unauthorized') {
                     reject(new Error("لا تملك صلاحية رفع الملفات. يرجى مراجعة إعدادات Firebase Storage rules."));
                   } else if (error.code === 'storage/canceled') {
                     reject(new Error("تم إلغاء الرفع. قد يكون ذلك بسبب بطء الاتصال أو انتهاء المهلة."));
                   } else {
                     reject(error);
                   }
                 }, 
                 async () => {
                   clearTimeout(timeout);
                   setUploadStatus('جاري المعالجة النهائية...');
                   try {
                     const url = await getDownloadURL(uploadTask.snapshot.ref);
                     console.log("Upload complete, URL:", url);
                     resolve(url);
                   } catch (urlErr) {
                     reject(urlErr);
                   }
                 }
               );
             });
          }

          fileUrl = downloadUrl;
          fileName = selectedFile.name;
          fileType = selectedFile.type;
        } catch (uploadErr: any) {
          console.error("Critical upload error:", uploadErr);
          alert(`فشل رفع الملف: ${uploadErr.message || 'حدث خطأ غير معروف'}`);
          setUploading(false);
          return; // Stop the process
        }
      }

      await addDoc(collection(db, path), {
        title: f.get('title'),
        description: f.get('description'),
        subject: f.get('subject'),
        classId: f.get('classId'),
        teacherId: user.id,
        adminId: user.adminId || '',
        createdAt: serverTimestamp(),
        fileUrl,
        fileName,
        fileType
      });
      setIsAdding(false);
      setSelectedFile(null);
      setUploadProgress(0);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    } finally {
      setUploading(false);
    }
  };

  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [showConfirmDelete, setShowConfirmDelete] = useState<any>(null);

  const handleDeleteLesson = async (lesson: any) => {
    if (!lesson?.id || deletingId) return;
    
    const path = `lessons/${lesson.id}`;
    try {
      setDeletingId(lesson.id);
      console.log("Starting deletion sequence for lesson:", lesson.id);
      
      // 1. Storage Cleanup First (optional catch)
      if (lesson.fileUrl && lesson.fileUrl.includes('firebasestorage.googleapis.com')) {
        try {
          const decodedUrl = decodeURIComponent(lesson.fileUrl);
          const fileNameWithParams = decodedUrl.split('/o/')[1];
          const fileName = fileNameWithParams ? fileNameWithParams.split('?')[0] : null;
          
          if (fileName) {
            const fileRef = ref(storage, fileName);
            await deleteObject(fileRef).catch(serr => {
              console.warn("Storage deletion ignored (might not exist):", serr.message);
            });
          }
        } catch (storageErr) {
          console.warn("Could not parse storage URL for deletion:", storageErr);
        }
      }
      
      // 2. Firestore Document Removal
      await deleteDoc(doc(db, 'lessons', lesson.id));
      console.log("Lesson document successfully removed from Firestore.");
      setShowConfirmDelete(null);
      
    } catch (err: any) {
      console.error("Critical Deletion Failure:", err);
      alert(`عذراً، فشل حذف الدرس: ${err.message || 'خطأ في النظام'}`);
      handleFirestoreError(err, OperationType.DELETE, path);
    } finally {
      setDeletingId(null);
    }
  };

  const handleEditLesson = (e: React.MouseEvent, lesson: any) => {
    e.preventDefault();
    e.stopPropagation();
    setEditingLesson(lesson);
    setIsEditing(true);
  };

  const handleUpdateLesson = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!editingLesson) return;
    
    const f = new FormData(e.currentTarget);
    const path = `lessons/${editingLesson.id}`;
    
    try {
      setUploading(true);
      const updates: any = {
        title: f.get('title'),
        description: f.get('description'),
        subject: f.get('subject'),
        classId: f.get('classId'),
        updatedAt: new Date().toISOString()
      };

      // Check if a new external URL was provided
      const pdfUrl = f.get('pdfUrl');
      if (pdfUrl) {
        updates.pdfUrl = pdfUrl;
        updates.fileUrl = pdfUrl;
      }

      // If a new file was selected, we would need to upload it.
      // For simplicity in this edit, we'll focus on metadata and external URLs.
      // If the user wants to change the file, they can re-upload or provide a URL.
      if (selectedFile) {
        setUploadStatus('جاري التحضير لرفع الملف الجديد...');
        const fileNameSafe = `${Date.now()}_${selectedFile.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
        const storageRef = ref(storage, `lessons/${fileNameSafe}`);
        
        let downloadUrl = '';
        if (selectedFile.size < 512 * 1024) {
           const uploadResult = await uploadBytes(storageRef, selectedFile);
           downloadUrl = await getDownloadURL(uploadResult.ref);
        } else {
           const uploadTask = uploadBytesResumable(storageRef, selectedFile);
           downloadUrl = await new Promise<string>((resolve, reject) => {
             uploadTask.on('state_changed', 
               (snapshot) => {
                 const progress = (snapshot.bytesTransferred / snapshot.totalBytes) * 100;
                 setUploadProgress(Math.round(progress));
                 setUploadStatus(`جاري الرفع: ${Math.round(progress)}%`);
               }, 
               (error) => reject(error), 
               async () => {
                 const url = await getDownloadURL(uploadTask.snapshot.ref);
                 resolve(url);
               }
             );
           });
        }
        updates.fileUrl = downloadUrl;
        updates.fileName = selectedFile.name;
        updates.fileType = selectedFile.type;
      }

      await updateDoc(doc(db, 'lessons', editingLesson.id), updates);
      
      setIsEditing(false);
      setEditingLesson(null);
      setSelectedFile(null);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-6" dir="rtl">
      <div className="bg-white p-6 rounded-3xl card-shadow border border-slate-100 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <div className="p-3 bg-indigo-50 text-indigo-600 rounded-2xl">
            <BookOpen size={24} />
          </div>
          <div>
            <h2 className="text-xl font-bold text-slate-800">إدارة الدروس</h2>
            <p className="text-sm text-slate-500">مجموع الدروس المتاحة: {lessonsList.length}</p>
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
              onClick={() => setIsAdding(true)}
              className="bg-indigo-600 text-white px-6 py-3 rounded-xl font-bold flex items-center gap-2 hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-600/20"
            >
              <Plus size={20} />
              <span>إضافة درس جديد</span>
            </button>
          </div>
        )}
      </div>

      <div className="bg-white rounded-3xl card-shadow border border-slate-100 overflow-hidden overflow-x-auto">
        <table className="w-full text-right min-w-[800px]">
              <thead className="bg-slate-50 text-slate-400 text-xs uppercase tracking-widest font-bold">
                <tr>
                  <th className="px-6 py-4 text-right">الدرس</th>
                  <th className="px-6 py-4 text-right">المادة</th>
                  <th className="px-6 py-4 text-right">القسم</th>
                  <th className="px-6 py-4 text-right">التاريخ</th>
                  <th className="px-6 py-4 text-right">خيارات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {lessonsList.map((lesson: any, idx: number) => (
                  <tr key={`${lesson.id}-${idx}`} className="hover:bg-slate-50 transition-colors">
                    <td className="px-6 py-4">
                      <div className="font-bold text-slate-900">{lesson.title}</div>
                      <div className="text-xs text-slate-400 mt-1 truncate max-w-xs">{lesson.description}</div>
                    </td>
                    <td className="px-6 py-4">
                      <span className="px-3 py-1 bg-indigo-50 text-indigo-600 rounded-full text-[10px] font-bold">{lesson.subject}</span>
                    </td>
                    <td className="px-6 py-4">
                       <span className="text-xs font-bold text-slate-600 bg-slate-100 px-2 py-1 rounded-lg">
                          {teacherClasses.find(c => c.id === lesson.classId)?.name || 'القسم'}
                       </span>
                    </td>
                    <td className="px-6 py-4 text-xs text-slate-500">
                      {lesson.createdAt ? new Date(lesson.createdAt).toLocaleDateString('ar-DZ') : '---'}
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2">
                        {lesson.type === 'ai_generated' && (
                          <button 
                            onClick={() => setViewingLessonContent(lesson)}
                            className="flex items-center gap-1 px-3 py-1.5 bg-indigo-50 text-indigo-600 rounded-lg text-xs font-bold hover:bg-indigo-100 transition-all shadow-sm"
                          >
                             <Sparkles size={14} />
                             <span>معاينة الدرس</span>
                          </button>
                        )}
                        {(lesson.fileUrl || lesson.pdfUrl) && (
                          <a 
                            href={lesson.fileUrl || lesson.pdfUrl} 
                            target="_blank" 
                            rel="noreferrer"
                            className="p-2 text-indigo-600 hover:bg-indigo-50 rounded-lg transition-all"
                            title="تحميل/معاينة الدرس"
                          >
                            <Download size={16} />
                          </a>
                        )}
                        {user.role !== 'student' && (
                          <>
                            <button 
                              type="button"
                              onClick={(e) => handleEditLesson(e, lesson)} 
                              className="p-2 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-all"
                              title="تعديل الدرس"
                            >
                              <Edit size={16} />
                            </button>
                            <button 
                              type="button"
                              disabled={deletingId === lesson.id}
                              onClick={() => setShowConfirmDelete(lesson)} 
                              className={`p-2 rounded-lg transition-all ${
                                deletingId === lesson.id 
                                  ? 'bg-slate-100 text-slate-300' 
                                  : 'text-slate-400 hover:text-red-500 hover:bg-red-50'
                              }`}
                              title="حذف الدرس"
                            >
                              {deletingId === lesson.id ? (
                                <div className="w-4 h-4 border-2 border-slate-300 border-t-red-500 rounded-full animate-spin" />
                              ) : (
                                <Trash2 size={16} />
                              )}
                            </button>
                          </>
                        )}
                      </div>
                    </td>
              </tr>
            ))}
            {!loading && lessonsList.length === 0 && (
              <tr>
                <td colSpan={5} className="p-20 text-center text-slate-400 font-bold">لا يوجد دروس حالياً</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {(isAdding || isEditing) && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-6 bg-slate-900/40 backdrop-blur-sm">
          <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="bg-white rounded-[32px] w-full max-w-lg p-8 card-shadow shadow-2xl">
            <h2 className="text-2xl font-bold text-slate-900 mb-8">{isEditing ? 'تعديل الدرس' : 'إضافة درس جديد'}</h2>
            <form className="space-y-6" onSubmit={isEditing ? handleUpdateLesson : handleAddLesson}>
              <div className="space-y-4">
                <input required name="title" defaultValue={editingLesson?.title} placeholder="عنوان الدرس" className="w-full px-5 py-4 rounded-2xl bg-slate-50 border-none outline-none focus:ring-2 focus:ring-indigo-500 text-sm font-medium" />
                <select required name="classId" defaultValue={editingLesson?.classId} className="w-full px-5 py-4 rounded-2xl bg-slate-50 border-none outline-none focus:ring-2 focus:ring-indigo-500 text-sm font-medium">
                   <option value="">اختر القسم...</option>
                   {teacherClasses.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
                <input required name="subject" defaultValue={editingLesson?.subject || user.subject || ''} placeholder="المادة" className="w-full px-5 py-4 rounded-2xl bg-slate-50 border-none outline-none focus:ring-2 focus:ring-indigo-500 text-sm font-medium" />
                <textarea required name="description" defaultValue={editingLesson?.description} placeholder="وصف موجز" rows={3} className="w-full px-5 py-4 rounded-2xl bg-slate-50 border-none outline-none focus:ring-2 focus:ring-indigo-500 text-sm font-medium resize-none" />
                <div className="space-y-4">
                  <div className="flex flex-col gap-2">
                    <label className="text-xs font-bold text-slate-500 px-2">رابط الدرس من Google Drive (أسرع)</label>
                    <input 
                      name="pdfUrl" 
                      defaultValue={editingLesson?.pdfUrl}
                      placeholder="https://drive.google.com/file/d/..." 
                      className="w-full px-5 py-4 rounded-2xl bg-blue-50/50 border-2 border-blue-100 outline-none focus:ring-2 focus:ring-blue-500 text-sm font-medium" 
                    />
                    <p className="text-[9px] text-slate-400 px-2 leading-relaxed">
                      * يرجى التأكد من تغيير إعدادات المشاركة في Google Drive إلى <strong>"أي شخص لديه الرابط"</strong> (Anyone with the link).
                    </p>
                  </div>
                  
                  <div className="relative flex items-center gap-4 py-2">
                    <div className="flex-1 h-px bg-slate-100"></div>
                    <span className="text-[10px] font-bold text-slate-300 uppercase">أو ارفع ملفاً جديداً (اختياري)</span>
                    <div className="flex-1 h-px bg-slate-100"></div>
                  </div>

                  <div className="flex flex-col gap-2">
                    <div className="relative">
                      <input 
                        type="file" 
                        onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                        accept=".pdf,image/*"
                        className="hidden" 
                        id="lesson-file"
                      />
                      <label 
                        htmlFor="lesson-file"
                        className="flex items-center justify-between w-full px-5 py-4 rounded-2xl bg-slate-50 border-2 border-dashed border-slate-200 cursor-pointer hover:border-indigo-400 transition-colors"
                      >
                         <span className="text-sm text-slate-400">
                           {selectedFile ? selectedFile.name : (isEditing ? 'تغيير الملف المرفق...' : 'اختر ملفاً...')}
                         </span>
                         <FileUp size={18} className="text-slate-400" />
                      </label>
                    </div>
                  </div>
                </div>
              </div>
              <div className="flex flex-col gap-4 pt-4">
                {uploading && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-[10px] font-bold text-indigo-600 px-1">
                      <span>{uploadStatus}</span>
                      <span>{uploadProgress > 0 ? `${uploadProgress}%` : ''}</span>
                    </div>
                    <div className="h-1.5 w-full bg-indigo-50 rounded-full overflow-hidden">
                       <motion.div 
                         className="h-full bg-indigo-600"
                         initial={{ width: 0 }}
                         animate={{ width: uploadProgress > 0 ? `${uploadProgress}%` : '20%' }}
                         transition={uploadProgress === 0 ? { duration: 1, repeat: Infinity, ease: 'linear' } : {}}
                       />
                    </div>
                  </div>
                )}
                
                <div className="flex gap-4">
                  <button type="button" disabled={uploading} onClick={() => { setIsAdding(false); setIsEditing(false); setEditingLesson(null); }} className="flex-1 py-4 font-bold text-slate-400">إلغاء</button>
                  <button 
                    type="submit" 
                    disabled={uploading}
                    className="flex-1 py-4 bg-indigo-600 text-white rounded-2xl font-bold shadow-lg shadow-indigo-600/20 disabled:opacity-50 flex items-center justify-center gap-2"
                  >
                    {uploading ? (
                      <>
                        <div className="w-4 h-4 border-2 border-white/20 border-t-white rounded-full animate-spin" />
                        <span>جاري الحفظ...</span>
                      </>
                    ) : (isEditing ? 'تحديث الدرس' : 'حفظ الدرس')}
                  </button>
                </div>
              </div>
            </form>
          </motion.div>
        </div>
      )}

      {/* AI Lesson Viewer */}
      {viewingLessonContent && (
        <div className="fixed inset-0 z-[110] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-6">
           <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="bg-white rounded-[40px] w-full max-w-4xl max-h-[90vh] overflow-hidden flex flex-col shadow-2xl">
              <div className="p-6 border-b border-slate-100 flex items-center justify-between">
                 <div className="flex items-center gap-4">
                    <h2 className="text-xl font-bold text-slate-800">{viewingLessonContent.title}</h2>
                    <div className="flex items-center gap-2 pr-4 border-r border-slate-100 mr-4">
                       <button 
                         onClick={() => handleDownloadWord(viewingLessonContent)}
                         className="flex items-center gap-1 px-3 py-1.5 bg-white border border-slate-200 text-slate-700 rounded-lg text-xs font-bold hover:bg-slate-50 transition-all shadow-sm"
                       >
                          <Download size={14} className="text-blue-600" />
                          <span>تنزيل Word</span>
                       </button>
                       <button 
                         onClick={() => handlePrintPdf(viewingLessonContent)}
                         className="flex items-center gap-1 px-3 py-1.5 bg-white border border-slate-200 text-slate-700 rounded-lg text-xs font-bold hover:bg-slate-50 transition-all shadow-sm"
                       >
                          <Printer size={14} className="text-slate-900" />
                          <span>طباعة PDF</span>
                       </button>
                    </div>
                 </div>
                 <button onClick={() => setViewingLessonContent(null)} className="p-2 text-slate-400 hover:text-slate-600 font-bold">إغلاق</button>
              </div>
              <div className="flex-1 overflow-y-auto p-12 bg-slate-50">
                 <div className="bg-white min-h-full rounded-2xl p-12 shadow-sm border border-slate-100 markdown-body">
                    <div dangerouslySetInnerHTML={{ __html: viewingLessonContent.content }} />
                 </div>
              </div>
           </motion.div>
        </div>
      )}

      {/* Confirmation Modal */}
      {showConfirmDelete && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-6 bg-slate-900/40 backdrop-blur-sm">
          <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="bg-white rounded-[32px] w-full max-w-sm p-8 card-shadow shadow-2xl text-center">
             <div className="w-16 h-16 bg-red-50 text-red-500 rounded-full flex items-center justify-center mx-auto mb-6">
                <Trash2 size={32} />
             </div>
             <h3 className="text-xl font-bold text-slate-900 mb-2">تأكيد حذف الدرس</h3>
             <p className="text-sm text-slate-500 mb-8 leading-relaxed">
                هل أنت متأكد من حذف <strong>"{showConfirmDelete.title}"</strong>؟ سيتم إزالة هذا الدرس نهائياً من المنصة.
             </p>
             <div className="flex gap-4">
                <button 
                  onClick={() => setShowConfirmDelete(null)}
                  disabled={deletingId !== null}
                  className="flex-1 py-3 font-bold text-slate-400 bg-slate-50 rounded-xl"
                >
                  تراجع
                </button>
                <button 
                  onClick={() => handleDeleteLesson(showConfirmDelete)}
                  disabled={deletingId !== null}
                  className="flex-1 py-3 font-bold text-white bg-red-500 rounded-xl shadow-lg shadow-red-500/20 flex items-center justify-center gap-2"
                >
                  {deletingId ? (
                    <div className="w-4 h-4 border-2 border-white/20 border-t-white rounded-full animate-spin" />
                  ) : "نعم، احذف"}
                </button>
             </div>
          </motion.div>
        </div>
      )}

      {showAIGenerator && (
        <div className="fixed inset-0 z-[100] bg-white">
          <AIExamGenerator 
            user={user} 
            onClose={() => setShowAIGenerator(false)} 
            initialMode={initialStudioMode}
            targetType="lesson"
          />
        </div>
      )}
    </div>
  );
}
