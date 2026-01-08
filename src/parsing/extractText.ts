import * as pdfjsLib from "pdfjs-dist/legacy/build/pdf.mjs";
import mammoth from "mammoth";
import { v2 as cloudinary } from "cloudinary";

async function extractPdfText(buffer: Buffer): Promise<string> {
  const data = new Uint8Array(buffer);
  const doc = await pdfjsLib.getDocument({ data }).promise;
  let text = "";
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i);
    const content = await page.getTextContent();
    const pageText = content.items.map((item: any) => item.str).join(" ");
    text += pageText + "\n";
  }
  return text;
}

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
        const text = await extractPdfText(buf);
        return { text, mime: "application/pdf" };
      } else if (ext === 'docx' || ext === 'doc') {
        const result = await mammoth.extractRawText({ buffer: buf });
        return { text: result.value ?? "", mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" };
      }
    } catch (error: unknown) {
      console.error('Error reading local file:', error);
      throw new Error(`Failed to read local file: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
  
  // For Cloudinary URLs, download using authenticated API
  if (url.includes('res.cloudinary.com')) {
    const match = url.match(/\/raw\/upload\/(?:v\d+\/)?(.+)$/);
    if (match && match[1]) {
      const publicId = match[1];
      console.log("[DEBUG] Downloading from Cloudinary, public_id:", publicId);
      try {
        // Use cloudinary.utils.private_download_url for authenticated download
        const downloadUrl = cloudinary.utils.private_download_url(publicId, "pdf", {
          resource_type: "raw",
          expires_at: Math.floor(Date.now() / 1000) + 3600,
        });
        console.log("[DEBUG] Private download URL:", downloadUrl);
        
        const res = await fetch(downloadUrl);
        console.log("[DEBUG] Download response status:", res.status);
        
        if (res.ok) {
          const buf = Buffer.from(await res.arrayBuffer());
          const ext = getExtensionFromUrl(url);
          
          if (ext === "pdf") {
            const text = await extractPdfText(buf);
            return { text, mime: "application/pdf" };
          }
          if (ext === "docx" || ext === "doc") {
            const result = await mammoth.extractRawText({ buffer: buf });
            return { text: result.value ?? "", mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" };
          }
        }
      } catch (err) {
        console.log("[DEBUG] Cloudinary download error:", err);
      }
    }
  }
  
  // Fallback to direct URL fetch
  let fetchUrl = url;
  
  // Handle regular URLs with retry logic
  let retries = 3;
  let res;
  let lastError;
  
  while (retries > 0) {
    try {
      res = await fetch(fetchUrl, {
        headers: {
          'User-Agent': 'RoleCraft-API/1.0',
          'Accept': '*/*'
        }
      });
      
      if (res.ok) break;
      
      lastError = `Failed to fetch CV file (${res.status})`;
      retries--;
      await new Promise(resolve => setTimeout(resolve, 1000));
    } catch (error: unknown) {
      lastError = error instanceof Error ? error.message : String(error);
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
    const text = await extractPdfText(buf);
    return { text, mime: "application/pdf" };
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

export async function extractTextFromBuffer(buffer: Buffer, extension: string): Promise<ExtractedText> {
  const ext = extension.toLowerCase().replace('.', '');
  
  if (ext === 'pdf') {
    const text = await extractPdfText(buffer);
    return { text, mime: "application/pdf" };
  }
  
  if (ext === 'docx' || ext === 'doc') {
    const result = await mammoth.extractRawText({ buffer });
    return { text: result.value ?? "", mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" };
  }
  
  if (ext === 'txt') {
    return { text: buffer.toString('utf-8'), mime: 'text/plain' };
  }
  
  throw new Error("Unsupported CV format. Please upload PDF or DOCX.");
}
