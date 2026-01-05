export interface LLMProvider {
  generateRewrite(params: RewriteParams): Promise<RewriteResult>;
  generateCoverLetter(params: CoverLetterParams): Promise<CoverLetterResult>;
}

export interface RewriteParams {
  cvBullets: string[];
  jobDescription: string;
  targetKeywords: string[];
  userNotes?: string;
}

export interface RewriteResult {
  rewrittenBullets: { original: string; rewritten: string }[];
  error?: string;
}

export interface CoverLetterParams {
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

export function createLLMProvider(type: string): LLMProvider {
  switch (type.toLowerCase()) {
    case "grok":
      return new GrokProvider();
    default:
      throw new Error(`Unsupported LLM provider: ${type}`);
  }
}

class GrokProvider implements LLMProvider {
  private apiKey: string;

  constructor() {
    const apiKey = process.env.GROK_API_KEY;
    if (!apiKey) {
      throw new Error("GROK_API_KEY is not set");
    }
    this.apiKey = apiKey;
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
    return `
You are a professional cover letter writer helping a job applicant create a compelling cover letter.

IMPORTANT CONSTRAINTS:
1. DO NOT invent skills, experiences, or qualifications that are not mentioned in the CV summary or experience.
2. DO NOT make specific claims about past work that cannot be inferred from the provided CV information.
3. DO create a professional, well-structured cover letter that highlights relevant experience for the job.
4. Keep the letter concise (300-400 words) and focused on the most relevant qualifications.

${params.cvSummary ? `CV SUMMARY:\n${params.cvSummary}` : ""}

${params.cvExperience ? `CV EXPERIENCE HIGHLIGHTS:\n${params.cvExperience}` : ""}

JOB DESCRIPTION:
${params.jobDescription}

${params.companyName ? `COMPANY: ${params.companyName}` : ""}

${params.userNotes ? `ADDITIONAL NOTES:\n${params.userNotes}` : ""}

FORMAT YOUR RESPONSE AS A COMPLETE COVER LETTER, ready to be used by the applicant.
`;
  }

  private async callGrokAPI(prompt: string): Promise<string> {
    try {
      const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${this.apiKey}`,
        },
        body: JSON.stringify({
          model: "mixtral-8x7b-32768",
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
