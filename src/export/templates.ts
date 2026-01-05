export interface CvTemplate {
  name: string;
  render(data: CvTemplateData): Promise<Buffer>;
}

export interface CvTemplateData {
  name?: string;
  email?: string;
  phone?: string;
  location?: string;
  summary?: string;
  experience?: {
    company?: string;
    title?: string;
    date?: string;
    bullets: string[];
  }[];
  skills?: string[];
  education?: {
    school?: string;
    degree?: string;
    date?: string;
    details?: string;
  }[];
}

export interface CoverLetterTemplate {
  name: string;
  render(data: CoverLetterTemplateData): Promise<Buffer>;
}

export interface CoverLetterTemplateData {
  name?: string;
  email?: string;
  phone?: string;
  date?: string;
  recipientName?: string;
  recipientTitle?: string;
  companyName?: string;
  companyAddress?: string;
  content: string;
}

// Simple ATS-friendly PDF template using HTML/CSS
export class SimpleAtsPdfTemplate implements CvTemplate {
  name = "simple-ats-pdf";

  async render(data: CvTemplateData): Promise<Buffer> {
    // In a real implementation, we would use a library like Puppeteer or html-pdf
    // to render HTML to PDF. For this MVP, we'll just return a placeholder.
    
    // Placeholder implementation
    const html = this.generateHtml(data);
    
    // In a real implementation:
    // const browser = await puppeteer.launch();
    // const page = await browser.newPage();
    // await page.setContent(html);
    // const pdf = await page.pdf({ format: 'A4', printBackground: true });
    // await browser.close();
    // return pdf;
    
    // For now, return a placeholder buffer
    return Buffer.from(html);
  }
  
  private generateHtml(data: CvTemplateData): string {
    return `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <title>${data.name || 'Resume'}</title>
        <style>
          body {
            font-family: Arial, sans-serif;
            line-height: 1.6;
            margin: 0;
            padding: 20px;
            color: #333;
          }
          .header {
            text-align: center;
            margin-bottom: 20px;
          }
          h1 {
            margin: 0;
            font-size: 24px;
          }
          .contact {
            margin: 10px 0;
            font-size: 14px;
          }
          .section {
            margin: 20px 0;
          }
          h2 {
            border-bottom: 1px solid #ddd;
            padding-bottom: 5px;
            font-size: 18px;
          }
          .experience-item, .education-item {
            margin-bottom: 15px;
          }
          .title-line {
            display: flex;
            justify-content: space-between;
            font-weight: bold;
          }
          ul {
            margin-top: 5px;
            padding-left: 20px;
          }
          .skills {
            display: flex;
            flex-wrap: wrap;
            gap: 10px;
          }
          .skill {
            background: #f0f0f0;
            padding: 3px 8px;
            border-radius: 3px;
            font-size: 14px;
          }
        </style>
      </head>
      <body>
        <div class="header">
          <h1>${data.name || 'Resume'}</h1>
          <div class="contact">
            ${data.email ? `${data.email} | ` : ''}
            ${data.phone ? `${data.phone} | ` : ''}
            ${data.location || ''}
          </div>
        </div>
        
        ${data.summary ? `
        <div class="section">
          <h2>Summary</h2>
          <p>${data.summary}</p>
        </div>
        ` : ''}
        
        ${data.experience && data.experience.length > 0 ? `
        <div class="section">
          <h2>Experience</h2>
          ${data.experience.map(exp => `
            <div class="experience-item">
              <div class="title-line">
                <span>${exp.title || ''} ${exp.company ? `at ${exp.company}` : ''}</span>
                <span>${exp.date || ''}</span>
              </div>
              <ul>
                ${exp.bullets.map(bullet => `<li>${bullet}</li>`).join('')}
              </ul>
            </div>
          `).join('')}
        </div>
        ` : ''}
        
        ${data.skills && data.skills.length > 0 ? `
        <div class="section">
          <h2>Skills</h2>
          <div class="skills">
            ${data.skills.map(skill => `<span class="skill">${skill}</span>`).join('')}
          </div>
        </div>
        ` : ''}
        
        ${data.education && data.education.length > 0 ? `
        <div class="section">
          <h2>Education</h2>
          ${data.education.map(edu => `
            <div class="education-item">
              <div class="title-line">
                <span>${edu.degree || ''} ${edu.school ? `at ${edu.school}` : ''}</span>
                <span>${edu.date || ''}</span>
              </div>
              ${edu.details ? `<p>${edu.details}</p>` : ''}
            </div>
          `).join('')}
        </div>
        ` : ''}
      </body>
      </html>
    `;
  }
}

// Simple ATS-friendly cover letter PDF template
export class SimpleAtsCoverLetterTemplate implements CoverLetterTemplate {
  name = "simple-ats-cover-letter";

  async render(data: CoverLetterTemplateData): Promise<Buffer> {
    // Placeholder implementation
    const html = this.generateHtml(data);
    
    // For now, return a placeholder buffer
    return Buffer.from(html);
  }
  
  private generateHtml(data: CoverLetterTemplateData): string {
    return `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <title>Cover Letter</title>
        <style>
          body {
            font-family: Arial, sans-serif;
            line-height: 1.6;
            margin: 0;
            padding: 20px;
            color: #333;
          }
          .header {
            text-align: right;
            margin-bottom: 30px;
          }
          .recipient {
            margin-bottom: 30px;
          }
          .content {
            margin-bottom: 30px;
            white-space: pre-line;
          }
          .signature {
            margin-top: 40px;
          }
        </style>
      </head>
      <body>
        <div class="header">
          ${data.name || ''}<br>
          ${data.email || ''}<br>
          ${data.phone || ''}<br>
          ${data.date || new Date().toLocaleDateString()}
        </div>
        
        <div class="recipient">
          ${data.recipientName ? `${data.recipientName}<br>` : ''}
          ${data.recipientTitle ? `${data.recipientTitle}<br>` : ''}
          ${data.companyName ? `${data.companyName}<br>` : ''}
          ${data.companyAddress ? `${data.companyAddress}<br>` : ''}
        </div>
        
        <div class="content">
          ${data.content}
        </div>
        
        <div class="signature">
          Sincerely,<br><br>
          ${data.name || ''}
        </div>
      </body>
      </html>
    `;
  }
}

// Factory function to get template by name
export function getTemplate(type: 'cv' | 'cover_letter', templateName?: string): CvTemplate | CoverLetterTemplate {
  if (type === 'cv') {
    return new SimpleAtsPdfTemplate();
  } else {
    return new SimpleAtsCoverLetterTemplate();
  }
}
