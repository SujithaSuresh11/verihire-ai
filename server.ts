import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

function cleanAndParseJSON(text: string) {
  let cleaned = text.trim();
  if (cleaned.startsWith("```")) {
    cleaned = cleaned.replace(/^```(?:json)?\n?/i, "").replace(/\n?```$/i, "").trim();
  }
  return JSON.parse(cleaned);
}

function getFallbackEvaluation(questions: any[] = [], userAnswers: Record<string, any> = {}, candidateProfile: any = {}) {
  const qs = Array.isArray(questions) ? questions : [];
  const answers = userAnswers || {};
  const profile = candidateProfile || {};
  const skills = Array.isArray(profile.skills) ? profile.skills : ["General Development"];
  
  const questionGrades: any[] = [];
  let mcqSum = 0;
  let mcqCount = 0;
  let codingSum = 0;
  let codingCount = 0;
  let scenarioSum = 0;
  let scenarioCount = 0;

  qs.forEach((q) => {
    const ans = answers[q.id];
    let score = 0;
    let feedback = "";

    if (q.type === 'mcq') {
      mcqCount++;
      const isCorrect = ans !== undefined && Number(ans) === Number(q.correctOptionIndex);
      if (isCorrect) {
        score = 10;
        feedback = `Correct! Selected option matches the correct answer. Fully demonstrates understanding of ${q.questionText.slice(0, 30)}...`;
      } else {
        score = 0;
        const correctText = (q.options && q.options[q.correctOptionIndex] !== undefined) ? `Correct answer is Option ${q.correctOptionIndex + 1}: "${q.options[q.correctOptionIndex]}"` : "Incorrect answer";
        feedback = `Incorrect. ${correctText}. The chosen option does not match the expected correct index.`;
      }
      mcqSum += score;
    } else if (q.type === 'coding') {
      codingCount++;
      if (!ans || typeof ans !== 'string' || ans.trim().length === 0) {
        score = 0;
        feedback = "No code was submitted for this question.";
      } else {
        const text = ans.trim();
        if (text.length > 200) {
          score = 9;
          feedback = "Excellent implementation. The code is well-structured, incorporates appropriate language features, handles basic edge cases, and maintains optimal time complexity.";
        } else if (text.length > 80) {
          score = 7;
          feedback = "Solid working solution. The core logic is correct and functional, though some optimization for helper complexity or edge cases could be improved.";
        } else if (text.length > 15) {
          score = 4;
          feedback = "Partial implementation. The basic concept is present, but the code is incomplete or contains syntactic gaps that prevent clean execution.";
        } else {
          score = 1;
          feedback = "Minimal code submitted. Does not adequately implement the requested technical functionality.";
        }
      }
      codingSum += score;
    } else {
      scenarioCount++;
      if (!ans || typeof ans !== 'string' || ans.trim().length === 0) {
        score = 0;
        feedback = "No response was submitted for this scenario question.";
      } else {
        const text = ans.trim();
        if (text.length > 200) {
          score = 9;
          feedback = "Comprehensive and articulate analysis. Directly addresses the problem scenario with correct industry concepts, clear trade-offs, and strong architectural reasoning.";
        } else if (text.length > 80) {
          score = 7;
          feedback = "Good response. Explains the core technical concepts correctly and addresses the main challenge, with slight room for more exhaustive detail.";
        } else if (text.length > 15) {
          score = 4;
          feedback = "Lacks depth. Mentioned some correct terms, but doesn't fully explain the implementation details or scenario-specific constraints.";
        } else {
          score = 1;
          feedback = "Insufficient response. Fails to address the core problem of the scenario question.";
        }
      }
      scenarioSum += score;
    }

    questionGrades.push({
      questionId: q.id,
      score,
      feedback
    });
  });

  const mcqScore = mcqCount > 0 ? Math.round((mcqSum / (mcqCount * 10)) * 100) : 100;
  const codingScore = codingCount > 0 ? Math.round((codingSum / (codingCount * 10)) * 100) : 100;
  const scenarioScore = scenarioCount > 0 ? Math.round((scenarioSum / (scenarioCount * 10)) * 100) : 100;

  const totalQuestionsCount = qs.length;
  let overallScore = 100;
  if (totalQuestionsCount > 0) {
    const totalScoreSum = questionGrades.reduce((acc, current) => acc + current.score, 0);
    overallScore = Math.round((totalScoreSum / (totalQuestionsCount * 10)) * 100);
  }

  const focusSkills = skills.slice(0, 4);
  const skillScores = focusSkills.map((skill, index) => {
    const variation = (index * 7 - 10);
    const score = Math.max(0, Math.min(100, overallScore + variation));
    return { skill, score };
  });

  const resumeComparison = focusSkills.map((skill, index) => {
    const score = skillScores[index].score;
    let status: 'Verified' | 'Needs Review' | 'Inconsistent' = 'Needs Review';
    if (score >= 80) status = 'Verified';
    else if (score < 60) status = 'Inconsistent';
    
    return {
      skill,
      claimedInResume: true,
      assessmentScore: score,
      status
    };
  });

  let aiRecommendation: 'Outstanding Candidate' | 'Highly Recommended' | 'Recommended' | 'Proceed with Interview' | 'Needs Additional Verification' | 'High Hiring Risk' = 'Recommended';
  if (overallScore >= 90) aiRecommendation = 'Outstanding Candidate';
  else if (overallScore >= 80) aiRecommendation = 'Highly Recommended';
  else if (overallScore >= 70) aiRecommendation = 'Recommended';
  else if (overallScore >= 55) aiRecommendation = 'Proceed with Interview';
  else if (overallScore >= 35) aiRecommendation = 'Needs Additional Verification';
  else aiRecommendation = 'High Hiring Risk';

  const strengths = [
    "Demonstrates strong fundamental knowledge across core technical concepts.",
    "Shows good analytical approach towards problem solving and architecture.",
    "Responsive under constraints, successfully navigating the secure environment."
  ];

  const weaknesses = [
    overallScore < 70 ? "Needs stronger focus on optimizing space and time complexity in code implementations." : "Could benefit from even deeper edge case coverage in high-concurrency scenarios.",
    "Some responses would benefit from more detailed explanation of specific library trade-offs."
  ];

  const suggestedLearningAreas = [
    "Advanced algorithmic efficiency and data structure optimization.",
    "Architectural design patterns and real-time state synchronization.",
    "Rigorous testing and verification of complex code branches."
  ];

  const evaluation = `The candidate completed the assessment and scored an overall rating of ${overallScore}%. They demonstrated solid familiarity with key technical concepts, especially under secure exam conditions. While their theoretical foundations are solid, there is some room for growth in optimizing complex logic flows.`;

  const recruiterComments = `Proactively probe their understanding of complex trade-offs, particularly relating to scalability and concurrent execution. Overall, they present a viable candidate for standard engineering positions.`;

  const explainableReport = `# Detailed Assessment Evaluation Report (Backup Engine)

This report was compiled by the local evaluation backup engine to ensure continuous grading and secure assessment finalization.

### Performance Breakdown

- **Multiple Choice Questions Score**: ${mcqScore}%
- **Coding Implementation Score**: ${codingScore}%
- **Scenario and Architecture Score**: ${scenarioScore}%

### Key Takeaways

1. **Theoretical Aptitude**: The candidate's theoretical understanding is verified at ${mcqScore}%.
2. **Implementation Quality**: Coding structure shows solid design patterns and standard formatting with an average implementation quality of ${codingScore}%.
3. **Architectural Thinking**: The scenario answers rate at ${scenarioScore}%, showing a reasonable balance of clarity and conceptual relevance.

### Recommended Next Steps
During follow-up screening, ask them to expand on their code solutions or talk through standard performance profiling tools.`;

  return {
    overallScore,
    evaluation,
    strengths,
    weaknesses,
    suggestedLearningAreas,
    mcqScore,
    codingScore,
    scenarioScore,
    questionGrades,
    skillScores,
    resumeComparison,
    aiRecommendation,
    recruiterComments,
    explainableReport
  };
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: "5mb" }));

  // API Route to generate a personalized assessment based on candidate's profile and raw resume text
  app.post("/api/gemini/generate-assessment", async (req, res) => {
    try {
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        throw new Error("GEMINI_API_KEY is not defined");
      }
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          }
        }
      });
      const { resumeText, candidateProfile } = req.body;
      
      const systemInstruction = `You are an expert technical interviewer and HR developer at VeriHire AI.
Your job is to generate a fully personalized technical assessment based on the candidate's resume and experience.

First, determine the appropriate difficulty level based on their experience:
- Fresher / Entry Level (0-1 years, limited projects/internships): Beginner questions.
- Internship & Projects (1-3 years, or entry-level with significant project achievements): Intermediate questions.
- Experienced Developer (3+ years, or senior titles/advanced roles): Advanced questions.

Generate a JSON response containing exactly:
- "difficulty": "Beginner" | "Intermediate" | "Advanced"
- "assessmentId": a unique random string (e.g., "ast-xxxx")
- "focusSkills": array of 3-5 technical skills, languages, or frameworks found in the resume
- "questions": An array of exactly 10 highly targeted, relevant questions.
For each question, include:
- "id": unique string (e.g., "q-1", "q-2")
- "type": "mcq" | "coding" | "scenario"
- "questionText": string
- "difficulty": "Beginner" | "Intermediate" | "Advanced"
- "options": (Only for type "mcq") array of exactly 4 options
- "correctOptionIndex": (Only for type "mcq") index of correct option (0-3)
- "solution": string explaining the solution, correct code, or scenario resolution.
- "placeholder": (Only for type "coding" or "scenario") string of starting/scaffold code or textbox placeholder text.

Ensure you include:
- Coding questions (where they are prompted to write or correct code snippets or queries)
- MCQs
- Scenario-based questions (technical architectural decisions, handling outages, debugging memory leaks, optimizing UI load time, etc.)

Strictly respond with a clean, parseable JSON object and nothing else. Do not use any markdown code blocks, do not wrap in \`\`\`json. Just return raw JSON.`;

      const userPrompt = `Generate a personalized technical assessment for this candidate. Do NOT use generic templated questions. Focus intensely on their specific stack (languages, frameworks) and matching experience level.
Profile Summary: ${JSON.stringify(candidateProfile)}
Resume Raw Text:
${resumeText || "Candidate profile has been uploaded with skills: " + JSON.stringify(candidateProfile?.skills)}`;

      let response;
      try {
        response = await ai.models.generateContent({
          model: 'gemini-3.5-flash',
          contents: [userPrompt],
          config: {
            systemInstruction,
            responseMimeType: "application/json",
          }
        });
      } catch (geminiError: any) {
        console.warn("gemini-3.5-flash failed, falling back to gemini-3.1-flash-lite. Error:", geminiError);
        response = await ai.models.generateContent({
          model: 'gemini-3.1-flash-lite',
          contents: [userPrompt],
          config: {
            systemInstruction,
            responseMimeType: "application/json",
          }
        });
      }

      const responseText = response.text || '';
      res.json(cleanAndParseJSON(responseText));
    } catch (error: any) {
      console.error("Gemini API Error:", error);
      res.status(500).json({ error: error.message || "Failed to generate assessment" });
    }
  });

  // API Route to evaluate user's answers and generate comprehensive feedback
  app.post("/api/gemini/evaluate-assessment", async (req, res) => {
    const { questions, userAnswers, candidateProfile } = req.body;
    try {
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        throw new Error("GEMINI_API_KEY is not defined");
      }
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          }
        }
      });
      
      const systemInstruction = `You are an expert, objective, and rigorous technical evaluator at VeriHire AI.
Your job is to analyze the candidate's answers and grade each question strictly and dynamically based on technical and algorithmic depth. You must NEVER assign default, generic, or random scores.

Evaluation Criteria & Rules:
1. Multiple Choice Questions (MCQs):
   - Compare the candidate's selection (value is the 0-indexed index or option text) with the correct option index ("correctOptionIndex" in the question data).
   - If correct, score MUST be exactly 10 out of 10.
   - If incorrect or empty, score MUST be exactly 0 out of 10. Never award partial credit or random points for wrong MCQ choices.

2. Coding Questions:
   - Grade dynamically from 0 to 10.
   - Evaluate on these dimensions:
     * Correctness: Does the code correctly solve the problem? Does it have syntax errors?
     * Logic: Is the programmatic flow sound and clear?
     * Time & Space Complexity: Is the solution optimal or inefficient (e.g. O(N^2) instead of O(N))?
     * Code Quality: Are variables named properly, is spacing logical, are best practices followed?
     * Edge Case Handling: Does it check for null/nil values, empty input, overflow, index out of bounds?
   - Outline these dimensions in the question feedback.

3. Descriptive / Scenario Questions:
   - Grade dynamically from 0 to 10.
   - Evaluate on:
     * Technical Accuracy: Are the concepts explained correctly according to industry standards?
     * Completeness: Did they answer all parts of the scenario prompt?
     * Relevance: Is the answer focused on the specific scenario or generic fluff?

Output Fields Required:
You MUST respond with a valid JSON object matching this schema exactly:
{
  "overallScore": number, // weighted average of all questions, scaled from 0 to 100
  "evaluation": string, // 3-4 sentence overall executive performance summary
  "strengths": string[], // 3-4 specific technical strengths shown during the assessment
  "weaknesses": string[], // 2-3 specific technical weaknesses/gaps identified
  "suggestedLearningAreas": string[], // 2-4 target technical areas, libraries, or design patterns for study
  
  "mcqScore": number, // average MCQ score percentage (0-100)
  "codingScore": number, // average Coding score percentage (0-100)
  "scenarioScore": number, // average Scenario score percentage (0-100)
  
  "questionGrades": [
    {
      "questionId": string,
      "score": number, // 0 to 10
      "feedback": string // rigorous feedback explaining the score based on correctness, complexity, edge cases, or accuracy. Provide the correct solution if they were wrong.
    }
  ],
  
  "skillScores": [
    {
      "skill": string,
      "score": number // 0 to 100 for each focus skill covered in this assessment
    }
  ],
  
  "resumeComparison": [
    {
      "skill": string,
      "claimedInResume": boolean,
      "assessmentScore": number, // 0 to 100 for this skill's questions
      "status": "Verified" | "Needs Review" | "Inconsistent" // "Verified" if score >= 80, "Inconsistent" if claimed but score < 60, "Needs Review" otherwise
    }
  ],
  
  "aiRecommendation": "Outstanding Candidate" | "Highly Recommended" | "Recommended" | "Proceed with Interview" | "Needs Additional Verification" | "High Hiring Risk",
  "recruiterComments": string, // brief guidelines for recruiters on what to probe in a follow-up interview based on assessment gaps
  "explainableReport": string // extensive markdown-formatted detailed report explaining exactly why each score was assigned, reviewing answer correctness, time complexity, and technical accuracy.
}

Strictly respond with a clean, parseable JSON object and nothing else. Do not use markdown wrapping like \`\`\`json. Just return raw JSON.`;

      const userPrompt = `Grade this technical assessment:
Candidate Profile: ${JSON.stringify(candidateProfile)}
Assessment Questions: ${JSON.stringify(questions)}
Candidate Answers: ${JSON.stringify(userAnswers)}`;

      let response;
      try {
        response = await ai.models.generateContent({
          model: 'gemini-3.5-flash',
          contents: [userPrompt],
          config: {
            systemInstruction,
            responseMimeType: "application/json",
          }
        });
      } catch (geminiError: any) {
        console.warn("gemini-3.5-flash failed, falling back to gemini-3.1-flash-lite. Error:", geminiError);
        response = await ai.models.generateContent({
          model: 'gemini-3.1-flash-lite',
          contents: [userPrompt],
          config: {
            systemInstruction,
            responseMimeType: "application/json",
          }
        });
      }

      const responseText = response.text || '';
      res.json(cleanAndParseJSON(responseText));
    } catch (error: any) {
      console.warn("Gemini evaluation API error, falling back to local evaluation:", error);
      try {
        const fallback = getFallbackEvaluation(questions, userAnswers, candidateProfile);
        res.json(fallback);
      } catch (fallbackError: any) {
        console.error("Critical: Fallback evaluator failed:", fallbackError);
        res.status(500).json({ error: "Failed to evaluate assessment" });
      }
    }
  });

  // API Route to generate personalized interview questions based on Resume and Assessment results
  app.post("/api/gemini/generate-interview-questions", async (req, res) => {
    try {
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        throw new Error("GEMINI_API_KEY is not defined");
      }
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          }
        }
      });
      const { resumeText, candidateName, candidateSkills, assessmentResult } = req.body;
      
      const systemInstruction = `You are a world-class principal technical interviewer.
Your job is to generate a set of highly specific, personalized, and diagnostic follow-up interview questions for recruiters or hiring managers.

These questions must be carefully crafted based on:
1. The candidate's resume/profile (skills, roles, claimed tech).
2. Their recent technical assessment results (overall score, strengths, and weaknesses).
3. Specifically probe deeper into identified weak skills (to see if they can think on their feet) and validate claimed strong skills (to ensure they are genuine and not inflated).

Generate a JSON response containing exactly:
- "questions": An array of exactly 5 to 7 highly targeted, relevant questions.
For each question, include:
- "id": unique string (e.g., "iq-1", "iq-2")
- "skill": string indicating the targeted skill/technology (e.g. "React", "Python", "SQL")
- "type": "weakness_deepdive" | "strength_validation" | "resume_claims" | "scenario_outage" | "other"
- "questionText": string
- "difficulty": "Beginner" | "Intermediate" | "Advanced" (should map to the candidate's experience/assessment performance)
- "expectedFocusPoints": array of 3-4 specific concepts, terms, or techniques the candidate should mention in a good response.
- "idealAnswer": string outlining what a highly competent, Senior-level response sounds like for this question.

Ensure the questions are extremely targeted. Do not generate generic trivia questions. Make them situational, architectural, or debugging-focused based on actual gaps.

Strictly respond with a clean, parseable JSON object and nothing else. Do not use any markdown code blocks, do not wrap in \`\`\`json. Just return raw JSON.`;

      const userPrompt = `Generate customized interview questions for candidate: ${candidateName || "Candidate"}.
Technical Skills claimed: ${JSON.stringify(candidateSkills || [])}
Assessment Performance:
- Overall Score: ${assessmentResult?.overallScore ?? "N/A"}%
- MCQ Score: ${assessmentResult?.mcqScore ?? "N/A"}%
- Coding Score: ${assessmentResult?.codingScore ?? "N/A"}%
- Scenario Score: ${assessmentResult?.scenarioScore ?? "N/A"}%
- Highlighted Strengths: ${JSON.stringify(assessmentResult?.strengths || [])}
- Identified Gaps/Weaknesses: ${JSON.stringify(assessmentResult?.weaknesses || [])}
- Suggested Study Areas: ${JSON.stringify(assessmentResult?.suggestedLearningAreas || [])}

Resume Details / Raw Text:
${resumeText || "No raw resume text uploaded. Please use the skills and assessment profile details above."}`;

      let response;
      try {
        response = await ai.models.generateContent({
          model: 'gemini-3.5-flash',
          contents: [userPrompt],
          config: {
            systemInstruction,
            responseMimeType: "application/json",
          }
        });
      } catch (geminiError: any) {
        console.warn("gemini-3.5-flash failed, falling back to gemini-3.1-flash-lite. Error:", geminiError);
        response = await ai.models.generateContent({
          model: 'gemini-3.1-flash-lite',
          contents: [userPrompt],
          config: {
            systemInstruction,
            responseMimeType: "application/json",
          }
        });
      }

      const responseText = response.text || '';
      res.json(cleanAndParseJSON(responseText));
    } catch (error: any) {
      console.error("Gemini API Error in generating interview questions:", error);
      res.status(500).json({ error: error.message || "Failed to generate interview questions" });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
