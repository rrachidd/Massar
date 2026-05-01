import { useState, useEffect } from 'react';
import { Lesson, Exam, News, Message, StudentProgress, User } from '../types';

export function useLocalData() {
  const [lessons, setLessons] = useState<Lesson[]>(() => JSON.parse(localStorage.getItem('lessons') || '[]'));
  const [exams, setExams] = useState<Exam[]>(() => JSON.parse(localStorage.getItem('exams') || '[]'));
  const [news, setNews] = useState<News[]>(() => JSON.parse(localStorage.getItem('news') || '[]'));
  const [messages, setMessages] = useState<Message[]>(() => JSON.parse(localStorage.getItem('messages') || '[]'));
  const [progress, setProgress] = useState<StudentProgress[]>(() => JSON.parse(localStorage.getItem('studentProgress') || '[]'));

  useEffect(() => {
    localStorage.setItem('lessons', JSON.stringify(lessons));
  }, [lessons]);

  useEffect(() => {
    localStorage.setItem('exams', JSON.stringify(exams));
  }, [exams]);

  useEffect(() => {
    localStorage.setItem('news', JSON.stringify(news));
  }, [news]);

  useEffect(() => {
    localStorage.setItem('messages', JSON.stringify(messages));
  }, [messages]);

  useEffect(() => {
    localStorage.setItem('studentProgress', JSON.stringify(progress));
  }, [progress]);

  // Sync with other tabs/windows
  useEffect(() => {
    const handleStorage = (e: StorageEvent) => {
      if (e.key === 'lessons' && e.newValue) setLessons(JSON.parse(e.newValue));
      if (e.key === 'exams' && e.newValue) setExams(JSON.parse(e.newValue));
      if (e.key === 'news' && e.newValue) setNews(JSON.parse(e.newValue));
      if (e.key === 'messages' && e.newValue) setMessages(JSON.parse(e.newValue));
      if (e.key === 'studentProgress' && e.newValue) setProgress(JSON.parse(e.newValue));
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  return {
    lessons, setLessons,
    exams, setExams,
    news, setNews,
    messages, setMessages,
    progress, setProgress
  };
}

export const TEACHER_USER: User = {
  id: 'teacher-1',
  name: 'أستاذ الرياضيات',
  role: 'teacher',
  email: 'teacher@platform.edu',
  avatar: 'https://cdn-icons-png.flaticon.com/512/3429/3429433.png'
};

export const ADMIN_USER: User = {
  id: 'admin-1',
  name: 'المدير المسؤول',
  role: 'admin',
  email: 'admin@platform.edu',
  avatar: 'https://cdn-icons-png.flaticon.com/512/6024/6024190.png'
};

export const STUDENT_USER: User = {
  id: 'student-1',
  name: 'محمد أحمد',
  role: 'student',
  email: 'mohamed@email.com',
  avatar: 'https://cdn-icons-png.flaticon.com/512/3429/3429435.png'
};
