import React, { useState, useEffect } from 'react';
import { Plus, Trash2, Edit, Download, BookOpen, Search, Filter, FileUp, File as FileIcon } from 'lucide-react';
import { motion } from 'motion/react';
import { db, storage, handleFirestoreError, OperationType } from '../lib/firebase';
import { 
  collection, query, where, orderBy, onSnapshot, 
  addDoc, deleteDoc, doc, getDocs 
} from 'firebase/firestore';
import { ref, uploadBytesResumable, getDownloadURL } from 'firebase/storage';

export function LessonManager({ user }: any) {
  const [isAdding, setIsAdding] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [teacherClasses, setTeacherClasses] = useState<any[]>([]);
  const [lessonsList, setLessonsList] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchTeacherClasses();
  }, [user.id]);

  useEffect(() => {
    if (!user?.id) return;
    let q;
    if (user.role === 'admin') {
      q = query(collection(db, 'lessons'), orderBy('createdAt', 'desc'));
    } else if (user.role === 'teacher') {
      q = query(collection(db, 'lessons'), where('teacherId', '==', user.id), orderBy('createdAt', 'desc'));
    } else {
      if (!user.classId) return;
      q = query(collection(db, 'lessons'), where('classId', '==', user.classId), orderBy('createdAt', 'desc'));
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
    if (!user?.email) return;
    try {
      // Reload user profile to get latest assignedClasses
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

  const handleAddLesson = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const path = 'lessons';
    try {
      let fileUrl = f.get('pdfUrl') || '';
      let fileName = '';
      let fileType = '';

      if (selectedFile) {
        setUploading(true);
        setUploadProgress(0);
        
        try {
          // Log for debugging
          console.log("Starting upload for file:", selectedFile.name, "Size:", selectedFile.size);
          
          const fileNameSafe = `${Date.now()}_${selectedFile.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
          const storageRef = ref(storage, `lessons/${fileNameSafe}`);
          const uploadTask = uploadBytesResumable(storageRef, selectedFile);
          
          const downloadUrl = await new Promise<string>((resolve, reject) => {
            const timeout = setTimeout(() => {
              uploadTask.cancel();
              reject(new Error("انتهت مهلة الرفع (Timeout). يرجى التأكد من جودة الاتصال بالإنترنت."));
            }, 60000); // 60 seconds timeout

            uploadTask.on('state_changed', 
              (snapshot) => {
                const progress = (snapshot.bytesTransferred / snapshot.totalBytes) * 100;
                setUploadProgress(Math.round(progress));
                console.log("Upload progress:", Math.round(progress), "%");
              }, 
              (error) => {
                clearTimeout(timeout);
                console.error("Storage upload error:", error);
                reject(error);
              }, 
              () => {
                clearTimeout(timeout);
                getDownloadURL(uploadTask.snapshot.ref)
                  .then(url => {
                    console.log("Upload complete, URL:", url);
                    resolve(url);
                  })
                  .catch(reject);
              }
            );
          });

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
        createdAt: new Date().toISOString(),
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

  const handleDeleteLesson = async (id: string) => {
    if (confirm('حذف هذا الدرس؟')) {
      const path = `lessons/${id}`;
      try {
        await deleteDoc(doc(db, 'lessons', id));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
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
          <button 
            onClick={() => setIsAdding(true)}
            className="bg-indigo-600 text-white px-6 py-3 rounded-xl font-bold flex items-center gap-2 hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-600/20"
          >
            <Plus size={20} />
            <span>إضافة درس جديد</span>
          </button>
        )}
      </div>

      <div className="bg-white rounded-3xl card-shadow border border-slate-100 overflow-hidden">
        <table className="w-full text-right">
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
                {lessonsList.map((lesson: any) => (
                  <tr key={lesson.id} className="hover:bg-slate-50 transition-colors">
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
                        <button onClick={() => handleDeleteLesson(lesson.id)} className="p-2 text-slate-400 hover:text-red-500 hover:bg-white rounded-lg transition-all"><Trash2 size={16} /></button>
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

      {isAdding && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-6 bg-slate-900/40 backdrop-blur-sm">
          <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="bg-white rounded-[32px] w-full max-w-lg p-8 card-shadow shadow-2xl">
            <h2 className="text-2xl font-bold text-slate-900 mb-8">إضافة درس جديد</h2>
            <form className="space-y-6" onSubmit={handleAddLesson}>
              <div className="space-y-4">
                <input required name="title" placeholder="عنوان الدرس" className="w-full px-5 py-4 rounded-2xl bg-slate-50 border-none outline-none focus:ring-2 focus:ring-indigo-500 text-sm font-medium" />
                <select required name="classId" className="w-full px-5 py-4 rounded-2xl bg-slate-50 border-none outline-none focus:ring-2 focus:ring-indigo-500 text-sm font-medium">
                   <option value="">اختر القسم...</option>
                   {teacherClasses.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
                <input required name="subject" defaultValue={user.subject || ''} placeholder="المادة" className="w-full px-5 py-4 rounded-2xl bg-slate-50 border-none outline-none focus:ring-2 focus:ring-indigo-500 text-sm font-medium" />
                <textarea required name="description" placeholder="وصف موجز" rows={3} className="w-full px-5 py-4 rounded-2xl bg-slate-50 border-none outline-none focus:ring-2 focus:ring-indigo-500 text-sm font-medium resize-none" />
                <input name="pdfUrl" placeholder="رابط خارجي (اختياري)" className="w-full px-5 py-4 rounded-2xl bg-slate-50 border-none outline-none focus:ring-2 focus:ring-indigo-500 text-sm font-medium" />
                
                <div className="flex flex-col gap-2">
                   <label className="text-xs font-bold text-slate-500 px-2">إرفاق ملف (PDF أو صورة)</label>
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
                           {selectedFile ? selectedFile.name : 'اختر ملفاً...'}
                         </span>
                         <FileUp size={18} className="text-slate-400" />
                      </label>
                   </div>
                </div>
              </div>
              <div className="flex flex-col gap-4 pt-4">
                {uploading && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-[10px] font-bold text-indigo-600 px-1">
                      <span>جاري رفع الملف...</span>
                      <span>{uploadProgress}%</span>
                    </div>
                    <div className="h-1.5 w-full bg-indigo-50 rounded-full overflow-hidden">
                       <motion.div 
                         className="h-full bg-indigo-600"
                         initial={{ width: 0 }}
                         animate={{ width: `${uploadProgress}%` }}
                       />
                    </div>
                  </div>
                )}
                
                <div className="flex gap-4">
                  <button type="button" disabled={uploading} onClick={() => setIsAdding(false)} className="flex-1 py-4 font-bold text-slate-400">إلغاء</button>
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
                    ) : 'حفظ الدرس'}
                  </button>
                </div>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </div>
  );
}
