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
  createdAt?: string;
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
  createdAt?: string;
}

export interface QuizResult {
  id?: string;
  examId: string;
  studentId: string;
  studentName: string;
  score: number;
  totalQuestions: number;
  answers: number[];
  submittedAt: string;
}

export interface News {
  id: string;
  title: string;
  content: string;
  date: string;
  classId?: string;
  authorId?: string;
  createdAt?: string;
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
}

export interface User {
  id: string;
  name: string;
  role: 'teacher' | 'student' | 'admin';
  email: string;
  avatar?: string;
  massarId?: string;
  classId?: string;
  className?: string;
  subject?: string;
  assignedClasses?: string[];
  initialPassword?: string;
  tempPassword?: string;
}

export interface StudentProgress {
  lessonId: string;
  understood: boolean;
}
