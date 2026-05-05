import React, { useState } from 'react';
import { Sparkles, Copy, ExternalLink, Download, Loader2, FileText } from 'lucide-react';
import { motion } from 'motion/react';
import { GoogleGenAI } from "@google/genai";

const UNIVERSAL_TEMPLATE = `
**Output Language:** Arabic

**Create a professional educational infographic in a colorful 3D cartoon style.**

**Topic:** [TOPIC_PLACEHOLDER]

⸻

**Objective:**
Explain [TOPIC_PLACEHOLDER] in a simple, clear, and engaging way for students and beginners, showing [DESCRIPTION_PLACEHOLDER].

⸻

**Design:**
* Soft gradient background (colors suitable for the topic / warm colors)
* Clean modern layout
* 3D cartoon style elements related to the topic
* Bright colors + soft shadows
* Arrows showing movement or connection
* Rounded info cards + icons

⸻

**Structure:**

1.  **Title:**
    [MAIN_TITLE_PLACEHOLDER]

2.  **Main Illustration:**
    [MAIN_ILLUSTRATION_PLACEHOLDER]

3.  **Key Elements (numbered):**
    [KEY_ELEMENTS_PLACEHOLDER]

4.  **Side List (concepts/actions):**
    [SIDE_LIST_PLACEHOLDER]

5.  **Definition Box:**
    ما هو [TOPIC_PLACEHOLDER]؟
    [DEFINITION_PLACEHOLDER]

6.  **Did You Know:**
    [DID_YOU_KNOW_PLACEHOLDER]

7.  **Stages (Process):**
    [STAGES_PLACEHOLDER]

8.  **Details Cards:**
    [DETAILS_CARDS_PLACEHOLDER]

⸻

**Requirements:**
* Vertical (4:5 or 2:3)
* High resolution
* Clear large text (Arabic)
* No logos / watermarks
`;

