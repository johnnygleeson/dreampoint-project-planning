import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { analyzeDocument, parseDocumentWithAI } from "./openai";
import { isAuthenticated } from "./auth";
import { v4 as uuidv4 } from "uuid";
import mammoth from "mammoth";
import multer from "multer";
import XLSX from "xlsx";

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });

const ASSIGNEE_COLORS = [
  "#7c3aed", "#2563eb", "#059669", "#d97706", "#dc2626",
  "#7c2d12", "#4f46e5", "#0891b2", "#65a30d", "#c026d3",
  "#ea580c", "#0d9488", "#6366f1", "#ca8a04", "#e11d48",
];

function assignColors(assignees: string[]): Record<string, string> {
  const colorMap: Record<string, string> = {};
  assignees.forEach((a, i) => {
    colorMap[a] = ASSIGNEE_COLORS[i % ASSIGNEE_COLORS.length];
  });
  return colorMap;
}

async function extractText(file: Express.Multer.File): Promise<string> {
  const ext = file.originalname.split(".").pop()?.toLowerCase();
  if (ext === "docx") {
    const result = await mammoth.extractRawText({ buffer: file.buffer });
    return result.value;
  } else if (ext === "txt" || ext === "md") {
    return file.buffer.toString("utf-8");
  } else if (ext === "xlsx" || ext === "xls" || ext === "csv") {
    const workbook = XLSX.read(file.buffer, { type: "buffer" });
    const lines: string[] = [];
    for (const sheetName of workbook.SheetNames) {
      const sheet = workbook.Sheets[sheetName];
      if (workbook.SheetNames.length > 1) {
        lines.push(`--- Sheet: ${sheetName} ---`);
      }
      const rows: any[][] = XLSX.utils.sheet_to_json(sheet, { header: 1 });
      for (const row of rows) {
        const cellValues = row.map((cell: any) => (cell != null ? String(cell) : "")).filter(Boolean);
        if (cellValues.length > 0) {
          lines.push(cellValues.join(" | "));
        }
      }
    }
    return lines.join("\n");
  }
  throw new Error("Unsupported file type");
}

function sanitizeTasks(tasks: any[]) {
  return tasks.map((t) => {
    let start = t.start || new Date().toISOString().split("T")[0];
    let end = t.end || start;

    start = start.split("T")[0];
    end = end.split("T")[0];

    if (end < start) {
      end = start;
    }

    let duration = Math.max(Math.round(t.duration) || 1, 1);

    const startDate = new Date(start);
    const endDate = new Date(end);
    const daysDiff = Math.round((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24));
    if (daysDiff < 1) {
      const newEnd = new Date(startDate);
      newEnd.setDate(newEnd.getDate() + duration);
      end = newEnd.toISOString().split("T")[0];
    }

    const validStatuses = ["planning", "in-progress", "almost-done", "complete"];
    const status = validStatuses.includes(t.status) ? t.status : "planning";

    return {
      ...t,
      start,
      end,
      duration,
      assignee: t.assignee || "Unassigned",
      dependencies: Array.isArray(t.dependencies) ? t.dependencies : [],
      progress: typeof t.progress === "number" ? t.progress : 0,
      isSubtask: !!t.isSubtask,
      parentId: t.parentId || undefined,
      status,
    };
  });
}

