import React, { useState, useEffect } from 'react';
import { Send, MessageSquare, Search, Paperclip, Smile, Filter, Users, Trash2 } from 'lucide-react';
import { motion } from 'motion/react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { collection, query, where, getDocs, orderBy, onSnapshot, addDoc, serverTimestamp, deleteDoc, doc } from 'firebase/firestore';

export function MessagesManager({ user }: any) {
  const [selectedUser, setSelectedUser] = useState<any>(null);
  const [selectedUserIds, setSelectedUserIds] = useState<Set<string>>(new Set());
  const [isMultiSelect, setIsMultiSelect] = useState(false);
  const [contacts, setContacts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [teacherClasses, setTeacherClasses] = useState<any[]>([]);
  const [classFilter, setClassFilter] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [chatMessages, setChatMessages] = useState<any[]>([]);
  const [newMessage, setNewMessage] = useState('');

  // Fetch Teacher Classes
  useEffect(() => {
    const fetchClasses = async () => {
      if (!user?.id) return;
      try {
        if (user.role === 'admin') {
          const snap = await getDocs(collection(db, 'classes'));
          setTeacherClasses(snap.docs.map(d => ({ id: d.id, ...d.data() })));
        } else if (user.role === 'teacher') {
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
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, 'classes');
      }
    };
    fetchClasses();
  }, [user.id, user.role]);

  // Fetch Contacts (Students)
  useEffect(() => {
    const fetchStudents = async () => {
      if (!user?.id) return;
      setLoading(true);
      try {
        let q;
        if (user.role === 'teacher') {
          const assignedIds = teacherClasses.map(c => c.id);
          if (assignedIds.length > 0) {
             const filterIds = classFilter === 'all' ? assignedIds : [classFilter];
             // Firestore 'in' limit is 10, but teachers usually have < 10 classes. 
             // If more, we'd need to chunk.
             q = query(collection(db, 'users'), where('role', '==', 'student'), where('classId', 'in', filterIds.slice(0, 10)));
          } else {
             setContacts([]);
             setLoading(false);
             return;
          }
        } else if (user.role === 'admin') {
          q = query(collection(db, 'users'), where('role', '==', 'student'));
        } else {
          // Students see their teachers
          const classDoc = await getDocs(query(collection(db, 'classes'), where('id', '==', user.classId)));
          // Actually, let's just show teachers who have this class in assignedClasses
          q = query(collection(db, 'users'), where('role', '==', 'teacher'), where('assignedClasses', 'array-contains', user.classId));
        }

        if (q) {
          const snap = await getDocs(q);
          setContacts(snap.docs.map(d => ({ id: d.id, ...d.data() as any })));
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchStudents();
  }, [user.id, user.role, teacherClasses, classFilter]);

  // Fetch Messages for selected chat
  useEffect(() => {
    if (!selectedUser || !user?.id) {
       setChatMessages([]);
       return;
    }

    const q = query(
      collection(db, 'messages'),
      where('chatId', 'in', [`${user.id}_${selectedUser.id}`, `${selectedUser.id}_${user.id}`]),
      orderBy('createdAt', 'asc')
    );

    const unsubscribe = onSnapshot(q, (snap) => {
      setChatMessages(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    }, (err) => {
      handleFirestoreError(err, OperationType.GET, 'messages');
    });

    return () => unsubscribe();
  }, [user.id, selectedUser?.id]);

  const deleteMessage = async (msgId: string) => {
    if (!confirm('هل تريد حذف هذه الرسالة؟')) return;
    try {
      await deleteDoc(doc(db, 'messages', msgId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `messages/${msgId}`);
    }
  };

  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMessage.trim() || !user?.id) return;
    if (!isMultiSelect && !selectedUser) return;
    if (isMultiSelect && selectedUserIds.size === 0) return;

    try {
      if (isMultiSelect) {
        // Broadcast mode
        const recipients = Array.from(selectedUserIds);
        for (const recipientId of recipients) {
          await addDoc(collection(db, 'messages'), {
            senderId: user.id,
            senderName: user.name,
            receiverId: recipientId,
            chatId: `${user.id}_${recipientId}`,
            content: newMessage,
            createdAt: serverTimestamp(),
            read: false
          });
        }
        alert(`تم إرسال الرسالة إلى ${recipients.length} مستلم`);
        setSelectedUserIds(new Set());
        setIsMultiSelect(false);
      } else {
        // Individual mode
        await addDoc(collection(db, 'messages'), {
          senderId: user.id,
          senderName: user.name,
          receiverId: selectedUser.id,
          chatId: `${user.id}_${selectedUser.id}`,
          content: newMessage,
          createdAt: serverTimestamp(),
          read: false
        });
      }
      setNewMessage('');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'messages');
    }
  };

  const toggleUserSelection = (userId: string) => {
    const next = new Set(selectedUserIds);
    if (next.has(userId)) {
      next.delete(userId);
    } else {
      next.add(userId);
    }
    setSelectedUserIds(next);
  };

  const filteredContacts = contacts.filter(c => 
    c.name?.toLowerCase().includes(searchTerm.toLowerCase()) || 
    c.massarId?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="bg-white rounded-[32px] card-shadow border border-slate-100 overflow-hidden flex h-[700px]" dir="rtl">
      {/* Sidebar Contacts */}
      <div className="w-1/3 border-l border-slate-100 flex flex-col">
        <div className="p-6 border-b border-slate-100 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold text-slate-800">الرسائل</h2>
            {user.role !== 'student' && (
              <button 
                onClick={() => {
                  setIsMultiSelect(!isMultiSelect);
                  setSelectedUserIds(new Set());
                  setSelectedUser(null);
                }}
                className={`text-[10px] font-bold px-3 py-1.5 rounded-lg transition-all ${
                  isMultiSelect ? 'bg-blue-600 text-white shadow-md' : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
                }`}
              >
                {isMultiSelect ? 'إلغاء التحديد' : 'مراسلة جماعية'}
              </button>
            )}
          </div>
          
          <div className="relative">
            <Search className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
            <input 
              placeholder="البحث عن تلميذ..." 
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pr-10 pl-4 py-3 bg-slate-50 border-none rounded-xl text-xs outline-none focus:ring-1 focus:ring-blue-500" 
            />
          </div>

          {user.role === 'teacher' && (
            <div className="flex items-center gap-2 bg-slate-50 p-2 rounded-xl">
               <Filter size={14} className="text-slate-400" />
               <select 
                 className="bg-transparent border-none text-[10px] font-bold text-slate-600 outline-none w-full"
                 value={classFilter}
                 onChange={(e) => setClassFilter(e.target.value)}
               >
                 <option value="all">جميع الأقسام</option>
                 {teacherClasses.map(c => (
                   <option key={c.id} value={c.id}>{c.name}</option>
                 ))}
               </select>
            </div>
          )}
        </div>

        <div className="flex-1 overflow-y-auto">
          {loading ? (
            <div className="p-10 text-center text-slate-300 italic text-sm">جاري التحميل...</div>
          ) : filteredContacts.map((contact) => (
            <div key={contact.id} className="relative group">
              <button 
                onClick={() => {
                  if (isMultiSelect) {
                    toggleUserSelection(contact.id);
                  } else {
                    setSelectedUser(contact);
                  }
                }}
                className={`w-full p-4 flex items-center gap-4 hover:bg-slate-50 transition-colors text-right 
                  ${!isMultiSelect && selectedUser?.id === contact.id ? 'bg-blue-50/50 border-r-4 border-blue-600' : ''}
                  ${isMultiSelect && selectedUserIds.has(contact.id) ? 'bg-blue-50/30' : ''}
                `}
              >
                {isMultiSelect && (
                  <div className={`w-5 h-5 rounded-md border-2 shrink-0 flex items-center justify-center transition-all ${
                    selectedUserIds.has(contact.id) ? 'bg-blue-600 border-blue-600 text-white' : 'border-slate-200 bg-white'
                  }`}>
                    {selectedUserIds.has(contact.id) && <div className="w-2 h-2 bg-white rounded-full" />}
                  </div>
                )}
                <div className="w-12 h-12 rounded-full bg-slate-200 flex items-center justify-center text-slate-500 font-bold shrink-0">
                  {contact.name?.charAt(0) || 'U'}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between">
                    <h4 className="font-bold text-slate-900 text-sm">{contact.name}</h4>
                    <span className="text-[10px] text-slate-400">{contact.role === 'student' ? contact.className || 'تلميذ' : 'أستاذ'}</span>
                  </div>
                  <p className="text-xs text-slate-500 truncate">{contact.massarId || contact.email}</p>
                </div>
              </button>
            </div>
          ))}
          {!loading && filteredContacts.length === 0 && (
            <div className="p-10 text-center text-slate-300 italic text-sm">لا يوجد جهات اتصال</div>
          )}
        </div>
      </div>

      {/* Chat Area */}
      <div className="flex-1 flex flex-col bg-slate-50/30">
        {isMultiSelect ? (
          <>
            <div className="p-6 bg-white border-b border-slate-100">
               <div className="flex items-center gap-4">
                 <div className="w-10 h-10 rounded-full bg-indigo-100 text-indigo-600 flex items-center justify-center font-bold">
                   <Users size={20} />
                 </div>
                 <div>
                   <h3 className="font-bold text-slate-900">مراسلة جماعية</h3>
                   <p className="text-[10px] text-slate-500 font-bold">تم تحديد {selectedUserIds.size} مستلم</p>
                 </div>
                 <button 
                   onClick={() => {
                     if (selectedUserIds.size === filteredContacts.length) {
                       setSelectedUserIds(new Set());
                     } else {
                       setSelectedUserIds(new Set(filteredContacts.map(c => c.id)));
                     }
                   }}
                   className="mr-auto text-[10px] text-blue-600 font-bold hover:underline"
                 >
                   {selectedUserIds.size === filteredContacts.length ? 'إلغاء الكل' : 'تحديد الكل'}
                 </button>
               </div>
            </div>

            <div className="flex-1 p-8 flex flex-col items-center justify-center text-center space-y-4">
              <div className="w-20 h-20 bg-indigo-50 border border-indigo-100 rounded-full flex items-center justify-center text-indigo-500">
                <Send size={32} />
              </div>
              <div className="max-w-xs">
                <h4 className="font-bold text-slate-800 mb-2">إرسال رسالة جماعية</h4>
                <p className="text-sm text-slate-500">سيتم إرسال رسالتك كرسالة فردية لكل تلميذ من التلاميذ المحددين ({selectedUserIds.size} تلميذ).</p>
              </div>
            </div>

            <div className="p-6 bg-white border-t border-slate-100">
              <form className="flex items-center gap-4" onSubmit={sendMessage}>
                <div className="flex-1 relative">
                  <input 
                    placeholder="اكتب رسالتك الجماعية هنا..." 
                    value={newMessage}
                    onChange={(e) => setNewMessage(e.target.value)}
                    className="w-full pr-4 pl-12 py-4 bg-slate-50 border-none rounded-2xl text-sm outline-none focus:ring-2 focus:ring-indigo-500" 
                  />
                </div>
                <button 
                  type="submit" 
                  disabled={selectedUserIds.size === 0 || !newMessage.trim()}
                  className="p-4 bg-indigo-600 text-white rounded-2xl shadow-lg shadow-indigo-600/20 hover:scale-105 transition-all disabled:opacity-50 disabled:scale-100"
                >
                  <Send size={20} />
                </button>
              </form>
            </div>
          </>
        ) : selectedUser ? (
          <>
            <div className="p-6 bg-white border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div className="w-10 h-10 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center font-bold">
                  {selectedUser.name?.charAt(0)}
                </div>
                <div>
                  <h3 className="font-bold text-slate-900">{selectedUser.name}</h3>
                  <p className="text-[10px] text-emerald-500 font-bold">{selectedUser.role === 'student' ? `تلميذ - ${selectedUser.className || ''}` : `أستاذ - ${selectedUser.subject || ''}`}</p>
                </div>
              </div>
            </div>
            
            <div className="flex-1 p-6 overflow-y-auto space-y-4 flex flex-col">
               {chatMessages.map((msg) => (
                 <div key={msg.id} className={`flex ${msg.senderId === user.id ? 'justify-start' : 'justify-end'}`}>
                    <div className={`p-4 rounded-2xl max-w-sm card-shadow relative group ${
                      msg.senderId === user.id 
                        ? 'bg-blue-600 text-white rounded-tl-none' 
                        : 'bg-white text-slate-800 rounded-tr-none border border-slate-100'
                    }`}>
                      <p className="text-sm">{msg.content}</p>
                      <div className="flex items-center justify-between mt-2 gap-4">
                        {msg.createdAt && (
                          <p className="text-[10px] opacity-60">
                            {new Date(msg.createdAt.seconds * 1000).toLocaleTimeString('ar-MA', { hour: '2-digit', minute: '2-digit' })}
                          </p>
                        )}
                        {(msg.senderId === user.id || msg.receiverId === user.id || user.role === 'admin') && (
                          <button 
                            onClick={() => deleteMessage(msg.id)}
                            className="opacity-0 group-hover:opacity-100 transition-opacity p-1 hover:text-red-500 text-white/40"
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>
                    </div>
                 </div>
               ))}
               {chatMessages.length === 0 && (
                 <div className="flex-1 flex flex-col items-center justify-center text-slate-300 italic text-sm">
                   ابدأ محادثة جديدة الآن
                 </div>
               )}
            </div>

            <div className="p-6 bg-white border-t border-slate-100">
              <form className="flex items-center gap-4" onSubmit={sendMessage}>
                <div className="flex-1 relative">
                  <input 
                    placeholder="اكتب رسالتك..." 
                    value={newMessage}
                    onChange={(e) => setNewMessage(e.target.value)}
                    className="w-full pr-4 pl-12 py-4 bg-slate-50 border-none rounded-2xl text-sm outline-none focus:ring-2 focus:ring-blue-500" 
                  />
                  <div className="absolute left-4 top-1/2 -translate-y-1/2 flex items-center gap-3 text-slate-400">
                    <Paperclip size={18} className="cursor-pointer hover:text-blue-500" />
                    <Smile size={18} className="cursor-pointer hover:text-blue-500" />
                  </div>
                </div>
                <button type="submit" className="p-4 bg-blue-600 text-white rounded-2xl shadow-lg shadow-blue-600/20 hover:scale-105 transition-all">
                  <Send size={20} />
                </button>
              </form>
            </div>
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center text-slate-300">
            <div className="p-8 bg-white rounded-full mb-6 card-shadow border border-slate-100">
              <MessageSquare size={48} />
            </div>
            <p className="font-bold">اختر محادثة للبدء</p>
          </div>
        )}
      </div>
    </div>
  );
}
