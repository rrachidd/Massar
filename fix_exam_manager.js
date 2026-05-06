
import fs from 'fs';

const filePath = './src/components/ExamManager.tsx';
let content = fs.readFileSync(filePath, 'utf8');

// Replace escaped backticks and dollar signs
content = content.replace(/\\\`/g, '`');
content = content.replace(/\\\$/g, '$');

fs.writeFileSync(filePath, content, 'utf8');
console.log('Fixed ExamManager.tsx');