function buildProject(parsed: Awaited<ReturnType<typeof parseDocumentWithAI>>, sourceText: string) {
  const colorMap = assignColors(parsed.assignees || []);
  const tasks = sanitizeTasks(parsed.tasks || []).map((t) => ({
    ...t,
    color: colorMap[t.assignee] || "#7c3aed",
  }));
  return {
    id: uuidv4(),
    shareId: uuidv4().slice(0, 8),
    title: parsed.title || "Untitled Project",
    tasks,
    assignees: parsed.assignees || [],
    createdAt: new Date().toISOString(),
    sourceText,
  };
}

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {

  app.post("/api/analyze-file", upload.single("file"), async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: "No file provided." });
      }
      const ext = req.file.originalname.split(".").pop()?.toLowerCase();
      if (!["docx", "txt", "md", "xlsx", "xls", "csv"].includes(ext || "")) {
        return res.status(400).json({ error: "Unsupported file type. Please upload .docx, .txt, .md, .xlsx, .xls, or .csv files." });
      }
      const text = await extractText(req.file);

      if (text.trim().length < 10) {
        return res.status(400).json({ error: "Document is too short to extract meaningful tasks." });
      }

      try {
        const analysis = await analyzeDocument(text);
        res.json({
          hasDates: !!analysis.hasDates,
          hasRoles: !!analysis.hasRoles,
          summary: analysis.summary || "",
          extractedText: text,
        });
      } catch (analysisError) {
        console.error("Analysis LLM error, falling through:", analysisError);
        res.json({ hasDates: true, hasRoles: true, summary: "", extractedText: text });
      }
    } catch (error: any) {
      console.error("Analyze file error:", error);
      res.status(500).json({ error: "Failed to analyze document. Please try again." });
    }
  });

  app.post("/api/analyze", async (req, res) => {
    try {
      const text = req.body?.text;
      if (!text) {
        return res.status(400).json({ error: "No text provided." });
      }

      if (text.trim().length < 10) {
        return res.status(400).json({ error: "Document is too short to extract meaningful tasks." });
      }

      try {
        const analysis = await analyzeDocument(text);
        res.json({
          hasDates: !!analysis.hasDates,
          hasRoles: !!analysis.hasRoles,
          summary: analysis.summary || "",
          extractedText: text,
        });
      } catch (analysisError) {
        console.error("Analysis LLM error, falling through:", analysisError);
        res.json({
          hasDates: true,
          hasRoles: true,
          summary: "",
          extractedText: text,
        });
      }
    } catch (error: any) {
      console.error("Analyze error:", error);
      res.status(500).json({ error: "Failed to analyze document. Please try again." });
    }
  });

  app.post("/api/generate", async (req, res) => {
    try {
      const { text, extraContext } = req.body;
      if (!text || text.trim().length < 10) {
        return res.status(400).json({ error: "Please provide more text to parse." });
      }

      const parsed = await parseDocumentWithAI(text, extraContext);
      const project = buildProject(parsed, text);
      if (req.isAuthenticated()) {
        project.ownerId = req.user!.id;
      }
      await storage.createProject(project);
      res.json(project);
    } catch (error: any) {
      console.error("Generate error:", error);
      res.status(500).json({ error: "Failed to generate timeline. Please try again." });
    }
  });

  app.get("/api/projects", async (req, res) => {
    const projects = await storage.getAllProjects();
    const summaries = projects.map((p) => ({
      shareId: p.shareId,
      title: p.title,
      taskCount: p.tasks.length,
      assigneeCount: p.assignees.length,
      createdAt: p.createdAt,
    }));
    res.json(summaries);
  });

  app.get("/api/projects/:shareId", async (req, res) => {
    const project = await storage.getProject(req.params.shareId);
    if (!project) {
      return res.status(404).json({ error: "Project not found." });
    }
    res.json(project);
  });

  app.patch("/api/projects/:shareId/tasks/:taskId", isAuthenticated, async (req, res) => {
    const project = await storage.getProject(req.params.shareId);
    if (!project) {
      return res.status(404).json({ error: "Project not found." });
    }
    const taskIndex = project.tasks.findIndex((t) => t.id === req.params.taskId);
    if (taskIndex === -1) {
      return res.status(404).json({ error: "Task not found." });
    }
    const updates = req.body;
    project.tasks[taskIndex] = { ...project.tasks[taskIndex], ...updates };
    await storage.createProject(project);
    res.json(project.tasks[taskIndex]);
  });

  return httpServer;
}
