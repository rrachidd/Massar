import React, { useState, useEffect } from 'react';
import { Bell, Send, Image as ImageIcon, Trash2, X } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { 
  collection, query, where, orderBy, onSnapshot, 
  addDoc, deleteDoc, doc, getDocs 
} from 'firebase/firestore';

export function NewsManager({ user }: any) {
  const [newsList, setNewsList] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [teacherClasses, setTeacherClasses] = useState<any[]>([]);

  useEffect(() => {
    const fetchClasses = async () => {
      if (!user?.id) return;
      try {
        if (user.role === 'admin') {
          const snap = await getDocs(query(collection(db, 'classes'), where('adminId', '==', user.uid || user.id)));
          setTeacherClasses(snap.docs.map(d => ({ id: d.id, ...d.data() })));
        } else if (user.role === 'teacher') {
          // Re-fetch teacher to get updated assignedClasses
          const userSnap = await getDocs(query(collection(db, 'users'), where('email', '==', user.email)));
          if (!userSnap.empty) {
            const userData = userSnap.docs[0].data();
            const currentAssignedClasses = userData.assignedClasses || [];
            
            if (currentAssignedClasses.length > 0) {
              const snapClasses = await getDocs(query(collection(db, 'classes'), where('adminId', '==', user.adminId)));
              const fetchedClasses = snapClasses.docs
                .map(d => ({ id: d.id, ...d.data() }))
                .filter(c => currentAssignedClasses.includes(c.id));
              setTeacherClasses(fetchedClasses);
            }
          }
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, 'classes');
      }
    };
    fetchClasses();
  }, [user.id, user.role]);

  useEffect(() => {
    if (!user?.id) return;
    let q;
    const adminId = user.adminId;
    if (user.role === 'admin') {
      q = query(collection(db, 'announcements'), where('adminId', '==', user.uid || user.id), orderBy('createdAt', 'desc'));
    } else if (user.role === 'teacher') {
      q = query(collection(db, 'announcements'), where('adminId', '==', adminId), where('authorId', '==', user.id), orderBy('createdAt', 'desc'));
    } else {
      if (!user.classId) return;
      q = query(collection(db, 'announcements'), where('adminId', '==', adminId), where('classId', 'in', [user.classId, 'all']), orderBy('createdAt', 'desc'));
    }

    const unsubscribe = onSnapshot(q, (snap) => {
      setNewsList(snap.docs.map(d => ({ id: d.id, ...d.data() })));
      setLoading(false);
    }, (err) => {
      handleFirestoreError(err, OperationType.GET, 'announcements');
    });

    return () => unsubscribe();
  }, [user.id, user.classId]);

  const addPost = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const title = f.get('title') as string;
    const content = f.get('content') as string;
    const classId = f.get('classId') as string;
    const path = 'announcements';

    try {
      await addDoc(collection(db, path), {
        title,
        content,
        authorId: user.id,
        authorName: user.name,
        adminId: user.adminId || '',
        classId: classId || 'all',
        createdAt: new Date().toISOString(),
        date: new Date().toLocaleDateString('ar-DZ')
      });
      (e.target as HTMLFormElement).reset();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  };

  const deletePost = async (id: string) => {
    if (confirm('هل أنت متأكد من حذف هذا الإعلان؟')) {
      const path = `announcements/${id}`;
      try {
        await deleteDoc(doc(db, 'announcements', id));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-5 gap-8" dir="rtl">
      {/* Post Form */}
      {user.role !== 'student' && (
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white p-8 rounded-[32px] card-shadow border border-slate-100">
             <div className="flex items-center gap-4 mb-8">
                <div className="p-3 bg-orange-50 text-orange-500 rounded-2xl">
                  <Bell size={24} />
                </div>
                <h2 className="text-xl font-bold text-slate-800">نشر مستجد جديد</h2>
             </div>
             <form className="space-y-4" onSubmit={addPost}>
                <div className="space-y-4">
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-400 mr-2">القسم المستهدف</label>
                    <select name="classId" className="w-full px-5 py-4 rounded-2xl bg-slate-50 border-none outline-none focus:ring-2 focus:ring-orange-500 text-sm font-medium">
                      <option value="all">كل الأقسام</option>
                      {teacherClasses.map(c => (
                        <option key={c.id} value={c.id}>{c.name}</option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-400 mr-2">عنوان الإعلان</label>
                    <input required name="title" className="w-full px-5 py-4 rounded-2xl bg-slate-50 border-none outline-none focus:ring-2 focus:ring-orange-500 text-sm font-medium" />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-400 mr-2">نص الإعلان</label>
                    <textarea required name="content" rows={5} className="w-full px-5 py-4 rounded-2xl bg-slate-50 border-none outline-none focus:ring-2 focus:ring-orange-500 text-sm font-medium resize-none" />
                  </div>
                </div>
                <button type="submit" className="w-full py-4 bg-blue-600 text-white rounded-2xl font-bold shadow-lg shadow-blue-600/20 mt-4">نشر الإعلان</button>
             </form>
          </div>
        </div>
      )}

      {/* Feed Preview */}
      <div className={user.role === 'student' ? "lg:col-span-5 space-y-6" : "lg:col-span-3 space-y-6"}>
        <h3 className="text-lg font-bold text-slate-800 mr-2">المستجدات الحالية</h3>
        <div className="space-y-4">
          <AnimatePresence>
            {newsList.map((item: any) => (
              <motion.div 
                layout 
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95 }}
                key={item.id} 
                className="bg-white p-6 rounded-3xl card-shadow border border-slate-100 flex items-start gap-6 group relative"
              >
                 <div className="w-12 h-12 bg-orange-50 text-orange-500 rounded-2xl flex items-center justify-center shrink-0">
                    <Bell size={24} />
                 </div>
                 <div className="flex-1 text-right">
                    <div className="flex items-center justify-between gap-2 mb-1">
                       <h4 className="font-bold text-slate-800">{item.title}</h4>
                       <span className="text-[10px] bg-slate-100 px-3 py-1 rounded-full text-slate-500 font-bold">{item.date}</span>
                    </div>
                    <p className="text-sm text-slate-500 leading-relaxed">{item.content}</p>
                    {item.classId && (
                      <div className="mt-3">
                        <span className="text-[10px] text-blue-600 bg-blue-50 px-2 py-1 rounded-md font-black">
                          {item.classId === 'all' ? 'جميع الأقسام' : teacherClasses.find(c => c.id === item.classId)?.name || 'القسم'}
                        </span>
                      </div>
                    )}
                 </div>
                 {user.role !== 'student' && (
                   <button 
                    onClick={() => deletePost(item.id)}
                    className="absolute top-4 left-4 p-2 text-slate-300 hover:text-red-500 transition-all"
                   >
                     <Trash2 size={18} />
                   </button>
                 )}
              </motion.div>
            ))}
          </AnimatePresence>
          {!loading && newsList.length === 0 && (
            <div className="p-20 bg-white rounded-[32px] border border-slate-100 text-center italic text-slate-300">
               لا يوجد أي مستجدات حالياً
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
