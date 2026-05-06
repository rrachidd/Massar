/**
 * API Service for communication with the Express/SQL backend
 */

export const api = {
  async login(credentials: any) {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(credentials)
    });
    return res.json();
  },

  async getUsers(role?: string) {
    const url = role ? `/api/users?role=${role}` : '/api/users';
    const res = await fetch(url);
    return res.json();
  },

  async createUser(userData: any) {
    const res = await fetch('/api/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(userData)
    });
    return res.json();
  },

  async deleteUser(id: string) {
    const res = await fetch(`/api/users/${id}`, { method: 'DELETE' });
    return res.json();
  },

  async updateUser(id: string, userData: any) {
    const res = await fetch(`/api/users/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(userData)
    });
    return res.json();
  },

  async getNews() {
    const res = await fetch('/api/news');
    return res.json();
  },

  async createNews(newsData: any) {
    const res = await fetch('/api/news', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newsData)
    });
    return res.json();
  },

  async updateNews(id: string, newsData: any) {
    const res = await fetch(`/api/news/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newsData)
    });
    return res.json();
  },

  async deleteNews(id: string) {
    const res = await fetch(`/api/news/${id}`, { method: 'DELETE' });
    return res.json();
  },

  async getLessons(level?: string) {
    const url = level ? `/api/lessons?level=${level}` : '/api/lessons';
    const res = await fetch(url);
    return res.json();
  },

  async createLesson(lessonData: any) {
    const res = await fetch('/api/lessons', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(lessonData)
    });
    return res.json();
  },

  async updateLesson(id: string, lessonData: any) {
    const res = await fetch(`/api/lessons/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(lessonData)
    });
    return res.json();
  },

  async deleteLesson(id: string) {
    const res = await fetch(`/api/lessons/${id}`, { method: 'DELETE' });
    return res.json();
  },

  async getExams(level?: string) {
    const url = level ? `/api/exams?level=${level}` : '/api/exams';
    const res = await fetch(url);
    return res.json();
  },

  async createExam(examData: any) {
    const res = await fetch('/api/exams', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(examData)
    });
    return res.json();
  },

  async updateExam(id: string, examData: any) {
    const res = await fetch(`/api/exams/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(examData)
    });
    return res.json();
  },

  async deleteExam(id: string) {
    const res = await fetch(`/api/exams/${id}`, { method: 'DELETE' });
    return res.json();
  },

  async getAttendance(classId?: string) {
    const url = classId ? `/api/attendance?classId=${classId}` : '/api/attendance';
    const res = await fetch(url);
    return res.json();
  },

  async createAttendance(attendanceData: any) {
    const res = await fetch('/api/attendance', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(attendanceData)
    });
    return res.json();
  },

  async getQuizResults() {
    const res = await fetch('/api/quiz-results');
    return res.json();
  },

  async createQuizResult(resultData: any) {
    const res = await fetch('/api/quiz-results', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(resultData)
    });
    return res.json();
  },

  async getMessages(userId: string) {
    const res = await fetch(`/api/messages?userId=${userId}`);
    return res.json();
  },

  async createMessage(msgData: any) {
    const res = await fetch('/api/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(msgData)
    });
    return res.json();
  },

  async deleteMessage(id: string) {
    const res = await fetch(`/api/messages/${id}`, { method: 'DELETE' });
    return res.json();
  },

  async getClasses(adminId?: string) {
    const url = adminId ? `/api/classes?adminId=${adminId}` : '/api/classes';
    const res = await fetch(url);
    return res.json();
  },

  async createClass(classData: any) {
    const res = await fetch('/api/classes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(classData)
    });
    return res.json();
  },

  async deleteClass(id: string) {
    const res = await fetch(`/api/classes/${id}`, { method: 'DELETE' });
    return res.json();
  },

  async getSettings(id: string) {
    const res = await fetch(`/api/settings/${id}`);
    return res.json();
  },

  async updateSettings(id: string, settingsData: any) {
    const res = await fetch(`/api/settings/${id}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(settingsData)
    });
    return res.json();
  }
};
