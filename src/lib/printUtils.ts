
export function printStudentList(students: any[], className: string) {
  const printWindow = window.open('', '_blank');
  if (!printWindow) return;

  const html = `
    <html dir="rtl">
      <head>
        <title>لائحة التلاميذ - ${className}</title>
        <style>
          @import url('https://fonts.googleapis.com/css2?family=Cairo:wght@400;700&display=swap');
          body { 
            font-family: 'Cairo', sans-serif; 
            padding: 40px; 
            color: #1e293b;
          }
          .header { 
            text-align: center; 
            margin-bottom: 40px; 
            border-bottom: 2px solid #e2e8f0;
            padding-bottom: 20px;
          }
          h1 { margin: 0; color: #0f172a; font-size: 24px; }
          .meta { color: #64748b; font-size: 14px; margin-top: 5px; }
          table { 
            width: 100%; 
            border-collapse: collapse; 
            margin-top: 20px; 
          }
          th, td { 
            border: 1px solid #e2e8f0; 
            padding: 12px 15px; 
            text-align: right; 
          }
          th { 
            background-color: #f8fafc; 
            color: #475569;
            font-weight: 700;
            font-size: 12px;
            text-transform: uppercase;
          }
          td { font-size: 13px; }
          .mono { font-family: monospace; font-size: 14px; font-weight: 600; }
          .footer { 
            margin-top: 40px; 
            text-align: center; 
            font-size: 11px; 
            color: #94a3b8; 
          }
          @media print {
            body { padding: 0; }
            .no-print { display: none; }
          }
        </style>
      </head>
      <body>
        <div class="header">
          <h1>لائحة التلاميذ المستفيدين من المنصة</h1>
          <div class="meta">القسم: ${className} | العدد الإجمالي: ${students.length}</div>
        </div>
        <table>
          <thead>
            <tr>
              <th style="text-align: center; width: 40px;">ر.ت</th>
              <th>النسب</th>
              <th>الإسم</th>
              <th style="text-align: center;">رمز مسار</th>
              <th style="text-align: center;">كلمة المرور المؤقتة</th>
            </tr>
          </thead>
          <tbody>
            ${students.map((s, idx) => `
              <tr>
                <td style="text-align: center;">${idx + 1}</td>
                <td>${s.lastName || s.name?.split(' ')[0] || '---'}</td>
                <td>${s.firstName || s.name?.split(' ')?.slice(1).join(' ') || '---'}</td>
                <td style="text-align: center;" class="mono">${s.massarId || '---'}</td>
                <td style="text-align: center;" class="mono">${s.tempPassword || '---'}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
        <div class="footer">
          تم استخراج هذه اللائحة بتاريخ ${new Date().toLocaleDateString('ar-MA')} بواسطة منصة الرشيد المدرسية
        </div>
        <script>
          window.onload = function() {
            window.print();
            // window.close(); // Optional: close after print
          }
        </script>
      </body>
    </html>
  `;

  printWindow.document.write(html);
  printWindow.document.close();
}
