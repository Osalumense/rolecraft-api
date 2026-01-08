import { config } from "../config";

export interface LLMProvider {
  generateRewrite(params: RewriteParams): Promise<RewriteResult>;
  generateCoverLetter(params: CoverLetterParams): Promise<CoverLetterResult>;
}

export interface RewriteParams {
  personalInfo?: PersonalInfo;
  cvBullets: string[];
  jobDescription: string;
  targetKeywords: string[];
  userNotes?: string;
}

export interface RewriteResult {
  rewrittenBullets: { original: string; rewritten: string }[];
  error?: string;
}

export interface PersonalInfo {
  name?: string;
  email?: string;
  phone?: string;
  location?: string;
  linkedin?: string;
  github?: string;
}

export interface CoverLetterParams {
  personalInfo?: PersonalInfo;
  cvSummary?: string;
  cvExperience?: string;
  jobDescription: string;
  companyName?: string;
  userNotes?: string;
}

export interface CoverLetterResult {
  coverLetter: string;
  error?: string;
}

export function createLLMProvider(type?: string): LLMProvider {
  const provider = type || config.llm.provider;
  switch (provider.toLowerCase()) {
    case "grok":
      return new GrokProvider();
    default:
      throw new Error(`Unsupported LLM provider: ${provider}`);
  }
}

class GrokProvider implements LLMProvider {
  private apiKey: string;
  private apiUrl: string;
  private model: string;

  constructor() {
    if (!config.llm.apiKey) {
      throw new Error("LLM_API_KEY is not set");
    }
    this.apiKey = config.llm.apiKey;
    this.apiUrl = config.llm.apiUrl;
    this.model = config.llm.model;
  }

  async generateRewrite(params: RewriteParams): Promise<RewriteResult> {
    try {
      const prompt = this.createRewritePrompt(params);
      const response = await this.callGrokAPI(prompt);
      return this.parseRewriteResponse(response, params.cvBullets);
    } catch (error) {
      console.error("Error in Grok rewrite generation:", error);
      throw error;
    }
  }

  async generateCoverLetter(params: CoverLetterParams): Promise<CoverLetterResult> {
    try {
      const prompt = this.createCoverLetterPrompt(params);
      const response = await this.callGrokAPI(prompt);
      return this.parseCoverLetterResponse(response);
    } catch (error) {
      console.error("Error in Grok cover letter generation:", error);
      throw error;
    }
  }

  private createRewritePrompt(params: RewriteParams): string {
    return `
You are a professional CV writer helping to tailor a CV for a specific job.
Your task is to rewrite the provided CV bullet points to better match the job description.

IMPORTANT CONSTRAINTS:
1. DO NOT invent new skills, experiences, or achievements.
2. DO NOT add information that is not present in the original bullets.
3. DO NOT change dates, company names, or role titles.
4. DO ONLY rewrite the provided bullets to better align with the job description.
5. Maintain factual accuracy at all costs.

CV BULLET POINTS:
${params.cvBullets.map(b => `- ${b}`).join("\n")}

JOB DESCRIPTION:
${params.jobDescription}

TARGET KEYWORDS (emphasize these when relevant):
${params.targetKeywords.join(", ")}

${params.userNotes ? `ADDITIONAL NOTES:\n${params.userNotes}` : ""}

FORMAT YOUR RESPONSE AS JSON:
{
  "rewrittenBullets": [
    {
      "original": "Original bullet text",
      "rewritten": "Rewritten bullet text"
    },
    ...
  ]
}
`;
  }

