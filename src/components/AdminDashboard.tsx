import React, { useState, useEffect } from 'react';
import { 
  Users, UserPlus, BookOpen, GraduationCap, 
  Settings, Save, Trash2, Key, Download, Plus, ChevronLeft,
  Edit, X, Upload, Printer, FileText, Sparkles
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import * as XLSX from 'xlsx';
import { api } from '../services/api';
import { printStudentList } from '../lib/printUtils';

export function AdminDashboard({ initialTab }: { initialTab?: 'teachers' | 'students' | 'classes' | 'dashboard' | 'residency' | 'admin-stats' | 'attendance' }) {
  const [activeTab, setActiveTab] = useState<'teachers' | 'students' | 'classes' | 'dashboard' | 'residency' | 'admin-stats' | 'attendance'>(initialTab || 'dashboard');
  const [teachers, setTeachers] = useState<any[]>([]);
  const [students, setStudents] = useState<any[]>([]);
  const [classes, setClasses] = useState<any[]>([]);
  const [attendanceLogs, setAttendanceLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [importData, setImportData] = useState('');
  const [editingTeacher, setEditingTeacher] = useState<any>(null);
  const [editingStudent, setEditingStudent] = useState<any>(null);
  const [classFilter, setClassFilter] = useState<string>('all');
  const [statsData, setStatsData] = useState({
    onlineTeachers: 0,
    onlineStudents: 0,
    totalLessons: 0,
    totalExams: 0
  });

  useEffect(() => {
    if (initialTab) {
      setActiveTab(initialTab);
    }
  }, [initialTab]);

  useEffect(() => {
    fetchData();
  }, [activeTab]);

  const fetchData = async () => {
    setLoading(true);
    const currentUser = JSON.parse(localStorage.getItem('currentUser') || '{}');
    const adminId = currentUser.adminId || currentUser.id;
    
    if (!adminId) {
      console.warn("No adminId available yet for fetching data");
      setLoading(false);
      return;
    }

    try {
      // Always fetch classes as they are needed for most tabs
      const fetchedClasses = await api.getClasses(adminId);
      if (Array.isArray(fetchedClasses)) {
        setClasses(fetchedClasses);
      } else {
        setClasses([]);
      }

      // Fetch teachers for dashboard, stats, attendance, teachers, or classes
      if (['dashboard', 'admin-stats', 'attendance', 'teachers', 'classes'].includes(activeTab)) {
        const teachersData = await api.getUsers('teacher');
        if (Array.isArray(teachersData)) {
          setTeachers(teachersData.filter((t: any) => t.adminId === adminId));
        } else {
          setTeachers([]);
        }
      }

      // Fetch students for dashboard, stats, attendance, students, or classes
      if (['dashboard', 'admin-stats', 'attendance', 'students', 'classes'].includes(activeTab)) {
        const studentsData = await api.getUsers('student');
        if (Array.isArray(studentsData)) {
          setStudents(studentsData.filter((s: any) => s.adminId === adminId));
        } else {
          setStudents([]);
        }
      }

      if (activeTab === 'attendance') {
        const snapA = await api.getAttendance();
        setAttendanceLogs(snapA);
      }

      if (activeTab === 'admin-stats') {
        const lessons = await api.getLessons();
        const exams = await api.getExams();
        const now = new Date().getTime();
        
        // Use the already fetched and filtered data if available, otherwise fetch
        let tData = teachers;
        let sData = students;
        
        if (tData.length === 0) {
          const rawTeachers = await api.getUsers('teacher');
          tData = rawTeachers.filter((t: any) => t.adminId === adminId);
        }
        if (sData.length === 0) {
          const rawStudents = await api.getUsers('student');
          sData = rawStudents.filter((s: any) => s.adminId === adminId);
        }

        const onlineTeachersCount = tData.filter((t: any) => t.lastActive && (now - new Date(t.lastActive).getTime()) < 600000).length;
        const onlineStudentsCount = sData.filter((s: any) => s.lastActive && (now - new Date(s.lastActive).getTime()) < 600000).length;

        setStatsData({
          onlineTeachers: onlineTeachersCount,
          onlineStudents: onlineStudentsCount,
          totalLessons: lessons.length,
          totalExams: exams.length
        });
      }
    } catch (error) {
      console.error("Fetch error:", error);
    }
    setLoading(false);
  };

  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleAddTeacher = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isSubmitting) return;
    setIsSubmitting(true);

    const f = new FormData(e.currentTarget);
    const name = f.get('name') as string;
    const username = (f.get('username') as string)?.trim().toLowerCase();
    const email = f.get('email') as string;
    const subject = f.get('subject') as string;
    const phone = f.get('phone') as string;

    try {
      const currentUser = JSON.parse(localStorage.getItem('currentUser') || '{}');
      if (editingTeacher) {
        const assignedClasses = Array.from(f.getAll('assignedClasses')) as string[];
        
        await api.updateUser(editingTeacher.id, {
          name,
          username,
          email,
          subject,
          phone,
          assignedClasses,
          role: 'teacher'
        });

        setEditingTeacher(null);
      } else {
        const assignedClasses = Array.from(f.getAll('assignedClasses')) as string[];
        const generatedPwd = Math.random().toString(36).slice(-8); 
        
        await api.createUser({
          name,
          username,
          email,
          password: generatedPwd,
          tempPassword: generatedPwd,
          subject,
          phone,
          role: 'teacher',
          adminId: currentUser.adminId || currentUser.id,
          assignedClasses,
          createdAt: new Date().toISOString()
        });
      }
      await fetchData();
      (e.target as HTMLFormElement).reset();
      alert(editingTeacher ? "تم تحديث بيانات الأستاذ بنجاح" : "تم إضافة الأستاذ بنجاح");
    } catch (error) {
      console.error("Error saving teacher:", error);
      alert("حدث خطأ أثناء حفظ بيانات الأستاذ. يرجى المحاولة مرة أخرى.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAddClass = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isSubmitting) return;
    const currentUser = JSON.parse(localStorage.getItem('currentUser') || '{}');
    const adminId = currentUser.adminId || currentUser.id;
    if (!adminId) return;
    
    setIsSubmitting(true);
    const f = new FormData(e.currentTarget);
    try {
      await api.createClass({
        name: f.get('name'),
        teacherId: '',
        teacherName: 'غير محدد',
        adminId: adminId
      });
      await fetchData();
      (e.target as HTMLFormElement).reset();
    } catch (error) {
      console.error("Error adding class:", error);
      alert("حدث خطأ أثناء إضافة القسم");
    } finally {
      setIsSubmitting(false);
    }
  };

  const assignTeacherToClass = async (classId: string, teacherId: string) => {
    try {
      const teacher = teachers.find(t => t.id === teacherId);
      if (teacher) {
        const currentRaw = teacher.assignedClasses || [];
        const currentAssigned = Array.isArray(currentRaw) ? currentRaw : (typeof currentRaw === 'string' ? JSON.parse(currentRaw || '[]') : []);
        if (!currentAssigned.includes(classId)) {
          await api.updateUser(teacherId, {
            ...teacher,
            assignedClasses: [...currentAssigned, classId]
          });
        }
      }
      fetchData();
    } catch (error) {
       alert("Error assigning");
    }
  };

  const assignStudentToClass = async (studentId: string, classId: string, className: string) => {
    try {
      const student = students.find(s => s.id === studentId);
      await api.updateUser(studentId, { ...student, classId, className });
      fetchData();
    } catch (error) {
      alert("Error assigning student");
    }
  };

  const handleAddOrEditStudent = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const firstName = f.get('firstName') as string;
    const lastName = f.get('lastName') as string;
    const birthPlace = f.get('birthPlace') as string;
    const phone = f.get('phone') as string;
    const name = `${lastName} ${firstName}`.trim();
    const massarId = f.get('massarId') as string;
    const gender = f.get('gender') as string;
    const birthDate = f.get('birthDate') as string;
    const classId = f.get('classId') as string;
    const targetClass = classes.find(c => c.id === classId);
    const className = targetClass ? targetClass.name : "";
    
    const currentUser = JSON.parse(localStorage.getItem('currentUser') || '{}');
    const adminId = currentUser.adminId || currentUser.id;
    if (!adminId) return;

    try {
      if (editingStudent?.id) {
        await api.updateUser(editingStudent.id, {
          ...editingStudent,
          name, firstName, lastName, birthPlace, massarId, gender, birthDate, classId, className, phone
        });
      } else {
        const generatedPwd = Math.random().toString(36).slice(-8);
        await api.createUser({
          name, firstName, lastName, birthPlace, massarId, gender, birthDate, classId, className, phone,
          role: 'student',
          adminId: adminId,
          createdAt: new Date().toISOString(),
          password: generatedPwd,
          tempPassword: generatedPwd
        });
      }
      setEditingStudent(null);
      await fetchData();
      (e.target as HTMLFormElement).reset();
    } catch (e) {
      console.error("Error saving student:", e);
      alert("خطأ في الحفظ");
    }
  };

  const handleDeleteAllStudents = async () => {
    if (confirm("هل أنت متأكد من حذف جميع سجلات التلاميذ؟ لا يمكن التراجع عن هذه الخطوة.")) {
      setLoading(true);
      try {
        const studentIds = students.map(s => s.id);
        for (const sid of studentIds) {
          await api.deleteUser(sid);
        }
        setStudents([]);
        alert("تم حذف جميع التلاميذ بنجاح");
        await fetchData();
      } catch (err) {
        console.error("Delete All Error:", err);
        alert("حدث خطأ أثناء محاولة الحذف الجماعي");
      }
      setLoading(false);
    }
  };

  const handleImportStudents = async () => {
    const lines = importData.split('\n').filter(l => l.trim());
    setLoading(true);
    const currentUser = JSON.parse(localStorage.getItem('currentUser') || '{}');
    const adminId = currentUser.adminId || currentUser.id;
    
    // Fetch existing students for lookup
    const existingUsers = await api.getUsers('student');
    const existingMap = new Map();
    existingUsers.forEach((u: any) => {
      if (u.massarId) existingMap.set(u.massarId, u);
    });

    let count = 0;
    for (const line of lines) {
      const parts = line.split(/[،,]/).map(s => s.trim());
      if (parts.length >= 2) {
        const lastName = parts[0];
        const firstName = parts[1];
        const massarId = parts[2] || '';
        const name = `${lastName} ${firstName}`.trim();
        
        const existing = existingMap.get(massarId);
        const data = {
          id: existing?.id,
          name,
          firstName,
          lastName,
          massarId,
          role: 'student',
          adminId: adminId,
          updatedAt: new Date().toISOString(),
          gender: 'ذكور' 
        };

        try {
          if (existing) {
            await api.updateUser(existing.id, {
              ...data,
              password: existing.password
            });
          } else {
            const generatedPwd = Math.random().toString(36).slice(-8);
            await api.createUser({
              ...data,
              password: generatedPwd,
              tempPassword: generatedPwd,
              createdAt: new Date().toISOString()
            });
          }
          count++;
        } catch (e) {
          console.error("Import error line:", line, e);
        }
      }
    }
    setImportData('');
    setShowImport(false);
    fetchData();
    alert(`تم استيراد/تحديث ${count} تلاميذ بنجاح`);
    setLoading(false);
  };

  const handleExcelImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (evt) => {
      setLoading(true);
      try {
        const bstr = evt.target?.result;
        const wb = XLSX.read(bstr, { type: 'binary' });
        
        // Clear existing classes and reset teacher assignments using batches
        const cleanUp = async () => {
          const currentUser = JSON.parse(localStorage.getItem('currentUser') || '{}');
          const adminIdSafe = currentUser.adminId || currentUser.id;
          if (!adminIdSafe) return;

          // Delete all classes for this admin
          for (const c of classes) {
            await api.deleteClass(c.id);
          }

          // Reset all teachers for this admin
          for (const t of teachers) {
            await api.updateUser(t.id, { ...t, assignedClasses: [] });
          }
        };

        await cleanUp();
        
        // Fetch existing students to preserve their passwords (in SQL we can just update)
        const currentUser = JSON.parse(localStorage.getItem('currentUser') || '{}');
        const adminId = currentUser.adminId || currentUser.id;
        if (!adminId) {
          alert("خطأ: لم يتم العثور على معرف المدير");
          setLoading(false);
          return;
        }

        const allStudents = await api.getUsers('student');
        const myStudents = allStudents.filter((s: any) => s.adminId === adminId);
        const existingStudentsMap = new Map();
        myStudents.forEach((s: any) => {
          if (s.massarId) existingStudentsMap.set(s.massarId, s);
        });

        // Use a local copy to track newly created classes during this import batch
        let currentClasses: any[] = [];

        // Loop through all sheets
        for (const wsname of wb.SheetNames) {
          const ws = wb.Sheets[wsname];
          const fullData = XLSX.utils.sheet_to_json(ws, { header: 1, defval: "" }) as any[][];

          if (fullData.length < 11) continue;

          // Get Class Name from C8 (Row 8, Column C -> index 7, 2)
          let className = "";
          if (fullData[7] && fullData[7][2]) {
            className = fullData[7][2].toString().trim();
          }

          // Try to get Teacher Name from Row 9 or 10 if present (often index 8, 2 or similar)
          let sheetTeacherName = "";
          for (let rowIdx = 6; rowIdx < 10; rowIdx++) {
            const row = fullData[rowIdx];
            if (!row) continue;
            for (let colIdx = 0; colIdx < row.length; colIdx++) {
              const val = row[colIdx]?.toString() || "";
              if (val.includes("الأستاذ") || val.includes("المدرس")) {
                sheetTeacherName = row[colIdx + 1]?.toString().trim() || row[colIdx]?.split(":")[1]?.trim() || "";
              }
            }
          }

          // Header row search (usually row 11 -> index 10)
          let headersIdx = 9;
          for (let j = 8; j < 12; j++) {
            if (fullData[j]?.some(h => h?.toString().includes("مسار") || h?.toString().includes("الاسم"))) {
              headersIdx = j;
              break;
            }
          }
          
          const headers = fullData[headersIdx] || [];
          let massarIdx = -1; 
          let lastNameIdx = -1;   
          let firstNameIdx = -1;
          let nameIdx = -1;   
          let genderIdx = -1; 
          let birthIdx = -1;  
          let birthPlaceIdx = -1;

          headers.forEach((h, idx) => {
            const val = h?.toString().trim();
            if (!val) return;
            if (val.includes("رقم") || val.includes("مسار")) massarIdx = idx;
            if (val.includes("النسب")) lastNameIdx = idx;
            if (val.includes("الإسم") || (val.includes("الاسم") && !val.includes("كامل"))) firstNameIdx = idx;
            if (val.includes("الاسم الكامل")) nameIdx = idx;
            if (val.includes("الجنس") || val.includes("النوع")) genderIdx = idx;
            if (val.includes("تاريخ") || val.includes("الإزدياد") || val.includes("الازدياد")) birthIdx = idx;
            if (val.includes("مكان")) birthPlaceIdx = idx;
          });

          // Fallback indexes if not found
          if (massarIdx === -1) massarIdx = 1;
          if (nameIdx === -1 && lastNameIdx === -1) nameIdx = 2;
          if (genderIdx === -1) genderIdx = 3;
          if (birthIdx === -1) birthIdx = 4;
          
          // Data rows start after headers
          for (let i = headersIdx + 1; i < fullData.length; i++) {
            const row = fullData[i];
            if (!row || row.length < 2) continue;

            const massarId = row[massarIdx]?.toString().trim();
            if (!massarId || massarId === "رقم مسار" || massarId.length < 5) continue;

            const lastName = lastNameIdx !== -1 ? row[lastNameIdx]?.toString().trim() : "";
            const firstName = firstNameIdx !== -1 ? row[firstNameIdx]?.toString().trim() : "";
            const name = nameIdx !== -1 ? row[nameIdx]?.toString().trim() : `${lastName} ${firstName}`.trim();
            const gender = genderIdx !== -1 ? row[genderIdx]?.toString().trim() : "";
            const birthPlace = birthPlaceIdx !== -1 ? row[birthPlaceIdx]?.toString().trim() : "";
            let birthDate = row[birthIdx];
            
            // Excel numeric date handling
            if (typeof birthDate === 'number') {
              const date = new Date(Math.round((birthDate - 25569) * 86400 * 1000));
              birthDate = date.toLocaleDateString('ar-MA');
            } else {
              birthDate = birthDate?.toString().trim();
            }

            if (name && massarId) {
              const targetClassName = className || wsname;
              
              // Ensure class exists in 'classes' collection
              let existingClass = currentClasses.find(c => c.name === targetClassName);
              let classId = "";

              if (!existingClass) {
                // Find teacher by name if found in sheet
                let matchedTeacherId = "";
                let matchedTeacherName = sheetTeacherName || "غير محدد";
                
                if (sheetTeacherName) {
                    const normalizedSheetName = sheetTeacherName.replace(/[أإآ]/g, 'ا').replace(/\s+/g, '').trim();
                    const teacher = teachers.find(t => {
                        const normalizedTName = t.name.replace(/[أإآ]/g, 'ا').replace(/\s+/g, '').trim();
                        return normalizedTName.includes(normalizedSheetName) || normalizedSheetName.includes(normalizedTName);
                    });
                    if (teacher) {
                        matchedTeacherId = teacher.id;
                        matchedTeacherName = teacher.name;
                    }
                }

                const newClass = await api.createClass({
                  name: targetClassName,
                  teacherId: matchedTeacherId,
                  teacherName: matchedTeacherName,
                  adminId: adminId
                });
                classId = newClass.id;
                existingClass = { id: classId, name: targetClassName };
                currentClasses.push(existingClass);

                // Update teacher's assigned classes if teacher found
                if (matchedTeacherId) {
                    const teacher = teachers.find(t => t.id === matchedTeacherId);
                    if (teacher) {
                        const currentRaw = teacher.assignedClasses || [];
                        const currentAssigned = Array.isArray(currentRaw) ? currentRaw : (typeof currentRaw === 'string' ? JSON.parse(currentRaw || '[]') : []);
                        if (!currentAssigned.includes(classId)) {
                             await api.updateUser(matchedTeacherId, {
                                ...teacher,
                                assignedClasses: [...currentAssigned, classId]
                            });
                        }
                    }
                }
              } else {
                classId = existingClass.id;
              }

              const existingStudent = existingStudentsMap.get(massarId);
              const generatedPwd = existingStudent?.password || Math.random().toString(36).slice(-8);
              
              const studentData = {
                name,
                firstName,
                lastName,
                massarId,
                username: massarId,
                gender: gender || '',
                birthDate: birthDate || '',
                birthPlace: birthPlace || '',
                className: targetClassName,
                classId: classId,
                role: 'student',
                adminId: adminId,
                updatedAt: new Date().toISOString(),
                password: generatedPwd,
                tempPassword: generatedPwd
              };

              if (existingStudent) {
                await api.updateUser(existingStudent.id, studentData);
              } else {
                await api.createUser({
                  ...studentData,
                  createdAt: new Date().toISOString()
                });
              }
            }
          }
        }
        setClasses(currentClasses);
        fetchData();
        setShowImport(false);
        alert("تم استيراد كافة البيانات بنجاح من جميع الأوراق");
      } catch (err: any) {
        console.error("Excel import error:", err);
        alert("خطأ في قراءة ملف الإكسيل أو الاتصال بالخادم");
      }
      setLoading(false);
    };
    reader.readAsBinaryString(file);
  };

  const [pwdModal, setPwdModal] = useState<{ isOpen: boolean; userId: string; userName: string; currentPwd?: string }>({ 
    isOpen: false, userId: '', userName: '' 
  });

  const handleSetPassword = async (pwd: string) => {
    try {
      const user = teachers.find(t => t.id === pwdModal.userId);
      await api.updateUser(pwdModal.userId, { ...user, password: pwd, tempPassword: pwd });
      setPwdModal({ ...pwdModal, isOpen: false });
      fetchData();
    } catch (e) {
      alert("خطأ في التعيين");
    }
  };

  const generateRandomPwd = () => {
    const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
    let res = "";
    for (let i = 0; i < 8; i++) res += chars.charAt(Math.floor(Math.random() * chars.length));
    return res;
  };

  const [deleteConfirm, setDeleteConfirm] = useState<{ isOpen: boolean, type: 'user' | 'class', id: string, name?: string }>({
    isOpen: false,
    type: 'user',
    id: ''
  });

  const handleDeleteUser = async (id: string, name?: string) => {
    setDeleteConfirm({ isOpen: true, type: 'user', id, name });
  };

  const handleDeleteClass = async (id: string) => {
    setDeleteConfirm({ isOpen: true, type: 'class', id });
  };

  const confirmDelete = async () => {
    const { type, id } = deleteConfirm;
    setDeleteConfirm(prev => ({ ...prev, isOpen: false }));
    setLoading(true);

    try {
      if (type === 'user') {
        await api.deleteUser(id);
        if (editingTeacher?.id === id) setEditingTeacher(null);
        if (editingStudent?.id === id) setEditingStudent(null);
        await fetchData();
      } else {
        if (!id) return;
        await api.deleteClass(id);
        
        // Classes logic for resetting students/teachers
        const studentsInClass = students.filter(s => s.classId === id);
        for (const s of studentsInClass) {
          await api.updateUser(s.id, { ...s, classId: '', className: 'غير محدد' });
        }

        const teachersWithClass = teachers.filter(t => {
          const assigned = Array.isArray(t.assignedClasses) ? t.assignedClasses : (typeof t.assignedClasses === 'string' ? JSON.parse(t.assignedClasses || '[]') : []);
          return assigned.includes(id);
        });
        for (const t of teachersWithClass) {
          const assigned = Array.isArray(t.assignedClasses) ? t.assignedClasses : (typeof t.assignedClasses === 'string' ? JSON.parse(t.assignedClasses || '[]') : []);
          await api.updateUser(t.id, {
            ...t,
            assignedClasses: assigned.filter((cid: string) => cid !== id)
          });
        }

        await fetchData();
        alert("تم حذف القسم بنجاح");
      }
    } catch (e) {
      console.error("Delete error:", e);
      alert("حدث خطأ أثناء الحذف. يرجى المحاولة مرة أخرى.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500 text-right" dir="rtl">
      {/* Delete Confirmation Modal */}
      <AnimatePresence>
        {deleteConfirm.isOpen && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-6 bg-slate-900/60 backdrop-blur-md">
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }} 
              animate={{ scale: 1, opacity: 1 }} 
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-white rounded-[40px] w-full max-w-md p-10 card-shadow shadow-2xl relative overflow-hidden text-center"
            >
              <div className="absolute top-0 right-0 w-32 h-32 bg-red-50 rounded-full -mr-16 -mt-16 opacity-50" />
              
              <div className="w-20 h-20 bg-red-100 rounded-3xl flex items-center justify-center text-red-600 mx-auto mb-6 relative">
                <Trash2 size={40} />
              </div>

              <h2 className="text-2xl font-black text-slate-900 mb-2 relative">هل أنت متأكد؟</h2>
              <p className="text-slate-500 mb-8 relative font-medium leading-relaxed">
                {deleteConfirm.type === 'user' 
                  ? `أنت على وشك حذف حساب ${deleteConfirm.name || 'هذا المستخدم'} نهائياً. لا يمكن التراجع عن هذا الإجراء.`
                  : "سيتم حذف هذا القسم وتحديث بيانات جميع التلاميذ والأساتذة المرتبطين به."}
              </p>
              
              <div className="flex gap-4 relative">
                <button 
                  onClick={confirmDelete}
                  className="flex-1 px-6 py-4 bg-red-600 text-white rounded-2xl font-bold hover:bg-red-700 transition-all shadow-lg shadow-red-600/20"
                >
                  حذف نهائي
                </button>
                <button 
                  onClick={() => setDeleteConfirm(prev => ({ ...prev, isOpen: false }))}
                  className="flex-1 px-6 py-4 bg-slate-100 text-slate-600 rounded-2xl font-bold hover:bg-slate-200 transition-all"
                >
                  إلغاء
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Password Management Modal */}
      <AnimatePresence>
        {pwdModal.isOpen && (
          <div className="fixed inset-0 z-[70] flex items-center justify-center p-6 bg-slate-900/60 backdrop-blur-md">
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }} 
              animate={{ scale: 1, opacity: 1 }} 
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-white rounded-[40px] w-full max-w-md p-10 card-shadow shadow-2xl relative overflow-hidden"
            >
              <div className="absolute top-0 right-0 w-32 h-32 bg-blue-50 rounded-full -mr-16 -mt-16 opacity-50" />
              
              <h2 className="text-2xl font-black text-slate-900 mb-2 relative">إدارة كلمة المرور</h2>
              <p className="text-sm text-slate-500 mb-8 relative font-medium">للأستاذ: <span className="text-blue-600 font-bold">{pwdModal.userName}</span></p>
              
              <div className="space-y-6 relative">
                <div className="space-y-2 text-right">
                  <label className="text-xs font-bold text-slate-400 mr-2">كلمة المرور الحالية/الجديدة</label>
                  <div className="relative">
                    <input 
                      id="pwd-input"
                      type="text" 
                      defaultValue={pwdModal.currentPwd || ''} 
                      className="w-full px-6 py-4 rounded-2xl bg-slate-50 border-none outline-none focus:ring-2 focus:ring-blue-600 font-mono text-lg tracking-wider" 
                    />
                    <button 
                      onClick={() => {
                        const input = document.getElementById('pwd-input') as HTMLInputElement;
                        if (input) input.value = generateRandomPwd();
                      }}
                      className="absolute left-2 top-2 p-2 bg-white text-blue-600 rounded-xl shadow-sm hover:bg-blue-50 transition-colors"
                    >
                      توليد تلقائي
                    </button>
                  </div>
                </div>

                <div className="flex gap-4">
                  <button 
                    onClick={() => setPwdModal({ ...pwdModal, isOpen: false })} 
                    className="flex-1 py-4 font-bold text-slate-400 hover:text-slate-600"
                  >
                    إلغاء
                  </button>
                  <button 
                    onClick={() => {
                      const input = document.getElementById('pwd-input') as HTMLInputElement;
                      if (input) handleSetPassword(input.value);
                    }} 
                    className="flex-1 py-4 bg-blue-600 text-white rounded-2xl font-bold shadow-xl shadow-blue-600/20"
                  >
                    حفظ التغييرات
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
      <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
        <div>
          <h1 className="text-2xl lg:text-3xl font-black text-slate-800">
            {activeTab === 'dashboard' ? 'لوحة القيادة' : 
             activeTab === 'teachers' ? 'إدارة الأساتذة' : 
             activeTab === 'students' ? 'إدارة التلاميذ' : 
             activeTab === 'admin-stats' ? 'الإحصائيات العامة' :
             activeTab === 'attendance' ? 'تتبع الغيابات' :
             'إدارة الأقسام'}
          </h1>
          <p className="text-slate-500 text-sm lg:text-base mt-1">
            {activeTab === 'dashboard' ? 'نظرة عامة على إحصائيات المؤسسة' : 
             activeTab === 'teachers' ? 'إدارة الطاقم التربوي وتعيين الحسابات' : 
             activeTab === 'students' ? 'إدارة التلاميذ وتوزيعهم على الأقسام' : 
             activeTab === 'admin-stats' ? 'تحليل الأداء ونشاط المستخدمين' :
             activeTab === 'attendance' ? 'متابعة سجلات غياب وتأخر التلاميذ' :
             'إدارة الأقسام وتعيين الأساتذة المشرفين'}
          </p>
        </div>
        <div className="w-full lg:w-auto overflow-x-auto no-scrollbar pb-1 -mb-1">
          <div className="flex bg-white p-1 rounded-2xl lg:rounded-3xl card-shadow border border-slate-100 whitespace-nowrap min-w-max">
            <button onClick={() => setActiveTab('dashboard')} className={`px-4 lg:px-6 py-2.5 lg:py-3 rounded-xl lg:rounded-2xl text-[10px] lg:text-sm font-black transition-all ${activeTab === 'dashboard' ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/20' : 'text-slate-400 hover:text-slate-600'}`}>الرئيسية</button>
            <button onClick={() => setActiveTab('teachers')} className={`px-4 lg:px-6 py-2.5 lg:py-3 rounded-xl lg:rounded-2xl text-[10px] lg:text-sm font-black transition-all ${activeTab === 'teachers' ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/20' : 'text-slate-400 hover:text-slate-600'}`}>الأساتذة</button>
            <button onClick={() => setActiveTab('students')} className={`px-4 lg:px-6 py-2.5 lg:py-3 rounded-xl lg:rounded-2xl text-[10px] lg:text-sm font-black transition-all ${activeTab === 'students' ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/20' : 'text-slate-400 hover:text-slate-600'}`}>التلاميذ</button>
            <button onClick={() => setActiveTab('classes')} className={`px-4 lg:px-6 py-2.5 lg:py-3 rounded-xl lg:rounded-2xl text-[10px] lg:text-sm font-black transition-all ${activeTab === 'classes' ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/20' : 'text-slate-400 hover:text-slate-600'}`}>الأقسام</button>
            <button onClick={() => setActiveTab('attendance')} className={`px-4 lg:px-6 py-2.5 lg:py-3 rounded-xl lg:rounded-2xl text-[10px] lg:text-sm font-black transition-all ${activeTab === 'attendance' ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/20' : 'text-slate-400 hover:text-slate-600'}`}>الغيابات</button>
            <button onClick={() => setActiveTab('admin-stats')} className={`px-4 lg:px-6 py-2.5 lg:py-3 rounded-xl lg:rounded-2xl text-[10px] lg:text-sm font-black transition-all ${activeTab === 'admin-stats' ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/20' : 'text-slate-400 hover:text-slate-600'}`}>الإحصائيات</button>
            <button onClick={() => setActiveTab('residency')} className={`px-4 lg:px-6 py-2.5 lg:py-3 rounded-xl lg:rounded-2xl text-[10px] lg:text-sm font-black transition-all ${activeTab === 'residency' ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/20' : 'text-slate-400 hover:text-slate-600'}`}>الإقامة</button>
          </div>
        </div>
      </div>

      {activeTab === 'attendance' && (
        <div className="space-y-6">
           <div className="bg-white rounded-[32px] lg:rounded-[40px] shadow-sm border border-slate-100 overflow-hidden">
              <div className="p-4 lg:p-8 border-b border-slate-50 flex items-center justify-between">
                 <h2 className="text-lg lg:text-xl font-black text-slate-800">سجل الغيابات والتأخرات</h2>
                 <div className="text-[10px] lg:text-xs text-slate-400 font-bold">آخر 50 تقرير</div>
              </div>
              <div className="overflow-x-auto no-scrollbar">
                 <table className="w-full text-right min-w-[800px]">
                    <thead className="bg-slate-50 border-b border-slate-100">
                       <tr>
                          <th className="px-6 py-4 text-[10px] lg:text-xs font-black text-slate-400 uppercase">التاريخ والفترة</th>
                          <th className="px-6 py-4 text-[10px] lg:text-xs font-black text-slate-400 uppercase">القسم</th>
                          <th className="px-6 py-4 text-[10px] lg:text-xs font-black text-slate-400 uppercase">الأستاذ</th>
                          <th className="px-6 py-4 text-[10px] lg:text-xs font-black text-slate-400 uppercase">الإحصائيات</th>
                          <th className="px-6 py-4 text-[10px] lg:text-xs font-black text-slate-400 uppercase">التفاصيل</th>
                       </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-50">
                       {attendanceLogs.map((log, idx) => {
                         const absents = log.records?.filter((r: any) => r.status === 'absent').length || 0;
                         const lates = log.records?.filter((r: any) => r.status === 'late').length || 0;
                         return (
                           <tr key={`${log.id}-${idx}`} className="hover:bg-slate-50/50 transition-colors">
                              <td className="px-6 py-5">
                                 <div className="text-sm font-bold text-slate-800">{log.date}</div>
                                 <div className="text-[10px] text-slate-400">
                                   {log.session === 'morning_1' ? 'الحصة 1 ص' : 
                                    log.session === 'morning_2' ? 'الحصة 2 ص' : 
                                    log.session === 'afternoon_1' ? 'الحصة 3 م' : 'الحصة 4 م'}
                                 </div>
                              </td>
                              <td className="px-6 py-5">
                                 <div className="text-sm font-bold text-blue-600 bg-blue-50 px-3 py-1 rounded-lg inline-block">{log.className}</div>
                              </td>
                              <td className="px-6 py-5">
                                 <div className="text-sm font-bold text-slate-800">{log.teacherName}</div>
                              </td>
                              <td className="px-6 py-5 text-xs">
                                 <div className="flex gap-4">
                                    <span className="text-red-500 font-bold">غياب: {absents}</span>
                                    <span className="text-amber-500 font-bold">تأخر: {lates}</span>
                                 </div>
                              </td>
                              <td className="px-6 py-5">
                                 <button 
                                   onClick={() => {
                                     // Modal for details could be added
                                     alert(JSON.stringify(log.records, null, 2));
                                   }}
                                   className="text-xs font-bold text-blue-500 hover:underline"
                                 >
                                    عرض القائمة
                                 </button>
                              </td>
                           </tr>
                         );
                       })}
                       {attendanceLogs.length === 0 && (
                         <tr>
                            <td colSpan={5} className="px-6 py-20 text-center text-slate-400 font-bold italic">
                               لا توجد تقارير غياب مسجلة حالياً
                            </td>
                         </tr>
                       )}
                    </tbody>
                 </table>
              </div>
           </div>
        </div>
      )}

      {activeTab === 'dashboard' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 lg:gap-8">
          <motion.div 
            initial={{ y: 20, opacity: 0 }} 
            animate={{ y: 0, opacity: 1 }} 
            onClick={() => setActiveTab('teachers')}
            className="bg-white p-6 lg:p-8 rounded-[32px] lg:rounded-[40px] card-shadow border border-slate-100 group hover:border-blue-200 transition-all cursor-pointer"
          >
            <div className="w-12 h-12 lg:w-16 lg:h-16 bg-blue-50 text-blue-600 rounded-2xl lg:rounded-3xl flex items-center justify-center mb-4 lg:mb-6 group-hover:scale-110 transition-transform">
              <Users size={24} className="lg:hidden" />
              <Users size={32} className="hidden lg:block" />
            </div>
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-slate-400 font-bold text-xs lg:text-sm mb-1">إجمالي الأساتذة</h3>
                <div className="text-4xl lg:text-5xl font-black text-slate-900">{teachers.length}</div>
              </div>
              <div className="bg-blue-600 p-2 rounded-xl text-white opacity-0 group-hover:opacity-100 transition-opacity">
                <ChevronLeft size={20} />
              </div>
            </div>
          </motion.div>

          <motion.div 
            initial={{ y: 20, opacity: 0 }} 
            animate={{ y: 0, opacity: 1 }} 
            transition={{ delay: 0.1 }} 
            onClick={() => setActiveTab('students')}
            className="bg-white p-6 lg:p-8 rounded-[32px] lg:rounded-[40px] card-shadow border border-slate-100 group hover:border-indigo-200 transition-all cursor-pointer"
          >
            <div className="w-12 h-12 lg:w-16 lg:h-16 bg-indigo-50 text-indigo-600 rounded-2xl lg:rounded-3xl flex items-center justify-center mb-4 lg:mb-6 group-hover:scale-110 transition-transform">
              <GraduationCap size={24} className="lg:hidden" />
              <GraduationCap size={32} className="hidden lg:block" />
            </div>
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-slate-400 font-bold text-xs lg:text-sm mb-1">إجمالي التلاميذ</h3>
                <div className="text-4xl lg:text-5xl font-black text-slate-900">{students.length}</div>
              </div>
              <div className="bg-indigo-600 p-2 rounded-xl text-white opacity-0 group-hover:opacity-100 transition-opacity">
                <ChevronLeft size={20} />
              </div>
            </div>
          </motion.div>

          <motion.div 
            initial={{ y: 20, opacity: 0 }} 
            animate={{ y: 0, opacity: 1 }} 
            transition={{ delay: 0.2 }} 
            onClick={() => setActiveTab('classes')}
            className="bg-white p-6 lg:p-8 rounded-[32px] lg:rounded-[40px] card-shadow border border-slate-100 group hover:border-emerald-200 transition-all cursor-pointer sm:col-span-2 lg:col-span-1"
          >
            <div className="w-12 h-12 lg:w-16 lg:h-16 bg-emerald-50 text-emerald-600 rounded-2xl lg:rounded-3xl flex items-center justify-center mb-4 lg:mb-6 group-hover:scale-110 transition-transform">
              <BookOpen size={24} className="lg:hidden" />
              <BookOpen size={32} className="hidden lg:block" />
            </div>
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-slate-400 font-bold text-xs lg:text-sm mb-1">إجمالي الأقسام</h3>
                <div className="text-4xl lg:text-5xl font-black text-slate-900">{classes.length}</div>
              </div>
              <div className="bg-emerald-600 p-2 rounded-xl text-white opacity-0 group-hover:opacity-100 transition-opacity">
                <ChevronLeft size={20} />
              </div>
            </div>
          </motion.div>
        </div>
      )}

      {activeTab === 'teachers' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            <div className="lg:col-span-1">
              <div className="bg-white p-6 rounded-[32px] card-shadow border border-slate-100">
                <h3 className="text-lg font-bold text-slate-800 mb-6 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <UserPlus className="text-blue-600" /> 
                    {editingTeacher ? 'تعديل بيانات الأستاذ' : 'إضافة أستاذ جديد'}
                  </div>
                  {editingTeacher && (
                    <button onClick={() => setEditingTeacher(null)} className="text-slate-400 hover:text-red-500">
                      <X size={20} />
                    </button>
                  )}
                </h3>
                <form className="space-y-4" onSubmit={handleAddTeacher}>
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-400 mr-2">الاسم الكامل</label>
                    <input name="name" required defaultValue={editingTeacher?.name || ''} key={editingTeacher?.id || 'new'} placeholder="اسم الأستاذ" className="w-full px-5 py-4 rounded-2xl bg-slate-50 border-none outline-none focus:ring-2 focus:ring-blue-500 text-sm" />
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-400 mr-2">اسم المستخدم (للدخول)</label>
                    <input name="username" required defaultValue={editingTeacher?.username || ''} key={editingTeacher?.id ? `username-${editingTeacher.id}` : 'username-new'} placeholder="اسم المستخدم" className="w-full px-5 py-4 rounded-2xl bg-slate-50 border-none outline-none focus:ring-2 focus:ring-blue-500 text-sm" />
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-400 mr-2">البريد الإلكتروني (اختياري)</label>
                    <input name="email" type="email" defaultValue={editingTeacher?.email || ''} key={editingTeacher?.id ? `email-${editingTeacher.id}` : 'email-new'} placeholder="البريد الإلكتروني" className="w-full px-5 py-4 rounded-2xl bg-slate-50 border-none outline-none focus:ring-2 focus:ring-blue-500 text-sm" />
                  </div>
                  
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-400 mr-2">المادة المدرسة</label>
                    <input name="subject" required defaultValue={editingTeacher?.subject || ''} key={editingTeacher?.id ? `subject-${editingTeacher.id}` : 'subject-new'} placeholder="مثال: الرياضيات، اللغة العربية..." className="w-full px-5 py-4 rounded-2xl bg-slate-50 border-none outline-none focus:ring-2 focus:ring-blue-500 text-sm" />
                  </div>
                  
                  <div className="space-y-2 font-sans" dir="ltr">
                    <label className="text-xs font-bold text-slate-400 mr-2 block text-right" dir="rtl">رقم الهاتف (واتساب)</label>
                    <input name="phone" defaultValue={editingTeacher?.phone || ''} key={editingTeacher?.id ? `phone-${editingTeacher.id}` : 'phone-new'} placeholder="212600000000" className="w-full px-5 py-4 rounded-2xl bg-slate-50 border-none outline-none focus:ring-2 focus:ring-emerald-500 text-sm" />
                  </div>
                  
                  <div className="space-y-2">
                    <div className="grid grid-cols-2 gap-2 bg-slate-50 p-4 rounded-2xl max-h-40 overflow-y-auto">
                      {classes.map((c, idx) => (
                        <label key={`${c.id}-${idx}`} className="flex items-center gap-2 p-2 hover:bg-white rounded-xl transition-colors cursor-pointer">
                          <input 
                            type="checkbox" 
                            name="assignedClasses" 
                            value={c.id} 
                            defaultChecked={editingTeacher ? (Array.isArray(editingTeacher.assignedClasses) ? editingTeacher.assignedClasses.includes(c.id) : (typeof editingTeacher.assignedClasses === 'string' ? JSON.parse(editingTeacher.assignedClasses || '[]').includes(c.id) : false)) : false}
                            className="rounded text-blue-600 focus:ring-blue-500"
                          />
                          <span className="text-xs font-bold text-slate-600">{c.name}</span>
                        </label>
                      ))}
                      {classes.length === 0 && <p className="col-span-2 text-center text-slate-400 text-xs py-2">لا توجد أقسام بعد</p>}
                    </div>
                  </div>

                  <button 
                    type="submit"
                    className="w-full py-4 bg-blue-600 text-white rounded-2xl font-bold shadow-xl shadow-blue-600/20 hover:bg-blue-700 transition-all"
                  >
                    {editingTeacher ? 'حفظ التعديلات' : 'إضافة الأستاذ'}
                  </button>
                </form>
              </div>
            </div>

            <div className="lg:col-span-2">
              <div className="bg-white rounded-[32px] card-shadow border border-slate-100 overflow-hidden">
                <div className="overflow-x-auto no-scrollbar">
                  <table className="w-full text-right min-w-[900px]">
                    <thead className="bg-slate-50 text-slate-400 text-[10px] uppercase font-black tracking-widest">
                      <tr>
                        <th className="px-6 py-5 text-right">الأستاذ والمواد</th>
                        <th className="px-6 py-5 text-right">المعلومات</th>
                        <th className="px-6 py-5 text-right">اسم المستخدم</th>
                        <th className="px-6 py-5 text-right">الحساب</th>
                        <th className="px-6 py-5 text-right">كلمة المرور</th>
                        <th className="px-6 py-5 text-center">التحكم</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {teachers.map((t) => (
                        <tr key={t.id} className="hover:bg-slate-50 transition-colors group">
                          <td className="px-6 py-5">
                            <div className="font-bold text-slate-900">{t.name}</div>
                            <div className="flex flex-wrap gap-1 mt-2">
                              {(Array.isArray(t.assignedClasses) ? t.assignedClasses : (typeof t.assignedClasses === 'string' ? JSON.parse(t.assignedClasses || '[]') : [])).map((cid: string, cidx: number) => {
                                const c = classes.find(c => c.id === cid);
                                return c ? (
                                  <span key={`${cid}-${cidx}`} className="px-2 py-0.5 bg-blue-100 text-blue-700 rounded-md text-[9px] font-black">
                                    {c.name}
                                  </span>
                                ) : null;
                              })}
                            </div>
                          </td>
                          <td className="px-6 py-5">
                            <div className="text-xs font-bold text-blue-600 mb-1">{t.subject || 'غير محدد'}</div>
                            <div className="text-[10px] text-slate-400">{t.phone || 'بدون هاتف'}</div>
                          </td>
                          <td className="px-6 py-5 text-sm font-bold text-slate-700">{t.username || '-'}</td>
                          <td className="px-6 py-5 text-sm text-slate-500">{t.email || '-'}</td>
                                  <td className="px-6 py-5">
                            <div className="flex items-center gap-2">
                              <span className="px-3 py-1.5 bg-emerald-50 text-emerald-700 rounded-lg text-[10px] font-bold border border-emerald-100">
                                {t.tempPassword || '---'}
                              </span>
                              {!t.tempPassword && (
                                <button 
                                  onClick={() => setPwdModal({ isOpen: true, userId: t.id, userName: t.name, currentPwd: '' })}
                                  className="p-1.5 bg-blue-50 text-blue-600 rounded-lg hover:bg-blue-100"
                                >
                                  <Key size={12} />
                                </button>
                              )}
                            </div>
                          </td>
                          <td className="px-6 py-5 text-center">
                            <div className="flex items-center justify-center gap-2">
                              <button 
                                onClick={() => setEditingTeacher(t)}
                                className="p-2.5 text-blue-600 bg-blue-50 hover:bg-blue-600 hover:text-white rounded-xl transition-all shadow-sm active:scale-95 border border-blue-100"
                              >
                                <Edit size={16} />
                              </button>
                              <button 
                                onClick={() => handleDeleteUser(t.id, t.name)}
                                className="p-2.5 text-red-600 bg-red-50 hover:bg-red-600 hover:text-white rounded-xl transition-all shadow-sm active:scale-95 border border-red-100"
                              >
                                <Trash2 size={16} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
           </div>
        </div>
      )}

      {activeTab === 'classes' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
           <div className="lg:col-span-1">
              <div className="bg-white p-6 rounded-[32px] card-shadow border border-slate-100">
                <h3 className="text-lg font-bold text-slate-800 mb-6 flex items-center gap-3">
                  <BookOpen className="text-blue-600" /> إضافة قسم جديد
                </h3>
                <form className="space-y-4" onSubmit={handleAddClass}>
                  <input name="name" required placeholder="اسم القسم (مثال: 3/3)" className="w-full px-5 py-4 rounded-2xl bg-slate-50 border-none outline-none focus:ring-2 focus:ring-blue-500 text-sm" />
                  <button 
                    type="submit" 
                    disabled={isSubmitting}
                    className={`w-full py-4 text-white rounded-2xl font-bold shadow-lg transition-all ${isSubmitting ? 'bg-slate-400 cursor-not-allowed' : 'bg-blue-600 shadow-blue-600/20 hover:bg-blue-700'}`}
                  >
                    {isSubmitting ? (
                      <div className="flex items-center justify-center gap-2">
                        <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                        جاري الإضافة...
                      </div>
                    ) : (
                      'تأكيد القسم'
                    )}
                  </button>
                </form>
              </div>
           </div>
           <div className="lg:col-span-2">
              <div className="bg-white rounded-[32px] card-shadow border border-slate-100 overflow-hidden">
                <table className="w-full text-right">
                  <thead className="bg-slate-50 text-slate-400 text-[10px] uppercase font-bold tracking-widest">
                    <tr>
                      <th className="px-6 py-4 text-right">اسم القسم</th>
                      <th className="px-6 py-4 text-right">عدد التلاميذ</th>
                      <th className="px-6 py-4 text-right">الأساتذة والشركاء</th>
                      <th className="px-6 py-4 text-center">إسناد أستاذ إضافي</th>
                      <th className="px-6 py-4 text-center">حذف</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {classes.map((c, idx) => (
                      <tr key={`${c.id}-${idx}`} className="hover:bg-slate-50 transition-colors group">
                        <td className="px-6 py-4 font-bold text-slate-900">{c.name}</td>
                        <td className="px-6 py-4">
                           <span className="bg-slate-100 text-slate-600 px-3 py-1 rounded-full text-xs font-bold">
                              {students.filter(s => s.classId === c.id || s.className === c.name).length} تلميذ
                           </span>
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex flex-wrap gap-2">
                            {teachers.filter(t => {
                              const assigned = Array.isArray(t.assignedClasses) ? t.assignedClasses : (typeof t.assignedClasses === 'string' ? JSON.parse(t.assignedClasses || '[]') : []);
                              return assigned.includes(c.id);
                            }).map((teacher, idx) => (
                              <div key={`${teacher.id}-${idx}`} className="flex flex-col bg-slate-50 border border-slate-100 p-2 rounded-xl">
                                <span className="text-[10px] font-bold text-slate-900 leading-tight">{teacher.name}</span>
                                <span className="text-[9px] text-blue-600 font-medium">{teacher.subject || 'بدون مادة'}</span>
                              </div>
                            ))}
                            {teachers.filter(t => {
                              const assigned = Array.isArray(t.assignedClasses) ? t.assignedClasses : (typeof t.assignedClasses === 'string' ? JSON.parse(t.assignedClasses || '[]') : []);
                              return assigned.includes(c.id);
                            }).length === 0 && (
                              <span className="text-xs text-slate-400">لم يتم تعيين أساتذة بعد</span>
                            )}
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <select 
                            className="w-full bg-slate-50 border-none rounded-xl text-[10px] p-2"
                            onChange={(e) => {
                              if (e.target.value) {
                                assignTeacherToClass(c.id, e.target.value);
                                e.target.value = "";
                              }
                            }}
                            defaultValue=""
                          >
                             <option value="">+ إضافة أستاذ...</option>
                             {teachers.filter(t => {
                               const assigned = Array.isArray(t.assignedClasses) ? t.assignedClasses : (typeof t.assignedClasses === 'string' ? JSON.parse(t.assignedClasses || '[]') : []);
                               return !assigned.includes(c.id);
                             }).map(t => (
                               <option key={t.id} value={t.id}>{t.name} ({t.subject || 'بدون مادة'})</option>
                             ))}
                          </select>
                        </td>
                        <td className="px-6 py-4 text-center">
                          <div className="flex items-center justify-center gap-2">
                            <button 
                              onClick={() => {
                                const classStudents = students.filter(s => s.classId === c.id || s.className === c.name);
                                printStudentList(classStudents, c.name);
                              }}
                              className="p-2 text-indigo-500 hover:bg-indigo-50 rounded-lg transition-colors border border-indigo-100"
                              title="طباعة لائحة التلاميذ"
                            >
                              <Printer size={16} />
                            </button>
                            <button 
                              onClick={() => handleDeleteClass(c.id)}
                              className="flex items-center gap-1 px-3 py-1.5 text-red-600 bg-red-50 hover:bg-red-100 rounded-xl transition-all text-[10px] font-bold border border-red-100"
                            >
                              <Trash2 size={14} />
                              <span>حذف القسم</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
           </div>
        </div>
      )}

      {activeTab === 'admin-stats' && (
        <div className="space-y-8">
           <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              <motion.div 
                initial={{ scale: 0.95, opacity: 0 }} 
                animate={{ scale: 1, opacity: 1 }}
                className="bg-white p-6 rounded-[32px] card-shadow border border-slate-100 hover:border-emerald-200 transition-all"
              >
                 <div className="w-12 h-12 bg-emerald-50 text-emerald-600 rounded-2xl flex items-center justify-center mb-4">
                    <Users size={24} />
                 </div>
                 <h4 className="text-slate-400 text-xs font-bold mb-1">الأساتذة المتصلون</h4>
                 <div className="text-3xl font-black text-slate-800">{statsData.onlineTeachers}</div>
                 <p className="text-[10px] text-slate-400 mt-2">نشطون حالياً في المنصة</p>
              </motion.div>

              <motion.div 
                initial={{ scale: 0.95, opacity: 0 }} 
                animate={{ scale: 1, opacity: 1 }}
                transition={{ delay: 0.1 }}
                className="bg-white p-6 rounded-[32px] card-shadow border border-slate-100 hover:border-blue-200 transition-all"
              >
                 <div className="w-12 h-12 bg-blue-50 text-blue-600 rounded-2xl flex items-center justify-center mb-4">
                    <GraduationCap size={24} />
                 </div>
                 <h4 className="text-slate-400 text-xs font-bold mb-1">التلاميذ المتصلون</h4>
                 <div className="text-3xl font-black text-slate-800">{statsData.onlineStudents}</div>
                 <p className="text-[10px] text-slate-400 mt-2">متصلون في هذه اللحظة</p>
              </motion.div>

              <motion.div 
                initial={{ scale: 0.95, opacity: 0 }} 
                animate={{ scale: 1, opacity: 1 }}
                transition={{ delay: 0.2 }}
                className="bg-white p-6 rounded-[32px] card-shadow border border-slate-100 hover:border-indigo-200 transition-all"
              >
                 <div className="w-12 h-12 bg-indigo-50 text-indigo-600 rounded-2xl flex items-center justify-center mb-4">
                    <BookOpen size={24} />
                 </div>
                 <h4 className="text-slate-400 text-xs font-bold mb-1">إجمالي الدروس</h4>
                 <div className="text-3xl font-black text-slate-800">{statsData.totalLessons}</div>
                 <p className="text-[10px] text-slate-400 mt-2">دروس منشورة في المنصة</p>
              </motion.div>

              <motion.div 
                initial={{ scale: 0.95, opacity: 0 }} 
                animate={{ scale: 1, opacity: 1 }}
                transition={{ delay: 0.3 }}
                className="bg-white p-6 rounded-[32px] card-shadow border border-slate-100 hover:border-orange-200 transition-all"
              >
                 <div className="w-12 h-12 bg-orange-50 text-orange-600 rounded-2xl flex items-center justify-center mb-4">
                    <FileText size={24} />
                 </div>
                 <h4 className="text-slate-400 text-xs font-bold mb-1">إجمالي الامتحانات</h4>
                 <div className="text-3xl font-black text-slate-800">{statsData.totalExams}</div>
                 <p className="text-[10px] text-slate-400 mt-2">امتحانات وتقييمات مجرية</p>
              </motion.div>
           </div>

           <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white p-8 rounded-[40px] card-shadow border border-slate-100">
                 <h3 className="text-lg font-bold text-slate-800 mb-6">النشاط الأخير للأساتذة</h3>
                 <div className="space-y-4">
                    {teachers
                      .filter(t => t.lastActive)
                      .sort((a, b) => new Date(b.lastActive).getTime() - new Date(a.lastActive).getTime())
                      .slice(0, 5)
                      .map((t, idx) => {
                        const lastActive = new Date(t.lastActive).getTime();
                        const isOnline = (new Date().getTime() - lastActive) < 600000;
                        return (
                          <div key={`${t.id}-${idx}`} className="flex items-center justify-between p-4 bg-slate-50 rounded-2xl">
                             <div className="flex items-center gap-3">
                                <div className={`w-2 h-2 rounded-full ${isOnline ? 'bg-emerald-500 animate-pulse' : 'bg-slate-300'}`} />
                                <div>
                                   <div className="text-sm font-bold text-slate-800">{t.name}</div>
                                   <div className="text-[10px] text-slate-400">{t.subject}</div>
                                </div>
                             </div>
                             <div className="text-left">
                                <div className="text-[10px] font-bold text-slate-500">آخر ظهور</div>
                                <div className="text-[10px] text-slate-400" dir="ltr">{new Date(t.lastActive).toLocaleString('ar-MA')}</div>
                             </div>
                          </div>
                        );
                      })}
                    {teachers.filter(t => t.lastActive).length === 0 && (
                      <p className="text-center text-slate-400 py-10 font-bold italic">لا يوجد سجل نشاط متاح</p>
                    )}
                 </div>
              </div>

              <div className="bg-white p-8 rounded-[40px] card-shadow border border-slate-100">
                 <h3 className="text-lg font-bold text-slate-800 mb-6">توزيع الدروس حسب المادة</h3>
                 <div className="space-y-4">
                    {Array.from(new Set(teachers.map(t => t.subject).filter(Boolean))).slice(0, 6).map((sub: any) => (
                      <div key={sub} className="space-y-1">
                         <div className="flex justify-between text-[11px] font-bold text-slate-600">
                            <span>{sub}</span>
                            <span>{Math.floor(Math.random() * 10) + 1} درس</span>
                         </div>
                         <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                            <div className="h-full bg-blue-500 rounded-full" style={{ width: `${Math.floor(Math.random() * 70) + 30}%` }} />
                         </div>
                      </div>
                    ))}
                 </div>
              </div>
           </div>
        </div>
      )}

      {activeTab === 'residency' && (
        <div className="bg-white p-20 rounded-[40px] card-shadow border border-slate-100 text-center">
          <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="space-y-6">
            <div className="w-24 h-24 bg-orange-50 text-orange-600 rounded-[32px] flex items-center justify-center mx-auto mb-6">
              <Download size={48} />
            </div>
            <h2 className="text-2xl font-bold text-slate-800">إدارة الإقامة (قيد التطوير)</h2>
            <p className="text-slate-500 max-w-md mx-auto">هذا القسم سيتيح لك إدارة غرف الإقامة وتوزيع التلاميذ عليها في النسخة القادمة.</p>
          </motion.div>
        </div>
      )}

      {activeTab === 'students' && (
        <div className="space-y-6">
           <div className="bg-white p-4 lg:p-8 rounded-[32px] lg:rounded-[40px] card-shadow border border-slate-100 flex flex-col gap-6">
              <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
                <div className="flex items-center gap-4 w-full sm:w-auto">
                  <div className="w-12 h-12 bg-blue-50 text-blue-600 rounded-2xl flex items-center justify-center shrink-0">
                    <Users size={24} />
                  </div>
                  <div>
                    <h3 className="text-lg lg:text-xl font-black text-slate-800">لائحة التلاميذ</h3>
                    <p className="text-xs text-slate-400 font-bold">إدارة التلاميذ وتوزيعهم</p>
                  </div>
                </div>
                
                <div className="flex items-center gap-3 bg-slate-50 px-4 py-2 rounded-2xl w-full sm:w-auto overflow-hidden">
                  <span className="text-[10px] lg:text-xs font-black text-slate-400 whitespace-nowrap">القسم:</span>
                  <select 
                    value={classFilter} 
                    onChange={(e) => setClassFilter(e.target.value)}
                    className="bg-transparent border-none text-[10px] lg:text-xs font-black text-slate-700 focus:ring-0 w-full"
                  >
                    <option value="all">جميع الأقسام</option>
                    {classes.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </div>
              </div>

               <div className="flex flex-wrap gap-2 lg:gap-3 justify-center sm:justify-end">
                <button 
                  onClick={() => setEditingStudent({ id: '', name: '', firstName: '', lastName: '', massarId: '', gender: 'ذكور', birthDate: '', birthPlace: '', classId: '', className: '' })}
                  className="flex items-center gap-2 bg-slate-100 text-slate-700 px-4 lg:px-6 py-2.5 lg:py-3.5 rounded-xl lg:rounded-2xl text-[10px] lg:text-sm font-black hover:bg-slate-200 transition-all active:scale-95"
                >
                  <Plus size={16} /> إضافة يدوي
                </button>
                <button 
                  onClick={() => {
                    const filtered = students.filter(s => classFilter === 'all' || s.classId === classFilter);
                    const classTitle = classFilter === 'all' ? 'جميع الأقسام' : classes.find(c => c.id === classFilter)?.name || 'القسم';
                    printStudentList(filtered, classTitle);
                  }}
                  className="flex items-center gap-2 bg-indigo-50 text-indigo-700 px-4 lg:px-6 py-2.5 lg:py-3.5 rounded-xl lg:rounded-2xl text-[10px] lg:text-sm font-black hover:bg-indigo-100 transition-all active:scale-95"
                >
                  <Printer size={16} /> طباعة اللائحة
                </button>
                <div className="relative">
                  <input 
                    type="file" 
                    accept=".xlsx, .xls" 
                    onChange={handleExcelImport}
                    className="absolute inset-0 opacity-0 cursor-pointer"
                  />
                  <button 
                    className="flex items-center gap-2 bg-blue-600 text-white px-4 lg:px-6 py-2.5 lg:py-3.5 rounded-xl lg:rounded-2xl text-[10px] lg:text-sm font-black shadow-lg shadow-blue-600/20 active:scale-95"
                  >
                    <Upload size={16} /> استيراد Excel
                  </button>
                </div>
                <button 
                  onClick={handleDeleteAllStudents}
                  className="flex items-center gap-2 bg-red-50 text-red-600 px-4 lg:px-6 py-2.5 lg:py-3.5 rounded-xl lg:rounded-2xl text-[10px] lg:text-sm font-black hover:bg-red-100 transition-all active:scale-95"
                >
                  <Trash2 size={16} /> حذف الكل
                </button>
              </div>
           </div>
           
           {(showImport || editingStudent) && (
             <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 lg:p-6 bg-slate-900/60 backdrop-blur-md">
                <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="bg-white rounded-[32px] lg:rounded-[40px] w-full max-w-2xl p-6 lg:p-10 card-shadow shadow-2xl max-h-[90vh] overflow-y-auto no-scrollbar">
                   {showImport ? (
                     <>
                       <div className="flex items-center justify-between mb-8" dir="rtl">
                         <h2 className="text-xl lg:text-2xl font-black text-slate-900">استيراد لائحة التلاميذ</h2>
                         <button onClick={() => setShowImport(false)} className="text-slate-400 hover:text-red-500 transition-colors p-2"><X /></button>
                       </div>
                       <p className="text-[10px] lg:text-xs text-slate-500 mb-6 font-bold text-right" dir="rtl">أدخل البيانات بتنسيق: النسب، الإسم، رقم مسار (كل تلميذ في سطر)</p>
                       <textarea 
                        value={importData}
                        onChange={(e) => setImportData(e.target.value)}
                        rows={8} 
                        placeholder="أحمد، محمد، R123456789&#10;علي، سارة، K987654321" 
                        className="w-full px-5 py-4 rounded-2xl bg-slate-50 border-none outline-none focus:ring-2 focus:ring-emerald-500 text-sm font-medium resize-none mb-6 text-right" 
                        dir="rtl"
                      />
                       <div className="flex gap-4">
                          <button onClick={() => setShowImport(false)} className="flex-1 py-4 font-black text-slate-400 hover:text-slate-600">إلغاء</button>
                          <button onClick={handleImportStudents} className="flex-1 py-4 bg-emerald-600 text-white rounded-2xl font-black shadow-lg shadow-emerald-600/20 active:scale-95">بدء الاستيراد</button>
                       </div>
                     </>
                   ) : (
                     <>
                        <div className="flex items-center justify-between mb-8" dir="rtl">
                          <h2 className="text-xl lg:text-2xl font-black text-slate-900">{editingStudent.id ? 'تعديل بيانات تلميذ' : 'إضافة تلميذ جديد'}</h2>
                          <button onClick={() => setEditingStudent(null)} className="text-slate-400 hover:text-red-500 transition-colors p-2"><X /></button>
                        </div>
                        <form onSubmit={handleAddOrEditStudent} className="space-y-6 text-right" dir="rtl">
                           <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-6">
                              <div className="space-y-2">
                                <label className="text-xs font-bold text-slate-400 mr-2">النسب</label>
                                <input name="lastName" required defaultValue={editingStudent.lastName} placeholder="النسب" className="w-full px-5 py-4 rounded-2xl bg-slate-50 border-none outline-none focus:ring-2 focus:ring-blue-500 text-sm" />
                              </div>
                              <div className="space-y-2">
                                <label className="text-xs font-bold text-slate-400 mr-2">الإسم</label>
                                <input name="firstName" required defaultValue={editingStudent.firstName} placeholder="الإسم" className="w-full px-5 py-4 rounded-2xl bg-slate-50 border-none outline-none focus:ring-2 focus:ring-blue-500 text-sm" />
                              </div>
                              <div className="space-y-2">
                                <label className="text-xs font-bold text-slate-400 mr-2">رقم مسار</label>
                                <input name="massarId" required defaultValue={editingStudent.massarId} className="w-full px-5 py-4 rounded-2xl bg-slate-50 border-none outline-none focus:ring-2 focus:ring-blue-500 text-sm" />
                              </div>
                              <div className="space-y-2">
                                <label className="text-xs font-bold text-slate-400 mr-2">النوع</label>
                                <select name="gender" defaultValue={editingStudent.gender || 'ذكور'} className="w-full px-5 py-4 rounded-2xl bg-slate-50 border-none outline-none focus:ring-2 focus:ring-blue-500 text-sm appearance-none">
                                  <option value="ذكور">ذكر</option>
                                  <option value="إناث">أنثى</option>
                                </select>
                              </div>
                              <div className="space-y-2">
                                <label className="text-xs font-bold text-slate-400 mr-2">تاريخ الازدياد</label>
                                <input name="birthDate" defaultValue={editingStudent.birthDate} placeholder="12/05/2012" className="w-full px-5 py-4 rounded-2xl bg-slate-50 border-none outline-none focus:ring-2 focus:ring-blue-500 text-sm font-mono" />
                              </div>
                              <div className="space-y-2">
                                <label className="text-xs font-bold text-slate-400 mr-2">مكان الازدياد</label>
                                <input name="birthPlace" defaultValue={editingStudent.birthPlace} placeholder="المدينة" className="w-full px-5 py-4 rounded-2xl bg-slate-50 border-none outline-none focus:ring-2 focus:ring-blue-500 text-sm" />
                              </div>
                              <div className="space-y-2 font-sans" dir="ltr">
                                <label className="text-xs font-bold text-slate-400 mr-2 block text-right" dir="rtl">الهاتف (واتساب)</label>
                                <input name="phone" defaultValue={editingStudent.phone} placeholder="212600000000" className="w-full px-5 py-4 rounded-2xl bg-slate-50 border-none outline-none focus:ring-2 focus:ring-emerald-500 text-sm" />
                              </div>
                              <div className="space-y-2">
                                <label className="text-xs font-bold text-slate-400 mr-2">القسم</label>
                                <select name="classId" defaultValue={editingStudent.classId} className="w-full px-5 py-4 rounded-2xl bg-slate-50 border-none outline-none focus:ring-2 focus:ring-blue-500 text-sm appearance-none">
                                  <option value="">غير محدد</option>
                                  {classes.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                                </select>
                              </div>
                           </div>
                           <button type="submit" className="w-full py-5 bg-blue-600 text-white rounded-[24px] font-black shadow-xl shadow-blue-600/20 active:scale-95 transition-all mt-4">{editingStudent.id ? 'حفظ التعديلات' : 'إضافة التلميذ'}</button>
                        </form>
                     </>
                   )}
                </motion.div>
             </div>
           )}

           
           <div className="bg-white rounded-[32px] card-shadow border border-slate-100 overflow-hidden overflow-x-auto">
                <table className="w-full text-right min-w-[1000px]">
                  <thead className="bg-slate-50 text-slate-400 text-[10px] uppercase font-bold tracking-widest border-b border-slate-100">
                    <tr>
                      <th className="px-6 py-4 text-center">ر.ت</th>
                      <th className="px-6 py-4 text-right">الرمز</th>
                      <th className="px-6 py-4 text-right">النسب</th>
                      <th className="px-6 py-4 text-right">الإسم</th>
                      <th className="px-6 py-4 text-center">النوع</th>
                      <th className="px-6 py-4 text-right">تاريخ الإزدياد</th>
                      <th className="px-6 py-4 text-right">مكان الازدياد</th>
                      <th className="px-6 py-4 text-center">القسم</th>
                      <th className="px-6 py-4 text-center">كلمة المرور</th>
                      <th className="px-6 py-4 text-center">الإجراءات</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {students
                      .filter(s => classFilter === 'all' || s.classId === classFilter)
                      .map((s, idx) => (
                      <tr key={`${s.id}-${idx}`} className="hover:bg-slate-50 transition-colors group">
                        <td className="px-6 py-4 text-center font-bold text-slate-300">{idx + 1}</td>
                        <td className="px-6 py-4 text-xs text-slate-500 font-mono">{s.massarId || '---'}</td>
                        <td className="px-6 py-4 font-bold text-slate-900">{s.lastName || s.name?.split(' ')[0] || '---'}</td>
                        <td className="px-6 py-4 font-bold text-slate-900">{s.firstName || s.name?.split(' ')?.slice(1).join(' ') || '---'}</td>
                        <td className="px-6 py-4 text-center">
                           <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${s.gender === 'إناث' || s.gender === 'أنثى' ? 'bg-pink-50 text-pink-600' : 'bg-blue-50 text-blue-600'}`}>
                              {s.gender || '---'}
                           </span>
                        </td>
                        <td className="px-6 py-4 text-xs text-slate-500 font-mono">{s.birthDate || '---'}</td>
                        <td className="px-6 py-4 text-xs text-slate-500">{s.birthPlace || '---'}</td>
                        <td className="px-6 py-4 text-center">
                           <span className="text-xs bg-slate-100 px-3 py-1 rounded-full text-slate-600 font-bold whitespace-nowrap">
                             {s.className || 'غير محدد'}
                           </span>
                        </td>
                        <td className="px-6 py-4 text-center">
                          <div className="px-4 py-1.5 bg-emerald-50 text-emerald-700 rounded-lg text-[10px] font-bold border border-emerald-100">
                             {s.tempPassword || '---'}
                          </div>
                        </td>
                        <td className="px-6 py-4 text-center">
                          <div className="flex items-center justify-center gap-2">
                            {s.phone && (
                              <a 
                                href={`https://wa.me/${s.phone.replace(/\s+/g, '')}`} 
                                target="_blank" 
                                rel="noreferrer"
                                className="p-2 text-emerald-600 bg-emerald-50 hover:bg-emerald-600 hover:text-white rounded-lg transition-all border border-emerald-100" 
                                title="مراسلة عبر واتساب"
                              >
                                <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
                                  <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
                                </svg>
                              </a>
                            )}
                            <button 
                              onClick={() => setEditingStudent(s)}
                              className="flex items-center gap-2 px-3 py-2 text-white bg-blue-600 hover:bg-blue-700 rounded-xl transition-all text-[10px] font-black shadow-lg shadow-blue-600/20 active:scale-95"
                            >
                              <Edit size={14} />
                              <span>تعديل</span>
                            </button>
                            <button 
                              onClick={() => handleDeleteUser(s.id, (s.firstName || '') + ' ' + (s.lastName || ''))}
                              className="flex items-center gap-2 px-3 py-2 text-white bg-red-600 hover:bg-red-700 rounded-xl transition-all text-[10px] font-black shadow-lg shadow-red-600/20 active:scale-95"
                            >
                              <Trash2 size={14} />
                              <span>حذف</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                    {students.length === 0 && (
                      <tr><td colSpan={7} className="p-20 text-center text-slate-300 font-bold italic">لا يوجد تلاميذ حالياً</td></tr>
                    )}
                  </tbody>
                </table>
           </div>
        </div>
      )}
    </div>
  );
}
