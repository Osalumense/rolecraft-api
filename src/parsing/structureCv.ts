export type StructuredCv = {
  rawText: string;
  personalInfo: {
    name?: string;
    email?: string;
    phone?: string;
    location?: string;
    linkedin?: string;
    github?: string;
  };
  sections: {
    summary?: string;
    experience?: string;
    skills?: string;
    education?: string;
  };
};

function extractPersonalInfo(text: string): StructuredCv["personalInfo"] {
  const info: StructuredCv["personalInfo"] = {};
  
  // Extract email
  const emailMatch = text.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
  if (emailMatch) {
    info.email = emailMatch[0];
  }
  
  // Extract phone (various formats including international)
  const phoneMatch = text.match(/\+?\d{1,3}[-.\s]?\d{2,4}[-.\s]?\d{3,4}[-.\s]?\d{2,4}/);
  if (phoneMatch) {
    info.phone = phoneMatch[0].trim();
  }
  
  // Extract LinkedIn - handle various formats
  const linkedinMatch = text.match(/(?:linkedin\.com\/in\/|linkedin:\s*|LinkedIn\s*)([a-zA-Z0-9-]+)/i);
  if (linkedinMatch && linkedinMatch[1] && linkedinMatch[1].toLowerCase() !== 'linkedin') {
    info.linkedin = linkedinMatch[1];
  }
  
  // Extract GitHub - handle URL formats only (not just "GitHub" word)
  const githubMatch = text.match(/github\.com\/([a-zA-Z0-9-]+)/i);
  if (githubMatch && githubMatch[1]) {
    info.github = githubMatch[1];
  }
  
  // Extract location first - look for city/country patterns
  const locationPatterns = [
    /([A-Z][a-z]+,\s*[A-Z][a-z]+)\s*\.?\s*\|\|/,  // "Paris, France. ||" format
    /(?:location|address|based in|residing in)[:\s]+([A-Za-z\s,]+)/i,
  ];
  for (const pattern of locationPatterns) {
    const match = text.match(pattern);
    if (match && match[1]) {
      info.location = match[1].trim().replace(/\.$/, '');
      break;
    }
  }
  
  // Extract name - usually at the very beginning of the CV
  // Handle formats like "STEPHEN AKUGBE Paris, France. ||" or just "Stephen Akugbe"
  const lines = text.split('\n').map(l => l.trim()).filter(Boolean);
  const firstLine = lines[0];
  if (firstLine) {
    // Remove location from the first line if present
    let namePart = firstLine;
    if (info.location) {
      namePart = firstLine.replace(info.location, '').replace(/\s*\.\s*\|\|.*$/, '').trim();
    }
    // Extract name: typically 2-3 words, all caps or title case
    const nameMatch = namePart.match(/^([A-Z][A-Za-z]+(?:\s+[A-Z][A-Za-z]+){1,2})/);
    if (nameMatch && nameMatch[1]) {
      info.name = nameMatch[1];
    } else if (/^[A-Za-z\s.'-]{2,40}$/.test(namePart) && !namePart.includes('@')) {
      info.name = namePart;
    }
  }
  
  return info;
}

function findSection(text: string, headings: string[]): string | undefined {
  const lower = text.toLowerCase();
  
  // First try to find headings with newline prefix
  let indices = headings
    .flatMap(h => {
      // Try different heading patterns
      const patterns = [
        `\n${h.toLowerCase()}`, // Standard newline prefix
        `\n${h.toLowerCase()}:`, // With colon
        `\n${h.toLowerCase()} `, // With space
        `\n${h.toLowerCase()}\n`, // With newline after
        ` ${h.toLowerCase()} `, // With spaces around (for centered headings)
        `\t${h.toLowerCase()}` // With tab prefix
      ];
      
      return patterns.flatMap(pattern => {
        const i = lower.indexOf(pattern);
        return i >= 0 ? [{ h, i }] : [];
      });
    })
    .sort((a, b) => a.i - b.i);
  
  // If no matches with newline prefix, try without prefix (for headings at start of document)
  if (indices.length === 0) {
    indices = headings
      .map(h => ({ h, i: lower.indexOf(h.toLowerCase()) }))
      .filter(x => x.i >= 0 && x.i < 200) // Only consider matches near the start
      .sort((a, b) => a.i - b.i);
  }

  if (indices.length === 0) return undefined;

  const first = indices[0];
  if (!first) return undefined;

  const start = first.i;
  
  // Find the end of the heading line
  const afterHeading = text.indexOf("\n", start + 1);
  const sectionStart = afterHeading >= 0 ? afterHeading + 1 : start + first.h.length + 1;

  // Find the next section heading
  const potentialNextHeadings = [
    ...headings,
    "references", "interests", "languages", "projects", "publications", "awards", "certifications"
  ];
  
  const nextHeadingIndex = potentialNextHeadings
    .flatMap(h => {
      // Try different patterns for next heading
      const patterns = [`\n${h.toLowerCase()}`, `\n${h.toLowerCase()}:`, `\n${h.toLowerCase()} `];
      return patterns.flatMap(pattern => {
        const j = lower.indexOf(pattern, sectionStart);
        return j >= 0 ? [j] : [];
      });
    })
    .filter(j => j > start)
    .sort((a, b) => a - b)[0];

  const end = typeof nextHeadingIndex === "number" ? nextHeadingIndex : text.length;
  const value = text.slice(sectionStart, end).trim();
  return value.length ? value : undefined;
}

export function structureCv(rawText: string): StructuredCv {
  const normalized = rawText.replace(/\r\n/g, "\n").replace(/\t/g, " ").replace(/[ ]{2,}/g, " ").trim();

  const summary = findSection(normalized, ["summary", "profile", "professional summary", "about me", "objective", "personal statement"]);
  const experience = findSection(normalized, ["experience", "work experience", "employment", "professional experience", "work history", "career", "positions"]);
  const skills = findSection(normalized, ["skills", "technical skills", "technologies", "expertise", "competencies", "qualifications", "proficiencies"]);
  const education = findSection(normalized, ["education", "academic", "certifications", "qualifications", "degrees", "training"]);

  // If experience section is still not found, try to extract it from the raw text
  let extractedExperience = experience;
  if (!extractedExperience) {
    // Look for common experience patterns
    const experiencePatterns = [
      /(?:20\d{2}|19\d{2})\s*[-–—]\s*(?:20\d{2}|19\d{2}|present|current)/gi, // Date ranges
      /(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+\d{4}/gi, // Month year patterns
    ];
    
    for (const pattern of experiencePatterns) {
      if (pattern.test(normalized)) {
        // If we find date patterns, extract a reasonable chunk of text around them
        const matches = normalized.match(pattern);
        if (matches && matches.length > 0) {
          // Find the first match and extract text around it
          const firstMatchIndex = normalized.indexOf(matches[0]);
          const startIndex = Math.max(0, firstMatchIndex - 200);
          const endIndex = Math.min(normalized.length, firstMatchIndex + 1000);
          extractedExperience = normalized.substring(startIndex, endIndex);
          break;
        }
      }
    }
  }

  return {
    rawText: normalized,
    personalInfo: extractPersonalInfo(normalized),
    sections: {
      summary,
      experience: extractedExperience,
      skills,
      education,
    },
  };
}