  private createCoverLetterPrompt(params: CoverLetterParams): string {
    const personalInfoSection = params.personalInfo ? `
APPLICANT DETAILS (use these exact details):
- Name: ${params.personalInfo.name || "Not provided"}
- Email: ${params.personalInfo.email || "Not provided"}
- Phone: ${params.personalInfo.phone || "Not provided"}
- Location: ${params.personalInfo.location || "Not provided"}
${params.personalInfo.linkedin ? `- LinkedIn: linkedin.com/in/${params.personalInfo.linkedin}` : ""}
${params.personalInfo.github ? `- GitHub: github.com/${params.personalInfo.github}` : ""}
` : "";

    return `
You are an expert career coach and ATS optimization specialist. Write a compelling, modern cover letter that will pass ATS screening and impress hiring managers.

## CRITICAL REQUIREMENTS:

### ATS OPTIMIZATION:
- Naturally incorporate EXACT keywords and phrases from the job description
- Mirror the job's technical terms (e.g., if JD says "Laravel", use "Laravel" not "PHP framework")
- Include specific technologies, methodologies, and skills mentioned in the JD
- Use industry-standard terminology that ATS systems recognize

### WRITING STYLE - AVOID THESE CLICHÉS:
❌ "I am excited to apply..."
❌ "I am writing to express my interest..."
❌ "I believe I would be a great fit..."
❌ "I am confident that..."
❌ Generic openings about the company's mission
❌ Overly formal or stiff language

### WRITING STYLE - DO THIS INSTEAD:
✅ Open with a HOOK - a specific achievement, metric, or unique value proposition
✅ Lead with IMPACT - quantified results from past work (%, numbers, scale)
✅ Show don't tell - demonstrate skills through concrete examples
✅ Match the company's tone (startup = conversational, enterprise = professional)
✅ Create a narrative arc: Hook → Relevant Experience → Why This Role → Call to Action
✅ Be specific about what you'll bring to THIS role, not generic capabilities

### STRUCTURE (3-4 paragraphs, 250-350 words):
1. **HOOK PARAGRAPH**: Start with your strongest, most relevant achievement with metrics. Connect it directly to what the role needs.
2. **VALUE PARAGRAPH**: 2-3 specific examples from your experience that directly address the JD requirements. Use numbers and outcomes.
3. **FIT PARAGRAPH**: Why this specific role/company interests you AND what unique perspective you bring. Be specific, not generic.
4. **CLOSING**: Confident but not arrogant. Specific next step. Include contact info naturally.

### CONSTRAINTS:
- Only reference skills/experience actually present in the CV
- Use the applicant's real name and contact details
- No placeholders like [Company Name] or [Date] - write it ready to send
- If company name unknown, address to "Hiring Manager" or the team

${personalInfoSection}

${params.cvSummary ? `CV SUMMARY:\n${params.cvSummary}` : ""}

${params.cvExperience ? `CV EXPERIENCE:\n${params.cvExperience}` : ""}

JOB DESCRIPTION (extract keywords and requirements from this):
${params.jobDescription}

${params.companyName ? `COMPANY: ${params.companyName}` : ""}

${params.userNotes ? `ADDITIONAL NOTES FROM APPLICANT:\n${params.userNotes}` : ""}

Write the cover letter now. Make it compelling, keyword-rich, and ready to send.
`;
  }

  private async callGrokAPI(prompt: string): Promise<string> {
    try {
      const response = await fetch(this.apiUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${this.apiKey}`,
        },
        body: JSON.stringify({
          model: this.model,
          messages: [{ role: "user", content: prompt }],
          temperature: 0.3,
          max_tokens: 2048,
        }),
      });

      if (!response.ok) {
        const error = await response.text();
        throw new Error(`Grok API error: ${response.status} ${error}`);
      }

      const data: any = await response.json();
      return data.choices[0]?.message?.content || "";
    } catch (error) {
      console.error("Error calling Grok API:", error);
      throw error;
    }
  }

  private parseRewriteResponse(response: string, originalBullets: string[]): RewriteResult {
    try {
      // Try to extract JSON from the response
      const jsonMatch = response.match(/\{[\s\S]*\}/);
      const jsonStr = jsonMatch ? jsonMatch[0] : response;
      
      const parsed = JSON.parse(jsonStr);
      
      if (!Array.isArray(parsed.rewrittenBullets)) {
        throw new Error("Invalid response format: rewrittenBullets is not an array");
      }
      
      // Validate and sanitize the response
      const rewrittenBullets = parsed.rewrittenBullets.map((item: { original?: string; rewritten?: string }, index: number) => {
        const original = item.original || originalBullets[index] || "";
        const rewritten = item.rewritten || original;
        return { original, rewritten };
      });
      
      // Ensure we have all original bullets
      const result: RewriteResult = {
        rewrittenBullets: [],
      };
      
      // Match rewritten bullets with originals, fallback to original if no match
      for (const bullet of originalBullets) {
        const match = rewrittenBullets.find((item: { original: string; rewritten: string }) => item.original === bullet);
        if (match) {
          result.rewrittenBullets.push(match);
        } else {
          result.rewrittenBullets.push({ original: bullet, rewritten: bullet });
        }
      }
      
      return result;
    } catch (error) {
      console.error("Error parsing rewrite response:", error);
      return {
        rewrittenBullets: originalBullets.map(b => ({ original: b, rewritten: b })),
        error: "Failed to parse LLM response. Using original bullets.",
      };
    }
  }

  private parseCoverLetterResponse(response: string): CoverLetterResult {
    // For cover letter, we just return the raw text with minimal cleaning
    const cleanedResponse = response
      .replace(/^```.*$/gm, "") // Remove code blocks
      .replace(/^\s*Cover Letter\s*$/im, "") // Remove "Cover Letter" header
      .trim();
    
    return {
      coverLetter: cleanedResponse,
    };
  }
}