export function LessonSummaries() {
  const [topic, setTopic] = useState('');
  const [description, setDescription] = useState('');
  const [loading, setLoading] = useState(false);
  const [imageLoading, setImageLoading] = useState(false);
  const [resultPrompt, setResultPrompt] = useState('');
  const [generatedImageUrl, setGeneratedImageUrl] = useState('');

  const generatePrompt = async () => {
    if (!topic || !description) return;
    
    setLoading(true);
    setResultPrompt('');
    setGeneratedImageUrl('');
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || '' });
      
      const isArabic = /[\u0600-\u06FF]/.test(topic);
      const targetLanguage = isArabic ? "Arabic" : "French";

      const systemMessage = `
        You are an expert prompt engineer. Your task is to fill out the placeholders in the provided "Universal Infographic Template" based on the user's Topic and Description.
        
        CRITICAL: The output MUST be in ${targetLanguage}.
        
        Follow these rules strictly:
        1. Analyze the Topic and Description.
        2. Generate creative, educational, and accurate content for the placeholders: 
           - [MAIN_TITLE_PLACEHOLDER]: Create a catchy title in ${targetLanguage}.
           - [MAIN_ILLUSTRATION_PLACEHOLDER]: Describe a central 3D cartoon scene (Description in English, but content context in ${targetLanguage}).
           - [KEY_ELEMENTS_PLACEHOLDER]: List 5-7 key items separated by hyphens (-) in ${targetLanguage}.
           - [SIDE_LIST_PLACEHOLDER]: List 4-5 concepts/actions separated by hyphens (-) in ${targetLanguage}.
           - [DEFINITION_PLACEHOLDER]: Write a one-sentence clear definition in ${targetLanguage}.
           - [DID_YOU_KNOW_PLACEHOLDER]: Write one interesting fact in ${targetLanguage}.
           - [STAGES_PLACEHOLDER]: Create a 5-step process flow using arrows (→) in ${targetLanguage}.
           - [DETAILS_CARDS_PLACEHOLDER]: Create 5 cards formatted as "Name: Description", one per line, in ${targetLanguage}.
        3. Replace ALL placeholders with the generated content.
        4. Keep the rest of the English structure, formatting, and markdown exactly as is.
        5. Output ONLY the final filled prompt text in ${targetLanguage} (where applicable), without any introductory or concluding conversational filler.
      `;

      const dynamicTemplate = UNIVERSAL_TEMPLATE.replace("**Output Language:** Arabic", `**Output Language:** ${targetLanguage}`);

      const userMessage = `
        Topic: ${topic}
        Description: ${description}
        
        Template to Fill:
        ${dynamicTemplate}
      `;

      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: [systemMessage, userMessage]
      });

      setResultPrompt(response.text.trim());
    } catch (error) {
      console.error("Error generating prompt:", error);
      alert("حدث خطأ أثناء الاتصال بالذكاء الاصطناعي");
    } finally {
      setLoading(false);
    }
  };

  const generateImage = async () => {
    if (!resultPrompt) return;
    setImageLoading(true);
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || '' });
      
      // Basic language detection check (rough check for Arabic characters)
      const isArabic = /[\u0600-\u06FF]/.test(topic);
      const languageInstruction = isArabic 
        ? "Important: Use Arabic text for all labels, titles, and diagrams within the image." 
        : "Important: Use French text for all labels, titles, and diagrams within the image.";

      const response = await ai.models.generateContent({
        model: 'gemini-2.0-flash-exp', // Using the latest available capable model
        contents: {
          parts: [
            {
              text: resultPrompt + "\n\n" + languageInstruction + " Minimalist, clean educational infographic style, high resolution.",
            },
          ],
        },
        config: {
          imageConfig: {
            aspectRatio: "9:16",
          },
        },
      });
      
      const parts = response.candidates?.[0]?.content?.parts;
      if (parts) {
        for (const part of parts) {
          if (part.inlineData) {
            setGeneratedImageUrl(`data:image/png;base64,${part.inlineData.data}`);
            break;
          }
        }
      }
    } catch (error) {
      console.error("Error generating image:", error);
      alert("حدث خطأ أثناء توليد الصورة");
    } finally {
      setImageLoading(false);
    }
  };

  const copyToClipboard = () => {
    navigator.clipboard.writeText(resultPrompt);
    alert("تم نسخ البرومبت بنجاح!");
  };

  const openIdeogram = () => {
    navigator.clipboard.writeText(resultPrompt).then(() => {
      window.open('https://ideogram.ai/', '_blank');
    });
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8" dir="rtl">
      <div className="bg-white p-8 rounded-[40px] shadow-sm border border-slate-100">
        <div className="flex items-center gap-4 mb-8">
          <div className="w-12 h-12 bg-emerald-50 text-emerald-600 rounded-2xl flex items-center justify-center">
            <Sparkles size={24} />
          </div>
          <div>
            <h1 className="text-2xl font-black text-slate-800">مولد برومبت <span className="text-emerald-500">الإنفوجرافيك</span> الشامل</h1>
            <p className="text-slate-500 text-sm">حول دروسك إلى تصاميم بصرية مبهرة باستخدام الذكاء الاصطناعي</p>
          </div>
        </div>

        <div className="space-y-6">
          <div className="space-y-2">
            <label className="text-sm font-bold text-slate-700 mr-1">عنوان الموضوع (مثلاً: الجهاز الهضمي)</label>
            <input 
              type="text" 
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="أدخل عنوان الدرس هنا..."
              className="w-full px-5 py-4 rounded-2xl bg-slate-50 border-none focus:ring-2 focus:ring-emerald-500 transition-all outline-none text-slate-800 font-bold"
            />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-bold text-slate-700 mr-1">وصف مختصر للموضوع</label>
            <textarea 
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="اشرح ببساطة ماذا يريد التلميذ أن يفهم من هذا الإنفوجرافيك..."
              className="w-full px-5 py-4 rounded-2xl bg-slate-50 border-none focus:ring-2 focus:ring-emerald-500 transition-all outline-none text-slate-800 font-medium leading-relaxed"
            />
          </div>

          <button 
            onClick={generatePrompt}
            disabled={loading || !topic || !description}
            className="w-full py-5 bg-emerald-500 hover:bg-emerald-600 disabled:bg-slate-200 text-white rounded-2xl font-black text-lg transition-all shadow-lg shadow-emerald-500/20 flex items-center justify-center gap-3"
          >
            {loading ? <Loader2 className="animate-spin" /> : <Sparkles />}
            <span>توليد البرومبت الاحترافي ✨</span>
          </button>
        </div>
      </div>

      {resultPrompt && (
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white p-8 rounded-[40px] shadow-sm border border-slate-100 space-y-6"
        >
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-slate-800">البرومبت النهائي (جاهز للنسخ)</h3>
            <div className="flex items-center gap-2">
              <button 
                onClick={copyToClipboard}
                className="flex items-center gap-2 px-4 py-2 bg-slate-50 hover:bg-slate-100 text-slate-700 rounded-xl text-xs font-bold transition-all border border-slate-100"
              >
                <Copy size={16} />
                <span>نسخ النص</span>
              </button>
            </div>
          </div>

          <div className="bg-slate-900 text-slate-300 p-8 rounded-3xl font-mono text-sm leading-relaxed overflow-x-auto whitespace-pre-wrap min-h-[150px]">
            {resultPrompt}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4">
            <button 
              onClick={generateImage}
              disabled={imageLoading}
              className="py-4 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-200 text-white rounded-2xl font-bold flex items-center justify-center gap-3 transition-all shadow-lg shadow-blue-600/20"
            >
              {imageLoading ? <Loader2 className="animate-spin" /> : <Sparkles />}
              <span>توليد الإنفوجرافيك النهائي (Gemini)</span>
            </button>
            <button 
              onClick={openIdeogram}
              className="py-4 bg-indigo-500 hover:bg-indigo-600 text-white rounded-2xl font-bold flex items-center justify-center gap-3 transition-all shadow-lg shadow-indigo-500/20"
            >
              <ExternalLink size={20} />
              <span>فتح في Ideogram (بديل خارجي)</span>
            </button>
          </div>
        </motion.div>
      )}

      {generatedImageUrl && (
        <motion.div 
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="bg-white p-8 rounded-[40px] shadow-sm border border-slate-100 flex flex-col items-center gap-6"
        >
          <div className="flex items-center justify-between w-full">
            <h3 className="font-bold text-slate-800 text-lg">🖼️ النتيجة النهائية</h3>
            <a 
              href={generatedImageUrl} 
              download={`infographic-${topic}.png`}
              className="flex items-center gap-2 px-6 py-2 bg-emerald-500 hover:bg-emerald-600 text-white rounded-xl text-sm font-bold transition-all"
            >
              <Download size={18} />
              <span>تحميل الصورة</span>
            </a>
          </div>
          
          <div className="w-full max-w-lg bg-slate-50 rounded-3xl p-4 border border-slate-100 shadow-inner">
            <img 
              src={generatedImageUrl} 
              alt="Generated Infographic" 
              className="w-full h-auto rounded-2xl shadow-xl"
              referrerPolicy="no-referrer"
            />
          </div>
        </motion.div>
      )}
    </div>
  );
}
