import express from 'express';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import { fileURLToPath } from 'url';
import Database from 'better-sqlite3';
import fs from 'fs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const db = new Database('school.db');

interface User {
  id: string;
  name: string;
  email?: string;
  password?: string;
  role: string;
  massarId?: string;
  classId?: string;
  subject?: string;
  avatar?: string;
  assignedClasses?: string | string[];
  adminId?: string;
  firstName?: string;
  lastName?: string;
  username?: string;
  gender?: string;
  birthDate?: string;
  birthPlace?: string;
  className?: string;
  phone?: string;
  tempPassword?: string;
  createdAt?: string;
  lastActive?: string;
}

// Initialize Database Schema
function initDb() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT,
      email TEXT,
      password TEXT,
      role TEXT,
      massarId TEXT,
      classId TEXT,
      subject TEXT,
      avatar TEXT,
      assignedClasses TEXT, -- JSON array
      adminId TEXT,
      firstName TEXT,
      lastName TEXT,
      username TEXT,
      gender TEXT,
      birthDate TEXT,
      birthPlace TEXT,
      className TEXT,
      phone TEXT,
      tempPassword TEXT,
      createdAt TEXT,
      lastActive TEXT
    );
  `);

  // Ensure missing columns are added if table exists
  const userTableInfo = db.prepare("PRAGMA table_info(users)").all();
  const columns = userTableInfo.map((c: any) => c.name);
  
  if (!columns.includes('firstName')) db.prepare("ALTER TABLE users ADD COLUMN firstName TEXT").run();
  if (!columns.includes('lastName')) db.prepare("ALTER TABLE users ADD COLUMN lastName TEXT").run();
  if (!columns.includes('username')) db.prepare("ALTER TABLE users ADD COLUMN username TEXT").run();
  if (!columns.includes('gender')) db.prepare("ALTER TABLE users ADD COLUMN gender TEXT").run();
  if (!columns.includes('birthDate')) db.prepare("ALTER TABLE users ADD COLUMN birthDate TEXT").run();
  if (!columns.includes('birthPlace')) db.prepare("ALTER TABLE users ADD COLUMN birthPlace TEXT").run();
  if (!columns.includes('className')) db.prepare("ALTER TABLE users ADD COLUMN className TEXT").run();
  if (!columns.includes('phone')) db.prepare("ALTER TABLE users ADD COLUMN phone TEXT").run();
  if (!columns.includes('tempPassword')) db.prepare("ALTER TABLE users ADD COLUMN tempPassword TEXT").run();

  const newsTableInfo = db.prepare("PRAGMA table_info(news)").all();
  const newsCols = newsTableInfo.map((c: any) => c.name);
  if (!newsCols.includes('authorName')) db.prepare("ALTER TABLE news ADD COLUMN authorName TEXT").run();
  if (!newsCols.includes('adminId')) db.prepare("ALTER TABLE news ADD COLUMN adminId TEXT").run();
  if (!newsCols.includes('classId')) db.prepare("ALTER TABLE news ADD COLUMN classId TEXT").run();

  db.exec(`
    CREATE TABLE IF NOT EXISTS news (
      id TEXT PRIMARY KEY,
      title TEXT,
      content TEXT,
      type TEXT,
      authorId TEXT,
      authorName TEXT,
      adminId TEXT,
      classId TEXT,
      createdAt TEXT
    );

    CREATE TABLE IF NOT EXISTS lessons (
      id TEXT PRIMARY KEY,
      title TEXT,
      content TEXT,
      subject TEXT,
      level TEXT,
      teacherId TEXT,
      adminId TEXT,
      classId TEXT,
      fileUrl TEXT,
      type TEXT,
      createdAt TEXT
    );

    CREATE TABLE IF NOT EXISTS exams (
      id TEXT PRIMARY KEY,
      title TEXT,
      description TEXT,
      subject TEXT,
      level TEXT,
      teacherId TEXT,
      adminId TEXT,
      classId TEXT,
      date TEXT,
      time TEXT,
      duration TEXT,
      pdfUrl TEXT,
      questions TEXT, -- JSON
      type TEXT, -- 'file', 'quiz', 'ai_generated'
      content TEXT, -- For AI generated
      createdAt TEXT
    );

    CREATE TABLE IF NOT EXISTS quiz_results (
      id TEXT PRIMARY KEY,
      examId TEXT,
      studentId TEXT,
      studentName TEXT,
      teacherId TEXT,
      classId TEXT,
      adminId TEXT,
      score INTEGER,
      totalQuestions INTEGER,
      answers TEXT, -- JSON
      submittedAt TEXT
    );

    CREATE TABLE IF NOT EXISTS attendance (
      id TEXT PRIMARY KEY,
      date TEXT,
      session TEXT,
      teacherId TEXT,
      classId TEXT,
      records TEXT, -- JSON
      submittedAt TEXT
    );

    CREATE TABLE IF NOT EXISTS classes (
      id TEXT PRIMARY KEY,
      name TEXT,
      teacherId TEXT,
      teacherName TEXT,
      adminId TEXT
    );

    CREATE TABLE IF NOT EXISTS settings (
      id TEXT PRIMARY KEY,
      schoolName TEXT,
      academyRegion TEXT,
      schoolYear TEXT,
      logo TEXT
    );

    CREATE TABLE IF NOT EXISTS messages (
      id TEXT PRIMARY KEY,
      senderId TEXT,
      senderName TEXT,
      receiverId TEXT,
      chatId TEXT,
      adminId TEXT,
      content TEXT,
      read INTEGER DEFAULT 0,
      createdAt TEXT
    );
  `);

  // Create default admin if not exists
  const admin = db.prepare('SELECT * FROM users WHERE role = ?').get('admin');
  if (!admin) {
    db.prepare(`
      INSERT INTO users (id, name, email, password, role, createdAt)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run('admin-core', 'مدير النظام', 'admin@school.com', 'admin123', 'admin', new Date().toISOString());
  }
}

