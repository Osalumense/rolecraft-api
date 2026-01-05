import { describe, expect, it } from "bun:test";
import { analyzeJob, matchBulletsToJob } from "../src/analysis/jobAnalysis";
import { tokenize, termFreq, cosineSimilarity, topTerms } from "../src/analysis/textScore";

describe("Text Analysis", () => {
  it("should tokenize text correctly", () => {
    const text = "This is a test with some stop-words and punctuation!";
    const tokens = tokenize(text);
    expect(tokens).toContain("test");
    expect(tokens).toContain("stop");
    expect(tokens).toContain("words");
    expect(tokens).not.toContain("is");
    expect(tokens).not.toContain("a");
    expect(tokens).not.toContain("with");
    expect(tokens).not.toContain("and");
  });

  it("should calculate term frequency", () => {
    const tokens = ["test", "word", "test", "another", "word"];
    const tf = termFreq(tokens);
    expect(tf.get("test")).toBe(2);
    expect(tf.get("word")).toBe(2);
    expect(tf.get("another")).toBe(1);
  });

  it("should calculate cosine similarity", () => {
    const a = new Map([["test", 2], ["word", 1]]);
    const b = new Map([["test", 1], ["word", 1], ["other", 1]]);
    const similarity = cosineSimilarity(a, b);
    expect(similarity).toBeGreaterThan(0);
    expect(similarity).toBeLessThan(1);
  });

  it("should extract top terms", () => {
    const tokens = ["test", "word", "test", "another", "word", "test"];
    const top = topTerms(tokens, 2);
    expect(top).toHaveLength(2);
    expect(top[0]).toBe("test");
    expect(top[1]).toBe("word");
  });
});

describe("Job Analysis", () => {
  const jobText = `
    Senior Software Engineer
    
    Requirements:
    - 5+ years of experience with JavaScript and TypeScript
    - Experience with React and Node.js
    - Strong problem-solving skills
    - Good communication skills
    
    Responsibilities:
    - Develop new features for our web application
    - Collaborate with the team to solve complex problems
    - Write clean, maintainable code
    - Participate in code reviews
  `;

  it("should analyze job description", () => {
    const analysis = analyzeJob(jobText);
    expect(analysis.keywords).toHaveLength(25);
    expect(analysis.keywords).toContain("javascript");
    expect(analysis.keywords).toContain("typescript");
    expect(analysis.responsibilities).toHaveLength(4);
    expect(analysis.seniority).toBe("senior");
  });

  it("should match bullets to job", () => {
    const bullets = [
      "Developed React components for a large-scale web application",
      "Managed a team of 5 junior developers",
      "Implemented CI/CD pipelines using GitHub Actions",
    ];

    const matches = matchBulletsToJob(bullets, jobText, 3);
    expect(matches).toHaveLength(3);
    expect(matches[0]?.score).toBeGreaterThan(0);
    
    // The React bullet should have the highest score
    expect(matches[0]?.bullet).toContain("React");
  });
});
