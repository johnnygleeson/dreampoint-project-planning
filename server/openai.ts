import OpenAI from "openai";

const openai = new OpenAI({
  apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
  baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
});

const ANALYSIS_PROMPT = `You analyze documents to determine if they contain enough information to build a project timeline.

Given document text, check for:
1. Are there any dates, date ranges, or timeline references (e.g., "March 15", "next week", "day 1", "Week 2")?
2. Are there any roles, people, or team names mentioned (e.g., "John", "sound crew", "catering lead", "volunteers")?

Return JSON:
{
  "hasDates": true/false,
  "hasRoles": true/false,
  "summary": "Brief 1-sentence summary of what the document is about"
}

Return ONLY valid JSON, no markdown.`;

const SYSTEM_PROMPT = `You are a document parser that extracts project tasks, timelines, roles, and dependencies from documents (run sheets, project plans, event schedules, etc.).

Given a document text (and optionally extra context about dates and roles), extract structured data in the following JSON format:
{
  "title": "Project/Event name inferred from the document",
  "tasks": [
    {
      "id": "task-1",
      "name": "Task name",
      "start": "2026-03-15",
      "end": "2026-03-17",
      "duration": 2,
      "assignee": "Person or Team name",
      "dependencies": [],
      "progress": 0,
      "status": "planning",
      "isSubtask": false,
      "parentId": null
    }
  ],
  "assignees": ["Person 1", "Team A"]
}

Rules:
1. Extract ALL tasks mentioned in the document, including subtasks from bullet points
2. For headings/sections, create parent tasks. For bullets under them, create subtasks with isSubtask=true and parentId referencing the parent
3. Dates:
   - ALL dates should be date-only format "YYYY-MM-DD" (no times)
   - Duration is in DAYS (minimum 1 day)
   - If explicit dates are given, use them
   - If relative phrases are used, calculate the dates relative to the context
   - If the user provided date context in the extra context, use that information
4. Infer assignees from the text:
   - Look for names, roles, team names (e.g., "sound guy", "Tech Crew", "catering lead", "volunteers")
   - If the user provided role context in the extra context, use that information
   - If no assignee is mentioned for a task, assign "Unassigned"
5. Infer dependencies:
   - Look for phrases like "after setup", "before soundcheck", "once X is complete"
   - Reference dependencies by task id
6. Duration is in DAYS (not hours). Minimum 1 day.
7. Generate unique IDs like "task-1", "task-2", etc.
8. Set progress to 0 for all tasks
9. Status must be one of: "planning", "in-progress", "almost-done", "complete"
   - Default all tasks to "planning" unless the document indicates otherwise
   - If a task is described as done/completed, set "complete"
   - If a task is described as underway/started, set "in-progress"
   - If a task is described as nearly done/finishing up, set "almost-done"
10. Keep task names concise but descriptive
11. Return ONLY valid JSON, no markdown formatting`;

export async function analyzeDocument(text: string): Promise<{
  hasDates: boolean;
  hasRoles: boolean;
  summary: string;
}> {
  const response = await openai.chat.completions.create({
    model: "gpt-5.2",
    messages: [
      { role: "system", content: ANALYSIS_PROMPT },
      { role: "user", content: text },
    ],
    response_format: { type: "json_object" },
    max_completion_tokens: 1024,
  });

  const content = response.choices[0]?.message?.content || "{}";
  return JSON.parse(content);
}

export async function parseDocumentWithAI(text: string, extraContext?: string): Promise<{
  title: string;
  tasks: Array<{
    id: string;
    name: string;
    start: string;
    end: string;
    duration: number;
    assignee: string;
    dependencies: string[];
    progress: number;
    isSubtask: boolean;
    parentId: string | null;
  }>;
  assignees: string[];
}> {
  let userMessage = `Parse this document and extract all tasks, timelines, roles, and dependencies:\n\n${text}`;
  if (extraContext) {
    userMessage += `\n\n--- Additional context provided by the user ---\n${extraContext}`;
  }

  const response = await openai.chat.completions.create({
    model: "gpt-5.2",
    messages: [
      { role: "system", content: SYSTEM_PROMPT },
      { role: "user", content: userMessage },
    ],
    response_format: { type: "json_object" },
    max_completion_tokens: 8192,
  });

  const content = response.choices[0]?.message?.content || "{}";
  return JSON.parse(content);
}
