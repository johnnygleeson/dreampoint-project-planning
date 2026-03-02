import { z } from "zod";

export * from "./models/auth";

export const taskStatusEnum = z.enum(["planning", "in-progress", "almost-done", "complete"]);

export const ganttTaskSchema = z.object({
  id: z.string(),
  name: z.string(),
  start: z.string(),
  end: z.string(),
  duration: z.number(),
  assignee: z.string(),
  dependencies: z.array(z.string()),
  progress: z.number().min(0).max(100),
  color: z.string(),
  isSubtask: z.boolean(),
  parentId: z.string().optional(),
  status: taskStatusEnum,
});

export const ganttProjectSchema = z.object({
  id: z.string(),
  shareId: z.string(),
  title: z.string(),
  tasks: z.array(ganttTaskSchema),
  assignees: z.array(z.string()),
  createdAt: z.string(),
  sourceText: z.string(),
  ownerId: z.string().optional(),
});

export const parseRequestSchema = z.object({
  text: z.string().optional(),
  fileName: z.string().optional(),
});

export type GanttTask = z.infer<typeof ganttTaskSchema>;
export type GanttProject = z.infer<typeof ganttProjectSchema>;
