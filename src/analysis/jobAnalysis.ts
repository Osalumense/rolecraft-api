import { cosineSimilarity, termFreq, tokenize, topTerms } from "./textScore";

export type JobAnalysisResult = {
  keywords: string[];
  responsibilities: string[];
  seniority: string;
};

export type BulletMatch = {
  bullet: string;
  score: number;
};

function detectSeniority(jobText: string): string {
  const t = jobText.toLowerCase();
  if (t.includes("staff") || t.includes("principal")) return "staff";
  if (t.includes("senior") || t.includes("lead")) return "senior";
  if (t.includes("mid") || t.includes("intermediate")) return "mid";
  if (t.includes("junior") || t.includes("entry")) return "junior";
  return "unknown";
}

// Technical skills that are commonly found in job descriptions
const technicalSkillsKeywords = [
  // Programming languages
  "javascript", "typescript", "python", "java", "c++", "c#", "ruby", "go", "golang", "php", "swift", "kotlin", "rust",
  // Web technologies
  "html", "css", "react", "angular", "vue", "node", "express", "fastify", "django", "flask", "spring", "rails",
  // Databases
  "sql", "mysql", "postgresql", "mongodb", "nosql", "redis", "elasticsearch", "dynamodb", "firebase",
  // Cloud & DevOps
  "aws", "azure", "gcp", "cloud", "docker", "kubernetes", "terraform", "ci/cd", "jenkins", "github", "gitlab",
  // Mobile
  "android", "ios", "react native", "flutter", "swift", "kotlin",
  // Data
  "machine learning", "ai", "data science", "big data", "hadoop", "spark", "tableau", "power bi",
  // Other tech
  "microservices", "rest", "graphql", "api", "serverless", "websocket", "oauth", "jwt", "saas"
];

// Extract technical skills from job text
function extractTechnicalSkills(jobText: string): string[] {
  const lowerText = jobText.toLowerCase();
  return technicalSkillsKeywords.filter(skill => {
    // Check if the skill is mentioned in the job text
    return lowerText.includes(skill);
  });
}

// Extract key requirements from job text
function extractRequirements(jobText: string): string[] {
  // Look for sections that typically contain requirements
  const requirementSections = [
    "requirements", "qualifications", "what you'll need", "what we're looking for",
    "skills", "experience", "must have", "required", "profile", "you have"
  ];
  
  // Split the text into lines
  const lines = jobText.replace(/\r\n/g, "\n").split("\n");
  
  // Find requirement bullet points
  const requirements: string[] = [];
  let inRequirementsSection = false;
  
  for (let i = 0; i < lines.length; i++) {
    const currentLine = lines[i] || "";
    const line = currentLine.trim().toLowerCase();
    
    // Check if this line starts a requirements section
    if (requirementSections.some(section => line.includes(section))) {
      inRequirementsSection = true;
      continue;
    }
    
    // If we're in a requirements section and this line is a bullet point
    if (inRequirementsSection && line) {
      // Check if it's a bullet point or numbered list item
      if (/^[-•*]/.test(currentLine) || /^\d+\./.test(currentLine)) {
        const requirement = currentLine.replace(/^([-•*]|\d+\.)\s*/, "").trim();
        if (requirement.length > 10) { // Only add substantial requirements
          requirements.push(requirement);
        }
      } else if (line.length > 15 && !line.includes(":")) {
        // Also include non-bullet lines that might be requirements
        requirements.push(currentLine.trim());
      }
      
      // Stop if we've found enough requirements or hit another section
      if (requirements.length >= 15 || 
          (i > 0 && currentLine.trim() === "" && lines[i+1] && /^[A-Z]/.test(lines[i+1] || ""))) {
        inRequirementsSection = false;
      }
    }
  }
  
  // If we didn't find enough requirements, look for bullet points anywhere
  if (requirements.length < 5) {
    for (const line of lines) {
      if (/^[-•*]/.test(line) || /^\d+\./.test(line)) {
        const requirement = line.replace(/^([-•*]|\d+\.)\s*/, "").trim();
        if (requirement.length > 10 && !requirements.includes(requirement)) {
          requirements.push(requirement);
          if (requirements.length >= 15) break;
        }
      }
    }
  }
  
  return requirements;
}

export function analyzeJob(jobText: string): JobAnalysisResult {
  // Get basic tokens and filter out common words
  const tokens = tokenize(jobText);
  
  // Extract top keywords
  const keywords = topTerms(tokens, 25);
  
  // Extract technical skills
  const technicalSkills = extractTechnicalSkills(jobText);
  
  // Combine technical skills with keywords, prioritizing technical skills
  const combinedKeywords = [...new Set([...technicalSkills, ...keywords])].slice(0, 25);
  
  // Extract responsibilities and requirements
  const responsibilities = jobText
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map(l => l.trim())
    .filter(Boolean)
    .filter(l => /^[-•*]/.test(l) || /^\d+\./.test(l))
    .map(l => l.replace(/^([-•*]|\d+\.)\s*/, ""))
    .slice(0, 20);
  
  // Get additional requirements
  const requirements = extractRequirements(jobText);
  
  // Combine responsibilities with requirements if we don't have enough
  const finalResponsibilities = responsibilities.length > 5 ? 
    responsibilities : 
    [...new Set([...responsibilities, ...requirements])].slice(0, 20);

  return {
    keywords: combinedKeywords,
    responsibilities: finalResponsibilities,
    seniority: detectSeniority(jobText),
  };
}

export function extractBulletsFromCvExperience(experienceText?: string): string[] {
  if (!experienceText) return [];
  const lines = experienceText
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map(l => l.trim())
    .filter(Boolean);

  const bullets = lines
    .filter(l => /^[-•*]/.test(l))
    .map(l => l.replace(/^[-•*]\s*/, ""))
    .filter(l => l.length >= 8);

  if (bullets.length > 0) return bullets;

  // fallback: split by sentences if no bullet markers
  return experienceText
    .split(/[.!?]\s+/)
    .map(s => s.trim())
    .filter(s => s.length >= 20)
    .slice(0, 40);
}

export function matchBulletsToJob(bullets: string[], jobText: string, limit: number): BulletMatch[] {
  const jobVec = termFreq(tokenize(jobText));

  const scored = bullets
    .map(b => ({
      bullet: b,
      score: cosineSimilarity(termFreq(tokenize(b)), jobVec),
    }))
    .filter(x => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);

  return scored;
}
