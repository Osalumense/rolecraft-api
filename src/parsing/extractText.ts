// Using dynamic import for ESM compatibility
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const pdf = require('pdf-parse');
import mammoth from "mammoth";

export type ExtractedText = {
  text: string;
  mime: string;
};

function getExtensionFromUrl(url: string): string {
  const clean = url.split("?")[0] ?? url;
  const parts = clean.split(".");
  return (parts[parts.length - 1] ?? "").toLowerCase();
}

export async function extractTextFromUrl(url: string): Promise<ExtractedText> {
  // Handle file:// URLs for testing
  if (url.startsWith('file:///')) {
    const fs = require('fs');
    const path = require('path');
    const filePath = url.replace('file:///', '');
    
    try {
      const buf = fs.readFileSync(filePath);
      const ext = getExtensionFromUrl(url);
      
      if (ext === 'txt') {
        return { text: buf.toString('utf-8'), mime: 'text/plain' };
      } else if (ext === 'pdf') {
        const result = await pdf(buf);
        return { text: result.text ?? "", mime: "application/pdf" };
      } else if (ext === 'docx' || ext === 'doc') {
        const result = await mammoth.extractRawText({ buffer: buf });
        return { text: result.value ?? "", mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" };
      }
    } catch (error) {
      console.error('Error reading local file:', error);
      throw new Error(`Failed to read local file: ${error.message}`);
    }
  }
  
  // Handle regular URLs with retry logic for Cloudinary
  let retries = 3;
  let res;
  let lastError;
  
  while (retries > 0) {
    try {
      res = await fetch(url, {
        headers: {
          // Add headers that might help with Cloudinary authentication
          'User-Agent': 'RoleCraft-API/1.0',
          'Accept': '*/*'
        }
      });
      
      if (res.ok) break;
      
      lastError = `Failed to fetch CV file (${res.status})`;
      retries--;
      await new Promise(resolve => setTimeout(resolve, 1000)); // Wait 1 second before retrying
    } catch (error) {
      lastError = error.message;
      retries--;
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
  }
  
  if (!res || !res.ok) {
    throw new Error(lastError || 'Failed to fetch CV file');
  }

  const mime = res.headers.get("content-type") ?? "";
  const buf = Buffer.from(await res.arrayBuffer());

  const ext = getExtensionFromUrl(url);

  if (mime.includes("pdf") || ext === "pdf") {
    const result = await pdf(buf);
    return { text: result.text ?? "", mime: "application/pdf" };
  }

  if (
    mime.includes("word") ||
    mime.includes("officedocument") ||
    ext === "docx" ||
    ext === "doc"
  ) {
    const result = await mammoth.extractRawText({ buffer: buf });
    return { text: result.value ?? "", mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" };
  }

  throw new Error("Unsupported CV format. Please upload PDF or DOCX.");
}
