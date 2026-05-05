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
          const uId = user.uid || user.id;
          if (!uId) return;
          const snap = await getDocs(query(collection(db, 'classes'), where('adminId', '==', uId)));
          setTeacherClasses(snap.docs.map(d => ({ id: d.id, ...d.data() })));
        } else if (user.role === 'teacher') {
          const email = user.email;
          if (!email) return;
          const userSnap = await getDocs(query(collection(db, 'users'), where('email', '==', email)));
          if (!userSnap.empty) {
            const userData = userSnap.docs[0].data();
            const currentAssignedClasses = userData.assignedClasses || [];
            const adminId = user.adminId;
            
            if (currentAssignedClasses.length > 0 && adminId) {
              const snapClasses = await getDocs(query(collection(db, 'classes'), where('adminId', '==', adminId)));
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
        const adminId = user.adminId;
        if (user.role === 'teacher') {
          const assignedIds = teacherClasses.map(c => c.id);
          if (assignedIds.length > 0) {
             const filterIds = classFilter === 'all' ? assignedIds : [classFilter];
             // Firestore 'in' limit is 10, but teachers usually have < 10 classes. 
             // If more, we'd need to chunk.
             q = query(collection(db, 'users'), where('adminId', '==', adminId), where('role', '==', 'student'), where('classId', 'in', filterIds.slice(0, 10)));
          } else {
             setContacts([]);
             setLoading(false);
             return;
          }
        } else if (user.role === 'admin') {
          const uId = user.uid || user.id;
          if (!uId) {
            setLoading(false);
            return;
          }
          q = query(collection(db, 'users'), where('adminId', '==', uId), where('role', '==', 'student'));
        } else {
          // Students see their teachers
          if (!adminId || !user.classId) {
            setLoading(false);
            return;
          }
          q = query(collection(db, 'users'), where('adminId', '==', adminId), where('role', '==', 'teacher'), where('assignedClasses', 'array-contains', user.classId));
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
    const aId = user.adminId;
    if (!selectedUser || !user?.id || !aId) {
       setChatMessages([]);
       return;
    }

    const q = query(
      collection(db, 'messages'),
      where('adminId', '==', aId),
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
            adminId: user.adminId || '',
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
          adminId: user.adminId || '',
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
            <div key={contact.id} className="relative group border-b border-slate-50 last:border-0">
              <div className="flex items-center px-4 hover:bg-slate-50 transition-colors">
                {user.role !== 'student' && (
                  <div 
                    onClick={(e) => {
                      e.stopPropagation();
                      if (!isMultiSelect) {
                        setIsMultiSelect(true);
                        setSelectedUser(null);
                      }
                      toggleUserSelection(contact.id);
                    }}
                    className={`w-5 h-5 rounded-md border-2 shrink-0 flex items-center justify-center cursor-pointer transition-all ${
                      selectedUserIds.has(contact.id) ? 'bg-blue-600 border-blue-600 text-white' : 'border-slate-200 bg-white group-hover:border-blue-400'
                    }`}
                  >
                    {selectedUserIds.has(contact.id) && <div className="w-1.5 h-1.5 bg-white rounded-full" />}
                  </div>
                )}
                <button 
                  onClick={() => {
                    if (isMultiSelect) {
                      toggleUserSelection(contact.id);
                    } else {
                      setSelectedUser(contact);
                    }
                  }}
                  className={`flex-1 p-4 flex items-center gap-4 text-right 
                    ${!isMultiSelect && selectedUser?.id === contact.id ? 'bg-blue-50/50 border-r-4 border-blue-600' : ''}
                    ${isMultiSelect && selectedUserIds.has(contact.id) ? 'bg-blue-50/10' : ''}
                  `}
                >
                  <div className="w-11 h-11 rounded-full bg-slate-100 flex items-center justify-center text-slate-500 font-bold shrink-0 border border-slate-200 group-hover:border-blue-200 transition-colors">
                    {contact.name?.charAt(0) || 'U'}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between">
                      <h4 className="font-bold text-slate-900 text-sm">{contact.name}</h4>
                      <span className="text-[10px] text-slate-400 bg-slate-50 px-1.5 py-0.5 rounded-md">{contact.role === 'student' ? contact.className || 'تلميذ' : 'أستاذ'}</span>
                    </div>
                    <p className="text-xs text-slate-500 truncate mt-0.5">{contact.massarId || contact.email}</p>
                  </div>
                  {contact.phone && (
                    <a 
                      href={`https://wa.me/${contact.phone.replace(/\s+/g, '')}`} 
                      target="_blank" 
                      rel="noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="p-2 text-emerald-500 hover:bg-emerald-50 rounded-lg transition-colors ml-2"
                      title="واتساب"
                    >
                      <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
                        <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
                      </svg>
                    </a>
                  )}
                </button>
              </div>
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
              {selectedUser.phone && (
                <a 
                  href={`https://wa.me/${selectedUser.phone.replace(/\s+/g, '')}`} 
                  target="_blank" 
                  rel="noreferrer"
                  className="flex items-center gap-2 px-4 py-2 bg-emerald-50 text-emerald-600 rounded-xl font-bold text-xs hover:bg-emerald-100 transition-all border border-emerald-100 shadow-sm"
                >
                  <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
                    <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
                  </svg>
                  <span>واتساب</span>
                </a>
              )}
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
