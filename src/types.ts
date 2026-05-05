export interface Lesson {
  id: string;
  title: string;
  description: string;
  subject: string;
  pdfUrl?: string; // Legacy
  fileUrl?: string;
  fileName?: string;
  fileType?: string;
  classId?: string;
  teacherId?: string;
  adminId?: string;
  createdAt?: any;
}

export interface QuizQuestion {
  id: string;
  text: string;
  options: string[];
  correctAnswer: number;
}

export interface Submission {
  studentId: string;
  studentName: string;
  fileUrl: string;
  date: string;
}

export interface Exam {
  id: string;
  title: string;
  subject: string;
  date: string;
  type: 'file' | 'quiz';
  pdfUrl?: string;
  questions?: QuizQuestion[];
  submissions: Submission[];
  classId?: string;
  teacherId?: string;
  adminId?: string;
  createdAt?: any;
}

export interface QuizResult {
  id?: string;
  examId: string;
  studentId: string;
  studentName: string;
  teacherId?: string;
  adminId?: string;
  classId?: string;
  score: number;
  totalQuestions: number;
  answers: number[];
  submittedAt: any;
}

export interface News {
  id: string;
  title: string;
  content: string;
  date: string;
  classId?: string;
  authorId?: string;
  adminId?: string;
  createdAt?: any;
}

export interface Message {
  id: string;
  senderId: string;
  senderName: string;
  receiverId: string;
  receiverName: string;
  content: string;
  date: string;
  read: boolean;
  adminId?: string;
}

export interface User {
  id: string;
  name: string;
  role: 'teacher' | 'student' | 'admin';
  email: string;
  adminId?: string;
  avatar?: string;
  massarId?: string;
  username?: string;
  classId?: string;
  className?: string;
  subject?: string;
  assignedClasses?: string[];
  initialPassword?: string;
  tempPassword?: string;
  docId?: string;
}

export interface StudentProgress {
  lessonId: string;
  understood: boolean;
}
