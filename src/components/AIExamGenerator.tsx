import React, { useState, useEffect, useRef } from 'react';
import { 
  Sparkles, Send, Download, Printer, Save, 
  RotateCcw, Wand2, Calculator, BookOpen, 
  ChevronRight, Type, Bold, Italic, Underline,
  PlusCircle, MinusCircle, FileText, FileUp, X
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { GoogleGenAI } from "@google/genai";
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { collection, addDoc, getDocs, serverTimestamp, query, where, doc, getDoc } from 'firebase/firestore';

export function AIExamGenerator({ 
  user, 
  embedded = false, 
  onClose,
  initialMode = 'exam',
  initialLanguage = 'ar',
  targetType = 'exam'
}: { 
  user: any, 
  embedded?: boolean, 
  onClose?: () => void,
  initialMode?: 'exam' | 'infographic',
  initialLanguage?: 'ar' | 'fr',
  targetType?: 'exam' | 'lesson'
}) {
  const [generatorMode, setGeneratorMode] = useState<'exam' | 'infographic'>(initialMode);
  const [productionLanguage, setProductionLanguage] = useState<'ar' | 'fr'>(initialLanguage);
  const [loading, setLoading] = useState(false);
  const [generatedExam, setGeneratedExam] = useState<string>('');
  const [selectedPdf, setSelectedPdf] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [formData, setFormData] = useState({
    region: '',
    subject: user.subject || 'الرياضيات',
    school: '',
    level: '',
    assessmentType: '',
    duration: '',
    schoolYear: '2024/2025',
    topics: '',
    classId: 'all'
  });

  const [settings, setSettings] = useState<any>(null);
  const [classes, setClasses] = useState<any[]>([]);

  useEffect(() => {
    fetchSettings();
    fetchClasses();
  }, []);

  const fetchClasses = async () => {
    if (!user?.adminId) return;
    try {
      const snap = await getDocs(query(collection(db, 'classes'), where('adminId', '==', user.adminId)));
      let list = snap.docs.map(d => ({ id: d.id, ...d.data() })) as any[];
      
      // Filter by teacher's assigned classes if applicable
      if (user.role === 'teacher') {
        const userDoc = await getDoc(doc(db, 'users', user.id));
        if (userDoc.exists()) {
          const assigned = userDoc.data().assignedClasses || [];
          list = list.filter(c => assigned.includes(c.id));
        }
      }
      
      setClasses(list);
    } catch (e) {
      console.warn("Could not fetch classes:", e);
    }
  };

  const fetchSettings = async () => {
    if (!user?.adminId) return;
    try {
      const snap = await getDocs(query(collection(db, 'settings'), where('adminId', '==', user.adminId)));
      if (!snap.empty) {
        const s = snap.docs[0].data() as any;
        setSettings(s);
        setFormData(prev => ({
          ...prev,
          region: s.academyRegion || '',
          school: s.schoolName || '',
        }));
      }
    } catch (e) {
      console.warn("Could not fetch settings:", e);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      if (file.type === 'application/pdf') {
        setSelectedPdf(file);
      } else {
        alert('يرجى اختيار ملف PDF فقط');
      }
    }
  };

  async function fileToGenerativePart(file: File) {
    const base64EncodedDataPromise = new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const base64 = (reader.result as string).split(',')[1];
        resolve(base64);
      };
      reader.readAsDataURL(file);
    });
    return {
      inlineData: {
        data: await base64EncodedDataPromise as string,
        mimeType: file.type,
      },
    };
  }

  const generateAIContent = async () => {
    if (!formData.topics && !selectedPdf) {
       alert(generatorMode === 'exam' ? "يرجى إدخال المواضيع أو رفع ملف PDF للمرجعية" : "يرجى إدخال محتوى الدرس أو رفع ملف PDF لاستخراج المعلومات");
       return;
    }

    setLoading(true);
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
      
      const isRTLSubject = ['اللغة العربية', 'التربية الإسلامية', 'الاجتماعيات'].includes(formData.subject);
      const generationLanguage = productionLanguage === 'ar' ? 'العربية' : 'الفرنسية (Français)';
      const isLesson = targetType === 'lesson';

      let promptText = "";

      if (generatorMode === 'exam') {
        promptText = `
          أنت أستاذ خبير في النظام التربوي المغربي. 
          قم بتوليد ${targetType === 'lesson' ? 'درس متكامل' : 'امتحان/تمارين'} بصيغة احترافية جداً باللغة **${generationLanguage}**.
          
          المعلومات الأساسية:
          - المادة: ${formData.subject}
          - المستوى: ${formData.level} (مغربي)
          - النوع: ${isLesson ? 'مادة تعليمية (درس)' : formData.assessmentType}
          - المواضيع المقترحة: ${formData.topics}
          - المدة المقدرة: ${formData.duration}
          - الأكاديمية: ${formData.region}
          - المؤسسة: ${formData.school}

          ${targetType === 'lesson' ? `
          يجب أن يتضمن الدرس:
          1. عنواناً جذاباً ومنظماً.
          2. أهداف التعلم (Objectifs d'apprentissage).
          3. شرحاً مبسطاً ومقسماً إلى فقرات (Axes du cours).
          4. أمثلة توضيحية وتطبيقات تربوية.
          5. ملخصاً مركزاً لأهم المفاهيم.
          ` : `
          يجب أن يتضمن الامتحان:
          1. ترويسة مغربية احترافية ${isRTLSubject ? '(باللغة العربية: المملكة المغربية، وزارة التربية الوطنية...)' : '(باللغة الفرنسية: Royaume du Maroc, Ministère de l\'Éducation Nationale...)'}.
          2. تمارين متدرجة الصعوبة (Exercice 1, 2, 3 + Situation Problème).
          3. توزيع النقط (Le Barème) بشكل واضح لكل سؤال (المجموع على 20 نقطة).
          4. الالتزام بالمصطلحات المغربية الرسمية ${isRTLSubject ? '(فروض محروسة، الدورة، الامتحان الموحد)' : '(Contrôle Continu, Session, Examen Normalisé)'}.
          5. إضافة سلم تنقيط مفصل (Corrigé et Barème) في نهاية الملف.
          `}
          6. اتجاه النص: ${isRTLSubject ? 'من اليمين إلى اليسار (RTL)' : 'من اليسار إلى اليمين (LTR) للمواد العلمية واللغات الأجنبية'}.
          
          استخدم محرر HTML منسق جداً للعرض. استخدم الخطوط العريضة للعناوين والجداول للبيانات.
          ابدأ مباشرة بالمحتوى دون مقدمات برمجية.
        `;
      } else {
        promptText = `
          أنت خبير في التصميم التعليمي والإنفوجرافيك التربوي.
          قم بإعداد إنفوجرافيك تعليمي كامل ${isLesson ? 'لشرح درس' : 'على شكل نشاط طلابي جاهز للإجابة'} باللغة **${generationLanguage}**، يساعد الطلاب على فهم الدرس والتفاعل معه.

          استخرج من الدرس (أو المحتوى المقدم):
          - عنوان الدرس
          - المادة: ${formData.subject}
          - الصف: ${formData.level}
          - الفكرة العامة
          - المفاهيم الأساسية
          - الكلمات المهمة
          - المهارات المطلوبة
          - أهم النقاط التي يجب أن يفهمها الطالب

          ثم أنشئ إنفوجرافيك ${isLesson ? 'درس تعليمي' : 'نشاط طلابي'} كامل يحتوي على:

          1. عنوان ${isLesson ? 'الدرس' : 'النشاط'}: اكتب عنوانًا واضحًا وجذابًا مرتبطًا بالموضوع.
          2. بيانات ${isLesson ? 'الدرس' : 'النشاط'}: أضف خانات صغيرة في أعلى التصميم (اسم الطالب، الصف، المادة، التاريخ).
          3. هدف ${isLesson ? 'الدرس' : 'النشاط'}: اكتب هدفًا واحدًا واضحًا بلغة بسيطة.
          4. تعليمات للطلاب: اكتب 3 تعليمات قصيرة ومباشرة.
          5. ملخص بصري للدرس: لخّص فكرة الدرس في 4 نقاط قصيرة داخل بطاقات أو مربعات جذابة.
          6. المفاهيم الأساسية: اعرض 4 إلى 6 مفاهيم مهمة من الدرس داخل دوائر أو بطاقات صغيرة.
          7. الكلمات المهمة: اكتب 4 إلى 6 كلمات من الدرس، مع معنى مختصر لكل كلمة.
          8. ${isLesson ? 'تطبيقات عملية' : 'أسئلة الفهم'}: اكتب 5 ${isLesson ? 'تمارين تطبيقية' : 'أسئلة متنوعة'} من محتوى الدرس، واترك مساحة فارغة للإجابة تحت كل سؤال.
          9. صح أو خطأ: اكتب 5 عبارات من الدرس مع خانات فارغة.
          10. اختر الإجابة الصحيحة: اكتب 5 أسئلة اختيار من متعدد مع 4 خيارات لكل منها.
          11. أكمل الفراغ: اكتب 5 جمل ناقصة من الدرس.
          12. وصل بين العمودين: اكتب 5 عناصر في العمود الأول و5 في الثاني مع مساحة للوصل.
          13. رتّب الخطوات أو الأفكار: اكتب 4 خطوات بترتيب غير صحيح مع مربعات للترقيم.
          14. نشاط تطبيقي: مهمة عملية قصيرة.
          15. سؤال تفكير: سؤال يربط الدرس بالحياة اليومية.
          16. تقويم ذاتي: جدول (فهمت الفكرة، عرفت الكلمات، أجبت الأسئلة، أحتاج مراجعة) مع خانات (ممتاز، جيد، أحتاج مساعدة).

          تعليمات التصميم المخرجة كـ HTML:
          - استخدم CSS حديث وجذاب مستوحى من صور الإنفوجرافيك التعليمية الاحترافية.
          - استخدم نظام البطاقات (Cards) والمربعات والدوائر الملونة بـ CSS.
          - اجعل التصميم عمودياً يناسب مقاس A4.
          - استخدم الواناً هادئة (باستيل تعليمي).
          - اتجاه النص: ${isRTLSubject ? 'rtl' : 'ltr'}.
          - لا تضف مقدمات أو خاتمة برمجية، ابدأ بكود الـ HTML مباشرة.
          
          المحتوى المرجعي: ${formData.topics}
        `;
      }

      let contents;
      if (selectedPdf) {
        promptText += `\n\nلقد قمت برفع ملف PDF مرفق. يرجى الاعتماد عليه كلياً كمصدر للمعلومات وتوليد المحتوى المطلوب بناءً عليه.`;
        const pdfPart = await fileToGenerativePart(selectedPdf);
        contents = { parts: [pdfPart, { text: promptText }] };
      } else {
        contents = promptText;
      }

      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: contents,
      });

      setGeneratedExam(response.text || '');
    } catch (err) {
      console.error("AI Generation Error:", err);
      alert("فشل التوليد. تأكد من إعدادات المفتاح البرمجي.");
    } finally {
      setLoading(false);
    }
  };

  const handlePrintPdf = () => {
    if (!generatedExam) return;
    const printWindow = window.open('', '_blank');
    if (!printWindow) return;

    const isRTL = ['اللغة العربية', 'التربية الإسلامية', 'الاجتماعيات'].includes(formData.subject);

    printWindow.document.write(`
      <html>
        <head>
          <title>${formData.assessmentType} - ${formData.subject}</title>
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
            ${generatedExam}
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

  const handleDownloadWord = () => {
    if (!generatedExam) return;
    const isRTL = ['اللغة العربية', 'التربية الإسلامية', 'الاجتماعيات'].includes(formData.subject);
    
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
    const sourceHTML = header + generatedExam + footer;

    const blob = new Blob(['\ufeff', sourceHTML], {
      type: 'application/msword'
    });
    
    const fileName = `الامتحان-${formData.subject}-${formData.level}.doc`;
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleSendToStudents = async () => {
    if (!generatedExam) return;
    
    if (formData.classId === '') {
      alert("يرجى اختيار القسم المستهدف أولاً");
      return;
    }

    const isLesson = targetType === 'lesson';
    const collectionName = isLesson ? 'lessons' : 'exams';
    
    // For lessons, try to extract title from the first topic or description
    const title = isLesson 
      ? (`${formData.topics.split('\n')[0] || 'درس جديد'} - ${formData.subject}`)
      : (`${formData.assessmentType || 'امتحان'} - ${formData.subject}`);

    try {
      setLoading(true);
      await addDoc(collection(db, collectionName), {
        title,
        subject: formData.subject,
        teacherId: user.id,
        adminId: user.adminId || '',
        content: generatedExam,
        type: 'ai_generated',
        createdAt: serverTimestamp(),
        date: new Date().toISOString().split('T')[0],
        classId: formData.classId,
        status: 'published',
        ...(isLesson && {
          level: formData.level,
          semester: '1'
        })
      });
      alert(`تم إرسال ${isLesson ? 'الدرس' : 'الامتحان'} بنجاح إلى ${formData.classId === 'all' ? 'جميع الطلاب' : classes.find(c => c.id === formData.classId)?.name || 'القسم'}`);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, collectionName);
    } finally {
      setLoading(false);
    }
  };

  const content = (
    <div className={`flex flex-col h-full bg-[#f8fafc] ${embedded ? '' : 'fixed inset-0 z-[100]'}`} dir="rtl">
      {/* Top Header - Global App Header */}
      <div className="h-16 bg-white border-b border-slate-200 px-6 flex items-center justify-between shrink-0 shadow-sm z-20">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-indigo-600 text-white rounded-xl">
             <Sparkles size={20} />
          </div>
          <h1 className="font-black text-slate-800 text-lg">
            {targetType === 'lesson' ? 'توليد الدروس بالذكاء الاصطناعي' : 'توليد الإمتحانات بالذكاء الاصطناعي'}
          </h1>
        </div>
        
        <div className="flex items-center gap-3">
          {onClose && (
            <button onClick={onClose} className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-50 rounded-lg transition-all">
               <X size={24} />
            </button>
          )}
        </div>
      </div>

      {/* Mode Switcher Tabs */}
      <div className="bg-white border-b border-slate-200 px-6 py-2 flex items-center justify-between shrink-0">
        <div className="flex items-center bg-slate-100 p-1 rounded-xl">
           <button 
             onClick={() => setGeneratorMode('exam')}
             className={`px-6 py-2 rounded-lg text-sm font-bold transition-all flex items-center gap-2 ${generatorMode === 'exam' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
           >
              <FileText size={16} />
              <span>{targetType === 'lesson' ? 'توليد درس متكامل' : 'توليد امتحان'}</span>
           </button>
           <button 
             onClick={() => setGeneratorMode('infographic')}
             className={`px-6 py-2 rounded-lg text-sm font-bold transition-all flex items-center gap-2 ${generatorMode === 'infographic' ? 'bg-white text-emerald-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
           >
              <Sparkles size={16} />
              <span>توليد إنفوجرافيك</span>
           </button>
        </div>

        <div className="flex items-center gap-3">
           <span className="text-xs font-bold text-slate-400">لغة الإنتاج:</span>
           <div className="flex items-center bg-slate-100 p-1 rounded-lg">
              <button 
                onClick={() => setProductionLanguage('ar')}
                className={`px-4 py-1.5 rounded-md text-xs font-bold transition-all ${productionLanguage === 'ar' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-500'}`}
              >العربية</button>
              <button 
                onClick={() => setProductionLanguage('fr')}
                className={`px-4 py-1.5 rounded-md text-xs font-bold transition-all ${productionLanguage === 'fr' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-500'}`}
              >Français</button>
           </div>
        </div>
      </div>

      <div className="flex-1 flex overflow-hidden p-6 gap-6">
        {/* Main Editor Area (Cenral/Left) */}
        <div className="flex-1 flex flex-col min-w-0 gap-6 overflow-hidden">
           {/* Top Tools Row 1 */}
           <div className="flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2 px-4 py-2 bg-[#ecfdf5] text-[#059669] rounded-lg border border-[#d1fae5] text-xs font-bold">
                 <div className="h-4 w-4 rounded-full bg-[#059669] text-white flex items-center justify-center">
                    <span className="text-[10px] leading-none">✎</span>
                 </div>
                 <span>يمكنك النقر على أي مكان في الورقة للتعديل مباشرة</span>
              </div>

              <div className="flex items-center gap-3">
                 <button 
                   onClick={handleDownloadWord}
                   disabled={!generatedExam}
                   className="px-6 py-2 bg-white border border-slate-300 rounded-lg text-sm font-bold text-slate-700 flex items-center gap-2 hover:bg-slate-50 transition-all shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
                 >
                    <Download size={14} className="text-blue-600" />
                    <span>تنزيل Word</span>
                 </button>
                 <button 
                   onClick={handlePrintPdf}
                   disabled={!generatedExam}
                   className="px-6 py-2 bg-white border border-slate-300 rounded-lg text-sm font-bold text-slate-700 flex items-center gap-2 hover:bg-slate-50 transition-all shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
                 >
                    <Printer size={14} className="text-slate-900" />
                    <span>طباعة PDF</span>
                 </button>
              </div>
           </div>

           {/* Toolbar Row 2 */}
           <div className="bg-white p-3 rounded-lg border border-slate-200 shadow-sm flex items-center justify-end gap-6 shrink-0">
              <div className="flex items-center gap-2 mr-auto">
                 <button className="flex items-center gap-2 px-4 py-1.5 bg-blue-50 text-blue-600 rounded-md border border-blue-100 hover:bg-blue-100 transition-all">
                    <Calculator size={14} />
                    <span className="text-xs font-bold">رسم هندسي</span>
                 </button>
              </div>

              <div className="flex items-center gap-3 border-r border-slate-200 pr-6">
                 <div className="flex items-center gap-1">
                    <button className="px-2 py-1 bg-slate-50 hover:bg-slate-100 rounded text-slate-700 text-xs font-bold">-A</button>
                    <button className="px-2 py-1 bg-slate-50 hover:bg-slate-100 rounded text-slate-700 text-xs font-bold">+A</button>
                 </div>
                 
                 <div className="flex items-center gap-1">
                    <button className="p-1.5 hover:bg-slate-50 rounded-md text-slate-700 transition-all border border-transparent hover:border-slate-200"><Underline size={16}/></button>
                    <button className="p-1.5 hover:bg-slate-50 rounded-md text-slate-700 transition-all border border-transparent hover:border-slate-200"><Italic size={16}/></button>
                    <button className="p-1.5 hover:bg-slate-50 rounded-md text-slate-700 transition-all border border-transparent hover:border-slate-200"><Bold size={16}/></button>
                 </div>
                 
                 <span className="text-xs font-bold text-slate-400 mr-2">أدوات التعديل:</span>
              </div>
           </div>

           {/* Document Paper Area */}
           <div className="flex-1 overflow-y-auto bg-slate-200/50 rounded-lg p-8 shadow-inner relative border border-slate-200/60">
              <div 
                className="max-w-[850px] mx-auto bg-white min-h-[1100px] shadow-2xl rounded-sm p-16 relative"
                dir={['اللغة العربية', 'التربية الإسلامية', 'الاجتماعيات'].includes(formData.subject) ? 'rtl' : 'ltr'}
              >
                 {loading && (
                   <div className="absolute inset-0 bg-white/80 backdrop-blur-sm flex flex-col items-center justify-center z-20">
                      <div className="w-12 h-12 border-4 border-emerald-100 border-t-emerald-600 rounded-full animate-spin mb-4" />
                      <p className="text-sm font-bold text-slate-800">
                        {targetType === 'lesson' ? 'جاري توليد الدرس...' : 'جاري توليد الاختبار...'}
                      </p>
                   </div>
                 )}

                 {!generatedExam && !loading && (
                    <div className="h-full flex flex-col items-center justify-center text-center opacity-30 mt-40">
                       <Wand2 size={80} className="text-slate-300 mb-6" />
                       <h3 className="text-xl font-bold text-slate-800">ابدأ بتوليد نموذجك الأول</h3>
                       <p className="text-sm text-slate-500">استخدم القائمة الجانبية لإعداد محتوى الاختبار</p>
                    </div>
                 )}

                 {generatedExam && (
                    <div className="markdown-body text-slate-800 leading-relaxed text-right rtl">
                       <div dangerouslySetInnerHTML={{ __html: generatedExam }} />
                    </div>
                 )}
              </div>
              
              {generatedExam && !loading && (
                <div className="max-w-[850px] mx-auto mt-8 flex justify-center pb-12">
                   <button 
                     onClick={handleSendToStudents}
                     className="px-10 py-4 bg-[#059669] text-white rounded-xl font-bold text-lg flex items-center gap-3 shadow-xl shadow-emerald-600/20 hover:scale-[1.02] active:scale-[0.98] transition-all"
                   >
                      <Send size={20} />
                      <span>{generatorMode === 'exam' ? 'توزيع الفرض على الطلاب' : 'إرسال النشاط للتلاميذ'}</span>
                   </button>
                </div>
              )}
           </div>
        </div>

        {/* Sidebar Settings Card (Right) */}
        <div className="w-[420px] bg-white border border-slate-200 rounded-2xl shadow-xl shadow-slate-200/50 flex flex-col overflow-hidden shrink-0">
           <div className="p-6 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
              <div className="flex items-center gap-3 text-[#059669]">
                 <FileText size={22} strokeWidth={2.5} />
                 <h2 className="text-xl font-black text-slate-800">{generatorMode === 'exam' ? 'معلومات الاختبار' : 'إعداد النشاط'}</h2>
              </div>
           </div>

           <div className="flex-1 overflow-y-auto p-6 space-y-6">
              {/* الولاية */}
              <div className="space-y-1.5 text-right">
                 <label className="text-xs font-black text-slate-500 mr-1">الولاية</label>
                 <div className="relative">
                    <select 
                      value={formData.region}
                      onChange={e => setFormData({...formData, region: e.target.value})}
                      className="w-full px-4 py-2.5 rounded-lg bg-white border border-slate-300 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 outline-none text-sm font-bold text-slate-700 transition-all appearance-none text-right"
                    >
                       <option value="">اختر الجهة...</option>
                       <option value="الدار البيضاء سطات">الدار البيضاء سطات</option>
                       <option value="الرباط سلا القنيطرة">الرباط سلا القنيطرة</option>
                       <option value="مراكش آسفي">مراكش آسفي</option>
                       <option value="فاس مكناس">فاس مكناس</option>
                       <option value="طنجة تطوان الحسيمة">طنجة تطوان الحسيمة</option>
                       <option value="بني ملال خنيفرة">بني ملال خنيفرة</option>
                       <option value="سوس ماسة">سوس ماسة</option>
                       <option value="الشرق">الشرق</option>
                       <option value="درعة تافيلالت">درعة تافيلالت</option>
                       <option value="كلميم واد نون">كلميم واد نون</option>
                       <option value="العيون الساقية الحمراء">العيون الساقية الحمراء</option>
                       <option value="الداخلة وادي الذهب">الداخلة وادي الذهب</option>
                    </select>
                    <div className="absolute inset-y-0 left-3 flex items-center pointer-events-none text-slate-400">
                       <ChevronRight size={16} className="rotate-90" />
                    </div>
                 </div>
              </div>

              {/* المادة */}
              <div className="space-y-1.5 text-right">
                 <label className="text-xs font-black text-slate-500 mr-1">المادة</label>
                 <div className="relative">
                    <select 
                      value={formData.subject}
                      onChange={e => setFormData({...formData, subject: e.target.value})}
                      className="w-full px-4 py-2.5 rounded-lg bg-white border border-slate-300 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 outline-none text-sm font-bold text-slate-700 transition-all appearance-none text-right"
                    >
                       <option value="الرياضيات">الرياضيات</option>
                       <option value="العلوم الفيزيائية">العلوم الفيزيائية</option>
                       <option value="علوم الحياة والأرض">علوم الحياة والأرض</option>
                       <option value="اللغة العربية">اللغة العربية</option>
                       <option value="اللغة الفرنسية">اللغة الفرنسية</option>
                       <option value="الاجتماعيات">الاجتماعيات</option>
                       <option value="التربية الإسلامية">التربية الإسلامية</option>
                    </select>
                    <div className="absolute inset-y-0 left-3 flex items-center pointer-events-none text-slate-400">
                       <ChevronRight size={16} className="rotate-90" />
                    </div>
                 </div>
              </div>

              {/* اسم المؤسسة */}
              <div className="space-y-1.5 text-right">
                 <label className="text-xs font-black text-slate-500 mr-1">اسم المؤسسة</label>
                 <input 
                   type="text"
                   value={formData.school}
                   onChange={e => setFormData({...formData, school: e.target.value})}
                   placeholder="أدخل اسم المؤسسة"
                   className="w-full px-4 py-2.5 rounded-lg bg-white border border-slate-300 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 outline-none text-sm font-bold text-slate-700 transition-all text-right"
                 />
              </div>

              {/* المستوى */}
              <div className="space-y-1.5 text-right">
                 <label className="text-xs font-black text-slate-500 mr-1">المستوى التعليمي (المغرب)</label>
                 <div className="relative">
                    <select 
                      value={formData.level}
                      onChange={e => setFormData({...formData, level: e.target.value})}
                      className="w-full px-4 py-2.5 rounded-lg bg-white border border-slate-300 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 outline-none text-sm font-bold text-slate-700 transition-all appearance-none text-right"
                    >
                       <option value="">اختر المستوى...</option>
                       <optgroup label="التعليم الابتدائي">
                         <option value="الاولى ابتدائي">السنة الأولى ابتدائي</option>
                         <option value="الثانية ابتدائي">السنة الثانية ابتدائي</option>
                         <option value="الثالثة ابتدائي">السنة الثالثة ابتدائي</option>
                         <option value="الرابعة ابتدائي">السنة الرابعة ابتدائي</option>
                         <option value="الخامسة ابتدائي">السنة الخامسة ابتدائي</option>
                         <option value="السادسة ابتدائي">السنة السادسة ابتدائي</option>
                       </optgroup>
                       <optgroup label="التعليم الإعدادي">
                         <option value="الأولى إعدادي">السنة الأولى إعدادي</option>
                         <option value="الثانية إعدادي">السنة الثانية إعدادي</option>
                         <option value="الثالثة إعدادي">السنة الثالثة إعدادي</option>
                       </optgroup>
                       <optgroup label="التعليم التأهيلي">
                         <option value="جذع مشترك آداب">جذع مشترك آداب وإنسانيات</option>
                         <option value="جذع مشترك علوم">جذع مشترك علمي</option>
                         <option value="جذع مشترك تكنولوجي">جذع مشترك تكنولوجي</option>
                         <option value="أولى باك علوم تجريبية">الأولى باكالوريا علوم تجريبية</option>
                         <option value="أولى باك علوم رياضية">الأولى باكالوريا علوم رياضية</option>
                         <option value="أولى باك علوم اقتصادية">الأولى باكالوريا علوم اقتصادية</option>
                         <option value="ثانية باك علوم فيزيائية">الثانية باكالوريا علوم فيزيائية</option>
                         <option value="ثانية باك علوم حياة وأرض">الثانية باكالوريا علوم الحياة والأرض</option>
                         <option value="ثانية باك علوم رياضية أ">الثانية باكالوريا علوم رياضية أ</option>
                         <option value="ثانية باك علوم رياضية ب">الثانية باكالوريا علوم رياضية ب</option>
                       </optgroup>
                    </select>
                    <div className="absolute inset-y-0 left-3 flex items-center pointer-events-none text-slate-400">
                       <ChevronRight size={16} className="rotate-90" />
                    </div>
                 </div>
              </div>

              {/* نوع التقييم */}
              <div className="space-y-1.5 text-right">
                 <label className="text-xs font-black text-slate-500 mr-1">
                   {targetType === 'lesson' ? 'تصنيف الدرس' : 'نوع التقييم'}
                 </label>
                 <div className="relative">
                    <select 
                      value={formData.assessmentType}
                      onChange={e => setFormData({...formData, assessmentType: e.target.value})}
                      className="w-full px-4 py-2.5 rounded-lg bg-white border border-slate-300 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 outline-none text-sm font-bold text-slate-700 transition-all appearance-none text-right"
                    >
                       <option value="">اختر النوع...</option>
                       {targetType === 'lesson' ? (
                         <>
                           <option value="درس نظري">درس نظري</option>
                           <option value="ملخص شامل">ملخص شامل</option>
                           <option value="أنشطة تعليمية">أنشطة تعليمية</option>
                           <option value="تمارين وتطبيقات">تمارين وتطبيقات</option>
                         </>
                       ) : (
                         <>
                           <optgroup label="فروض المراقبة المستمرة">
                             <option value="الفرض المحروس الأول - الدورة 1">الفرض المحروس 1 (الدورة 1)</option>
                             <option value="الفرض المحروس الثاني - الدورة 1">الفرض المحروس 2 (الدورة 1)</option>
                             <option value="الفرض المحروس الثالث - الدورة 1">الفرض المحروس 3 (الدورة 1)</option>
                             <option value="الفرض المحروس الأول - الدورة 2">الفرض المحروس 1 (الدورة 2)</option>
                             <option value="الفرض المحروس الثاني - الدورة 2">الفرض المحروس 2 (الدورة 2)</option>
                             <option value="الفرض المحروس الثالث - الدورة 2">الفرض المحروس 3 (الدورة 2)</option>
                           </optgroup>
                           <optgroup label="الامتحانات الموحدة">
                             <option value="الامتحان الموحد المحلي">الامتحان الموحد المحلي</option>
                             <option value="الامتحان الجهوي الموحد">الامتحان الجهوي الموحد</option>
                             <option value="الامتحان الوطني الموحد">الامتحان الوطني الموحد</option>
                           </optgroup>
                         </>
                       )}
                       <optgroup label="أخرى">
                         <option value="تقويم تشخيصي">تقويم تشخيصي</option>
                         <option value="تمارين دعم وتقوية">تمارين دعم وتقوية</option>
                       </optgroup>
                    </select>
                    <div className="absolute inset-y-0 left-3 flex items-center pointer-events-none text-slate-400">
                       <ChevronRight size={16} className="rotate-90" />
                    </div>
                 </div>
              </div>

              {/* القسم المستهدف */}
              <div className="space-y-1.5 text-right">
                 <label className="text-xs font-black text-slate-500 mr-1">القسم المستهدف</label>
                 <div className="relative">
                    <select 
                      value={formData.classId}
                      onChange={e => setFormData({...formData, classId: e.target.value})}
                      className="w-full px-4 py-2.5 rounded-lg bg-emerald-50 border border-emerald-200 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 outline-none text-sm font-bold text-[#059669] transition-all appearance-none text-right"
                    >
                       <option value="all">إرسال لجميع طلابي</option>
                       {classes.map(c => (
                         <option key={c.id} value={c.id}>{c.name}</option>
                       ))}
                    </select>
                    <div className="absolute inset-y-0 left-3 flex items-center pointer-events-none text-emerald-400">
                       <ChevronRight size={16} className="rotate-90" />
                    </div>
                 </div>
                 <p className="text-[10px] text-slate-400 mr-1 font-bold italic">سيظهر الامتحان في لوحة تحكم طلاب هذا القسم</p>
              </div>

              {/* السنة الدراسية والمدة */}
              <div className="grid grid-cols-2 gap-4 pt-1">
                 <div className="space-y-1.5 text-right">
                    <label className="text-xs font-black text-slate-500 block text-right">المدة</label>
                    <input 
                      type="text"
                      value={formData.duration}
                      onChange={e => setFormData({...formData, duration: e.target.value})}
                      placeholder="ساعتين"
                      className="w-full px-4 py-2.5 rounded-lg bg-white border border-slate-300 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 outline-none text-sm font-bold text-slate-700 transition-all text-right"
                    />
                 </div>
                 <div className="space-y-1.5 text-right">
                    <label className="text-xs font-black text-slate-500 block text-right">السنة الدراسية</label>
                    <input 
                      type="text"
                      value={formData.schoolYear}
                      onChange={e => setFormData({...formData, schoolYear: e.target.value})}
                      placeholder="2024/2025"
                      className="w-full px-4 py-2.5 rounded-lg bg-white border border-slate-300 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 outline-none text-sm font-bold text-slate-700 transition-all text-center font-mono"
                    />
                 </div>
              </div>

              {/* المواضيع */}
              <div className="space-y-1.5 text-right">
                 <label className="text-xs font-black text-slate-500 block">المواضيع</label>
                 <textarea 
                   rows={6}
                   value={formData.topics}
                   onChange={e => setFormData({...formData, topics: e.target.value})}
                   placeholder="✓ جدول تناسبية&#10;✓ ملئ جدول تناسبية&#10;✓ رابع متناسب&#10;✓ نسبة مئوية"
                   className="w-full px-4 py-3 rounded-lg bg-white border border-slate-300 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 outline-none text-sm font-bold leading-relaxed text-slate-700 transition-all resize-none text-right"
                 />
              </div>

              <div className="pt-2">
                 <button 
                   onClick={generateAIContent}
                   disabled={loading}
                   className={`w-full py-4 text-white rounded-xl font-bold text-lg active:scale-[0.98] transition-all shadow-lg flex items-center justify-center gap-3 disabled:opacity-50 disabled:cursor-not-allowed ${generatorMode === 'exam' ? 'bg-[#059669] shadow-emerald-600/20 hover:bg-[#047857]' : 'bg-indigo-600 shadow-indigo-600/20 hover:bg-indigo-700'}`}
                 >
                    {loading ? (
                       <div className="w-5 h-5 border-2 border-white/20 border-t-white rounded-full animate-spin" />
                    ) : (
                      <span>{generatorMode === 'exam' ? (targetType === 'lesson' ? 'توليد محتوى الدرس' : 'توليد الاختبار') : 'توليد الإنفوجرافيك'}</span>
                    )}
                 </button>
              </div>

              {/* PDF Reference Optional */}
              <div className="pt-4 border-t border-slate-100">
                 <div 
                   onClick={() => fileInputRef.current?.click()}
                   className="flex items-center justify-center gap-2 p-3 bg-slate-50 rounded-xl border border-dashed border-slate-300 cursor-pointer hover:bg-emerald-50 hover:border-emerald-200 transition-all group"
                 >
                    {selectedPdf ? (
                      <div className="flex items-center gap-2 text-emerald-600 text-xs font-bold">
                         <FileText size={14} />
                         <span className="truncate max-w-[180px]">{selectedPdf.name}</span>
                         <X size={14} className="text-slate-400 hover:text-red-500" onClick={(e) => { e.stopPropagation(); setSelectedPdf(null); }} />
                      </div>
                    ) : (
                      <>
                        <FileUp size={16} className="text-slate-400 group-hover:text-emerald-500" />
                        <span className="text-[11px] font-bold text-slate-500 group-hover:text-emerald-600">إرفاق ملف PDF كمرجع</span>
                      </>
                    )}
                 </div>
                 <input ref={fileInputRef} type="file" accept=".pdf" className="hidden" onChange={handleFileChange} />
              </div>
           </div>
        </div>
      </div>
    </div>
  );


  return embedded ? content : <AnimatePresence>{content}</AnimatePresence>;
}
