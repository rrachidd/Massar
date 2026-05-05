import React, { useState, useEffect } from 'react';
import { Settings, Save, MapPin, School, Calendar, BookOpen, User, Phone, Map, Mail, GraduationCap } from 'lucide-react';
import { motion } from 'motion/react';
import { db } from '../lib/firebase';
import { doc, getDoc, setDoc, updateDoc } from 'firebase/firestore';

interface SettingsManagerProps {
  user: any;
}

export function SettingsManager({ user, globalSettings }: { user: any, globalSettings: any }) {
  const [loading, setLoading] = useState(false);
  const [saved, setSaved] = useState(false);
  
  // Admin Global Settings
  const [adminSettings, setAdminSettings] = useState({
    academyRegion: '',
    directorate: '',
    schoolName: '',
    schoolYear: '2024/2025'
  });

  // User Specific Settings (Teacher/Student)
  const [profileSettings, setProfileSettings] = useState({
    subject: '',
    schoolName: '',
    fullName: user.name || '',
    schoolYear: '2024/2025',
    phone: user.phone || '',
    address: user.address || '',
    birthDate: user.birthDate || '',
    email: user.email || ''
  });

  useEffect(() => {
    const fetchSettings = async () => {
      setLoading(true);
      try {
        if (user.role === 'admin') {
          const docRef = doc(db, 'settings', user.id);
          const docSnap = await getDoc(docRef);
          if (docSnap.exists()) {
            setAdminSettings(docSnap.data() as any);
          }
        }
        
        // Fetch user profile data if it has extra fields in Firestore
        const userRef = doc(db, 'users', user.id);
        const userSnap = await getDoc(userRef);
        if (userSnap.exists()) {
          const ud = userSnap.data();
          setProfileSettings(prev => ({
            ...prev,
            ...ud
          }));
        }
      } catch (e) {
        console.error("Error fetching settings:", e);
      }
      setLoading(false);
    };

    fetchSettings();
  }, [user.id, user.role]);

  const handleSaveAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await setDoc(doc(db, 'settings', user.id), {
        ...adminSettings,
        adminId: user.id
      });
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch (e) {
      alert("Error saving settings");
    }
    setLoading(false);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const { fullName, email, ...otherProfile } = profileSettings;
      await updateDoc(doc(db, 'users', user.id), {
        name: fullName,
        ...otherProfile
      });
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch (e) {
      alert("Error saving profile");
    }
    setLoading(false);
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500 text-right" dir="rtl">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold text-slate-800">الإعدادات</h1>
          <p className="text-slate-500">تخصيص معلومات المنصة والحساب الشخصي</p>
        </div>
        <div className="w-16 h-16 bg-blue-50 text-blue-600 rounded-[30px] flex items-center justify-center">
          <Settings size={32} />
        </div>
      </div>

      {user.role === 'admin' && (
        <form onSubmit={handleSaveAdmin} className="bg-white p-10 rounded-[40px] card-shadow border border-slate-100 space-y-8">
           <h2 className="text-xl font-bold text-slate-800 flex items-center gap-3">
              <School className="text-blue-600" /> إعدادات المؤسسة التعليمية
           </h2>
           
           <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-400 mr-2 flex items-center gap-2">
                  <MapPin size={14} /> الأكاديمية الجهوية
                </label>
                <input 
                  required
                  value={adminSettings.academyRegion}
                  onChange={e => setAdminSettings({...adminSettings, academyRegion: e.target.value})}
                  placeholder="مثال: جهة الدار البيضاء سطات" 
                  className="w-full px-6 py-4 rounded-2xl bg-slate-50 border-none outline-none focus:ring-2 focus:ring-blue-600 text-sm font-medium" 
                />
              </div>

              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-400 mr-2 flex items-center gap-2">
                  <Map size={14} /> المديرية الإقليمية
                </label>
                <input 
                  required
                  value={adminSettings.directorate}
                  onChange={e => setAdminSettings({...adminSettings, directorate: e.target.value})}
                  placeholder="مثال: مديرية النواصر" 
                  className="w-full px-6 py-4 rounded-2xl bg-slate-50 border-none outline-none focus:ring-2 focus:ring-blue-600 text-sm font-medium" 
                />
              </div>

              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-400 mr-2 flex items-center gap-2">
                  <School size={14} /> اسم الثانوية الإعدادية
                </label>
                <input 
                  required
                  value={adminSettings.schoolName}
                  onChange={e => setAdminSettings({...adminSettings, schoolName: e.target.value})}
                  placeholder="اسم المؤسسة التعليمية" 
                  className="w-full px-6 py-4 rounded-2xl bg-slate-50 border-none outline-none focus:ring-2 focus:ring-blue-600 text-sm font-medium" 
                />
              </div>

              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-400 mr-2 flex items-center gap-2">
                  <Calendar size={14} /> الموسم الدراسي
                </label>
                <input 
                  required
                  value={adminSettings.schoolYear}
                  onChange={e => setAdminSettings({...adminSettings, schoolYear: e.target.value})}
                  placeholder="مثال: 2024/2025" 
                  className="w-full px-6 py-4 rounded-2xl bg-slate-50 border-none outline-none focus:ring-2 focus:ring-blue-600 text-sm font-medium" 
                />
              </div>
           </div>

           <div className="pt-4">
              <button 
                type="submit" 
                disabled={loading}
                className="w-full py-5 bg-blue-600 text-white rounded-3xl font-black shadow-xl shadow-blue-600/20 hover:scale-[1.01] active:scale-[0.99] transition-all flex items-center justify-center gap-3"
              >
                {loading ? 'جاري الحفظ...' : saved ? 'تم الحفظ بنجاح ✓' : 'حفظ إعدادات المؤسسة'}
              </button>
           </div>
        </form>
      )}

      {user.role === 'teacher' && (
        <form onSubmit={handleSaveProfile} className="bg-white p-10 rounded-[40px] card-shadow border border-slate-100 space-y-8">
           <h2 className="text-xl font-bold text-slate-800 flex items-center gap-3">
              <User className="text-blue-600" /> المعلومات المهنية والشخصية
           </h2>
           
           <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-400 mr-2 flex items-center gap-2">
                  <User size={14} /> اسم الأستاذ
                </label>
                <input 
                  required
                  value={profileSettings.fullName}
                  onChange={e => setProfileSettings({...profileSettings, fullName: e.target.value})}
                  placeholder="الاسم الكامل" 
                  className="w-full px-6 py-4 rounded-2xl bg-slate-50 border-none outline-none focus:ring-2 focus:ring-blue-600 text-sm font-medium" 
                />
              </div>

              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-400 mr-2 flex items-center gap-2">
                  <BookOpen size={14} /> المادة المدرسة
                </label>
                <input 
                  required
                  value={profileSettings.subject}
                  onChange={e => setProfileSettings({...profileSettings, subject: e.target.value})}
                  placeholder="مثال: الرياضيات" 
                  className="w-full px-6 py-4 rounded-2xl bg-slate-50 border-none outline-none focus:ring-2 focus:ring-blue-600 text-sm font-medium" 
                />
              </div>

              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-400 mr-2 flex items-center gap-2">
                  <School size={14} /> اسم المؤسسة
                </label>
                <input 
                  required
                  value={profileSettings.schoolName}
                  onChange={e => setProfileSettings({...profileSettings, schoolName: e.target.value})}
                  placeholder="اسم المؤسسة التي تدرس بها" 
                  className="w-full px-6 py-4 rounded-2xl bg-slate-50 border-none outline-none focus:ring-2 focus:ring-blue-600 text-sm font-medium" 
                />
              </div>

              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-400 mr-2 flex items-center gap-2">
                  <Calendar size={14} /> الموسم الدراسي
                </label>
                <input 
                  required
                  value={profileSettings.schoolYear}
                  onChange={e => setProfileSettings({...profileSettings, schoolYear: e.target.value})}
                  placeholder="مثال: 2024/2025" 
                  className="w-full px-6 py-4 rounded-2xl bg-slate-50 border-none outline-none focus:ring-2 focus:ring-blue-600 text-sm font-medium" 
                />
              </div>
           </div>

           <div className="pt-4">
              <button 
                type="submit" 
                disabled={loading}
                className="w-full py-5 bg-blue-600 text-white rounded-3xl font-black shadow-xl shadow-blue-600/20"
              >
                {loading ? 'جاري الحفظ...' : saved ? 'تم حفظ الملف الشخصي ✓' : 'تحديث ملف الأستاذ'}
              </button>
           </div>
        </form>
      )}

      {user.role === 'student' && (
        <div className="bg-white p-10 rounded-[40px] card-shadow border border-slate-100 space-y-8">
           <h2 className="text-xl font-bold text-slate-800 flex items-center gap-3">
              <School className="text-emerald-600" /> المعلومات الأكاديمية (غير قابلة للتعديل)
           </h2>
           <div className="grid grid-cols-1 md:grid-cols-2 gap-8 pb-4 border-b border-slate-100">
              <div className="space-y-1">
                 <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">المؤسسة التعليمية</p>
                 <p className="text-base font-bold text-slate-900">{globalSettings?.schoolName || '---'}</p>
              </div>
              <div className="space-y-1">
                 <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">الموسم الدراسي</p>
                 <p className="text-base font-bold text-slate-900">{globalSettings?.schoolYear || '---'}</p>
              </div>
              <div className="space-y-1">
                 <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">القسم</p>
                 <p className="text-base font-bold text-emerald-600">{user.className || 'غير محدد'}</p>
              </div>
              <div className="space-y-1">
                 <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">رقم مسار</p>
                 <p className="text-base font-bold text-slate-900">{user.massarId || '---'}</p>
              </div>
           </div>
           
           <div className="p-4 bg-amber-50 rounded-2xl border border-amber-100">
              <p className="text-xs text-amber-700 font-medium leading-relaxed">
                 ملاحظة: المعلومات الأكاديمية يتم إدارتها من طرف إدارة المؤسسة. في حال وجود خطأ، يرجى مراجعة الإدارة.
              </p>
           </div>
        </div>
      )}

      {user.role === 'student' && (
        <form onSubmit={handleSaveProfile} className="bg-white p-10 rounded-[40px] card-shadow border border-slate-100 space-y-8">
           <h2 className="text-xl font-bold text-slate-800 flex items-center gap-3">
              <GraduationCap className="text-emerald-600" /> المعلومات الشخصية للتلميذ
           </h2>
           
           <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-400 mr-2 flex items-center gap-2">
                  <User size={14} /> الاسم الكامل
                </label>
                <input 
                  required
                  value={profileSettings.fullName}
                  onChange={e => setProfileSettings({...profileSettings, fullName: e.target.value})}
                  placeholder="الاسم الكامل للتلميذ" 
                  className="w-full px-6 py-4 rounded-2xl bg-slate-50 border-none outline-none focus:ring-2 focus:ring-emerald-500 text-sm font-medium" 
                />
              </div>

              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-400 mr-2 flex items-center gap-2">
                  <Calendar size={14} /> تاريخ الميلاد
                </label>
                <input 
                  type="date"
                  value={profileSettings.birthDate}
                  onChange={e => setProfileSettings({...profileSettings, birthDate: e.target.value})}
                  className="w-full px-6 py-4 rounded-2xl bg-slate-50 border-none outline-none focus:ring-2 focus:ring-emerald-500 text-sm font-medium" 
                />
              </div>

              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-400 mr-2 flex items-center gap-2">
                  <Phone size={14} /> رقم الهاتف (أو ولي الأمر)
                </label>
                <input 
                  value={profileSettings.phone}
                  onChange={e => setProfileSettings({...profileSettings, phone: e.target.value})}
                  placeholder="06..." 
                  className="w-full px-6 py-4 rounded-2xl bg-slate-50 border-none outline-none focus:ring-2 focus:ring-emerald-500 text-sm font-medium" 
                />
              </div>

              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-400 mr-2 flex items-center gap-2">
                  <MapPin size={14} /> العنوان الشخصي
                </label>
                <input 
                  value={profileSettings.address}
                  onChange={e => setProfileSettings({...profileSettings, address: e.target.value})}
                  placeholder="العنوان السكني" 
                  className="w-full px-6 py-4 rounded-2xl bg-slate-50 border-none outline-none focus:ring-2 focus:ring-emerald-500 text-sm font-medium" 
                />
              </div>
           </div>

           <div className="pt-4">
              <button 
                type="submit" 
                disabled={loading}
                className="w-full py-5 bg-emerald-600 text-white rounded-3xl font-black shadow-xl shadow-emerald-600/20"
              >
                {loading ? 'جاري الحفظ...' : saved ? 'تم حفظ البيانات ✓' : 'حفظ المعلومات الشخصية'}
              </button>
           </div>
        </form>
      )}
    </div>
  );
}