initDb();

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // API Routes
  // ---------------------------------------------------------
  
  // Auth
  app.post('/api/auth/login', (req, res) => {
    const { email, username, password, massarId, role } = req.body;
    console.log(`Login attempt: role=${role}, email=${email}, username=${username}, massarId=${massarId}`);
    
    const identifier = (email || username || massarId || '').trim();
    
    // First, check if user exists at all
    let userExists = db.prepare(`
      SELECT id, role, password FROM users 
      WHERE (LOWER(TRIM(email)) = LOWER(?) OR LOWER(TRIM(username)) = LOWER(?) OR LOWER(TRIM(massarId)) = LOWER(?))
    `).get(identifier, identifier, identifier) as { id: string, role: string, password: string } | undefined;

    if (!userExists) {
      console.log(`Login failed for: ${identifier} - User not found in database`);
      return res.status(401).json({ success: false, message: 'بيانات الدخول غير صحيحة أو الحساب غير موجود' });
    }

    // Now check password
    if (userExists.password !== password) {
      console.log(`Login failed for: ${identifier} - Password mismatch`);
      return res.status(401).json({ success: false, message: 'بيانات الدخول غير صحيحة' });
    }

    // Role check
    let user = db.prepare('SELECT * FROM users WHERE id = ?').get(userExists.id) as User;
    const storedRole = user.role?.toLowerCase();
    const requestedRole = (role as string)?.toLowerCase();
    
    if (requestedRole && storedRole !== requestedRole) {
      console.log(`Login failed for ${identifier}: Role mismatch. Expected ${requestedRole}, found ${storedRole}`);
      return res.status(401).json({ success: false, message: 'هذا الحساب لا يملك صلاحية الدخول بهذه الصفة' });
    }

    console.log(`Login success for user: ${user.name} (${user.role})`);
    const parsedUser = {
      ...user,
      assignedClasses: typeof user.assignedClasses === 'string' ? JSON.parse(user.assignedClasses || '[]') : (user.assignedClasses || [])
    };
    res.json({ success: true, user: parsedUser });
  });

  // Users
  app.get('/api/users', (req, res) => {
    const { role } = req.query;
    let usersRow: User[];
    if (role) {
      usersRow = db.prepare('SELECT * FROM users WHERE LOWER(role) = LOWER(?)').all(role as string) as User[];
    } else {
      usersRow = db.prepare('SELECT * FROM users').all() as User[];
    }
    
    // Parse JSON strings
    const users = usersRow.map((u) => ({
      ...u,
      assignedClasses: typeof u.assignedClasses === 'string' ? JSON.parse(u.assignedClasses || '[]') : (u.assignedClasses || [])
    }));
    
    res.json(users);
  });

  app.post('/api/users', (req, res) => {
    const user = req.body as Partial<User>;
    const id = user.id || Math.random().toString(36).substr(2, 9);
    
    const fieldsAllowed: (keyof User)[] = ['id', 'name', 'email', 'password', 'role', 'massarId', 'classId', 'subject', 'avatar', 'adminId', 'firstName', 'lastName', 'username', 'gender', 'birthDate', 'birthPlace', 'className', 'phone', 'tempPassword', 'assignedClasses', 'createdAt'];
    const providedFields = Object.keys(user).filter(f => fieldsAllowed.includes(f as keyof User)) as (keyof User)[];
    
    // Always include ID and createdAt if not present
    if (!providedFields.includes('id')) providedFields.push('id');
    if (!providedFields.includes('createdAt')) providedFields.push('createdAt');
    
    const placeholders = providedFields.map(() => '?').join(', ');
    const columns = providedFields.join(', ');
    const values = providedFields.map(f => {
      if (f === 'id') return id;
      if (f === 'createdAt') return user.createdAt || new Date().toISOString();
      if (f === 'assignedClasses') return JSON.stringify(user[f] || []);
      return user[f];
    });

    try {
      db.prepare(`
        INSERT INTO users (${columns})
        VALUES (${placeholders})
      `).run(...values);
      res.json({ success: true, id });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.delete('/api/users/:id', (req, res) => {
    db.prepare('DELETE FROM users WHERE id = ?').run(req.params.id);
    res.json({ success: true });
  });

  app.put('/api/users/:id', (req, res) => {
    const { id } = req.params;
    const user = req.body as Partial<User>;
    
    // Dynamically build update query based on provided fields
    const fields = Object.keys(user).filter(f => f !== 'id' && f !== 'createdAt') as (keyof User)[];
    if (fields.length === 0) return res.json({ success: true });

    const sets = fields.map(f => `${f} = ?`).join(', ');
    const values = fields.map(f => {
      if (f === 'assignedClasses') return JSON.stringify(user[f]);
      return user[f];
    });

    try {
      db.prepare(`UPDATE users SET ${sets} WHERE id = ?`).run(...values, id);
      res.json({ success: true });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  // News
  app.get('/api/news', (req, res) => {
    const result = db.prepare('SELECT * FROM news ORDER BY createdAt DESC').all();
    res.json(result);
  });

  app.post('/api/news', (req, res) => {
    const { title, content, type, authorId, authorName, adminId, classId } = req.body;
    const id = Math.random().toString(36).substr(2, 9);
    db.prepare('INSERT INTO news (id, title, content, type, authorId, authorName, adminId, classId, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .run(id, title, content, type, authorId, authorName, adminId, classId || 'all', new Date().toISOString());
    res.json({ success: true, id });
  });

  app.put('/api/news/:id', (req, res) => {
    const { id } = req.params;
    const { title, content, type } = req.body;
    db.prepare('UPDATE news SET title = ?, content = ?, type = ? WHERE id = ?')
      .run(title, content, type, id);
    res.json({ success: true });
  });

  app.delete('/api/news/:id', (req, res) => {
    db.prepare('DELETE FROM news WHERE id = ?').run(req.params.id);
    res.json({ success: true });
  });

  app.get('/api/lessons', (req, res) => {
    const { level } = req.query;
    let result;
    if (level) {
      result = db.prepare('SELECT * FROM lessons WHERE level = ? ORDER BY createdAt DESC').all(level);
    } else {
      result = db.prepare('SELECT * FROM lessons ORDER BY createdAt DESC').all();
    }
    res.json(result);
  });

  app.post('/api/lessons', (req, res) => {
    const { title, content, subject, level, teacherId, adminId, classId, fileUrl, type } = req.body;
    const id = Math.random().toString(36).substr(2, 9);
    db.prepare('INSERT INTO lessons (id, title, content, subject, level, teacherId, adminId, classId, fileUrl, type, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .run(id, title, content, subject, level, teacherId, adminId, classId, fileUrl, type, new Date().toISOString());
    res.json({ success: true, id });
  });

  app.put('/api/lessons/:id', (req, res) => {
    const { id } = req.params;
    const { title, content, subject, level, fileUrl } = req.body;
    db.prepare('UPDATE lessons SET title = ?, content = ?, subject = ?, level = ?, fileUrl = ? WHERE id = ?')
      .run(title, content, subject, level, fileUrl, id);
    res.json({ success: true });
  });

  app.delete('/api/lessons/:id', (req, res) => {
    db.prepare('DELETE FROM lessons WHERE id = ?').run(req.params.id);
    res.json({ success: true });
  });

  // Exams
  app.get('/api/exams', (req, res) => {
    const { level } = req.query;
    let result;
    if (level) {
      result = db.prepare('SELECT * FROM exams WHERE level = ? ORDER BY createdAt DESC').all(level);
    } else {
      result = db.prepare('SELECT * FROM exams ORDER BY createdAt DESC').all();
    }
    // Parse JSON
    result = result.map((r: any) => ({ ...r, questions: JSON.parse(r.questions || '[]') }));
    res.json(result);
  });

  app.post('/api/exams', (req, res) => {
    const { title, description, subject, level, teacherId, adminId, classId, date, time, duration, pdfUrl, questions, type, content } = req.body;
    const id = Math.random().toString(36).substr(2, 9);
    db.prepare(`
      INSERT INTO exams (id, title, description, subject, level, teacherId, adminId, classId, date, time, duration, pdfUrl, questions, type, content, createdAt) 
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(id, title, description, subject, level, teacherId, adminId, classId, date, time, duration, pdfUrl, JSON.stringify(questions || []), type, content, new Date().toISOString());
    res.json({ success: true, id });
  });

  app.put('/api/exams/:id', (req, res) => {
    const { id } = req.params;
    const { title, description, subject, level, date, time, duration, pdfUrl, questions, type, content, classId } = req.body;
    db.prepare(`
      UPDATE exams SET title = ?, description = ?, subject = ?, level = ?, date = ?, time = ?, duration = ?, pdfUrl = ?, questions = ?, type = ?, content = ?, classId = ? 
      WHERE id = ?
    `).run(title, description, subject, level, date, time, duration, pdfUrl, JSON.stringify(questions || []), type, content, classId, id);
    res.json({ success: true });
  });

  app.delete('/api/exams/:id', (req, res) => {
    db.prepare('DELETE FROM exams WHERE id = ?').run(req.params.id);
    res.json({ success: true });
  });

  // Quiz Results
  app.get('/api/quiz-results', (req, res) => {
    let result = db.prepare('SELECT * FROM quiz_results ORDER BY submittedAt DESC').all();
    result = result.map((r: any) => ({ ...r, answers: JSON.parse(r.answers || '[]') }));
    res.json(result);
  });

  app.post('/api/quiz-results', (req, res) => {
    const { examId, studentId, studentName, teacherId, classId, adminId, score, totalQuestions, answers } = req.body;
    const id = Math.random().toString(36).substr(2, 9);
    db.prepare(`
      INSERT INTO quiz_results (id, examId, studentId, studentName, teacherId, classId, adminId, score, totalQuestions, answers, submittedAt) 
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(id, examId, studentId, studentName, teacherId, classId, adminId, score, totalQuestions, JSON.stringify(answers || []), new Date().toISOString());
    res.json({ success: true, id });
  });

  // Attendance
  app.get('/api/attendance', (req, res) => {
    const { classId } = req.query;
    let result;
    if (classId) {
      result = db.prepare('SELECT * FROM attendance WHERE classId = ? ORDER BY submittedAt DESC').all(classId);
    } else {
      result = db.prepare('SELECT * FROM attendance ORDER BY submittedAt DESC').all();
    }
    // Parse JSON records
    result = result.map((r: any) => ({ ...r, records: JSON.parse(r.records) }));
    res.json(result);
  });

  app.post('/api/attendance', (req, res) => {
    const { date, session, teacherId, classId, records } = req.body;
    const id = Math.random().toString(36).substr(2, 9);
    db.prepare('INSERT INTO attendance (id, date, session, teacherId, classId, records, submittedAt) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run(id, date, session, teacherId, classId, JSON.stringify(records), new Date().toISOString());
    res.json({ success: true, id });
  });

  // Messages
  app.get('/api/messages', (req, res) => {
    const { userId, chatId } = req.query;
    let query = 'SELECT * FROM messages WHERE 1=1';
    let params = [];
    if (chatId) {
      query += ' AND chatId = ?';
      params.push(chatId);
    } else if (userId) {
      query += ' AND (senderId = ? OR receiverId = ?)';
      params.push(userId, userId);
    }
    query += ' ORDER BY createdAt ASC';
    const result = db.prepare(query).all(...params);
    res.json(result);
  });

  app.post('/api/messages', (req, res) => {
    const { senderId, senderName, receiverId, chatId, adminId, content } = req.body;
    const id = Math.random().toString(36).substr(2, 9);
    db.prepare(`
      INSERT INTO messages (id, senderId, senderName, receiverId, chatId, adminId, content, createdAt) 
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(id, senderId, senderName, receiverId, chatId, adminId, content, new Date().toISOString());
    res.json({ success: true, id });
  });

  app.delete('/api/messages/:id', (req, res) => {
    db.prepare('DELETE FROM messages WHERE id = ?').run(req.params.id);
    res.json({ success: true });
  });

  // ---------------------------------------------------------

  // Classes
  app.get('/api/classes', (req, res) => {
    const { adminId } = req.query;
    let result;
    if (adminId) {
      result = db.prepare('SELECT * FROM classes WHERE adminId = ?').all(adminId);
    } else {
      result = db.prepare('SELECT * FROM classes').all();
    }
    res.json(result);
  });

  app.post('/api/classes', (req, res) => {
    const { name, teacherId, teacherName, adminId } = req.body;
    const id = Math.random().toString(36).substr(2, 9);
    db.prepare('INSERT INTO classes (id, name, teacherId, teacherName, adminId) VALUES (?, ?, ?, ?, ?)')
      .run(id, name, teacherId, teacherName, adminId);
    res.json({ success: true, id });
  });

  app.delete('/api/classes/:id', (req, res) => {
    db.prepare('DELETE FROM classes WHERE id = ?').run(req.params.id);
    res.json({ success: true });
  });

  // Settings
  app.get('/api/settings/:id', (req, res) => {
    const result = db.prepare('SELECT * FROM settings WHERE id = ?').get(req.params.id);
    res.json(result || {});
  });

  app.post('/api/settings/:id', (req, res) => {
    const { id } = req.params;
    const { schoolName, academyRegion, schoolYear, logo } = req.body;
    const existing = db.prepare('SELECT * FROM settings WHERE id = ?').get(id);
    if (existing) {
      db.prepare('UPDATE settings SET schoolName = ?, academyRegion = ?, schoolYear = ?, logo = ? WHERE id = ?')
        .run(schoolName, academyRegion, schoolYear, logo, id);
    } else {
      db.prepare('INSERT INTO settings (id, schoolName, academyRegion, schoolYear, logo) VALUES (?, ?, ?, ?, ?)')
        .run(id, schoolName, academyRegion, schoolYear, logo);
    }
    res.json({ success: true });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
