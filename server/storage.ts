import type { GanttProject } from "@shared/schema";

export interface IStorage {
  getProject(shareId: string): Promise<GanttProject | undefined>;
  getAllProjects(): Promise<GanttProject[]>;
  createProject(project: GanttProject): Promise<GanttProject>;
  deleteProject(shareId: string): Promise<void>;
}

export class MemStorage implements IStorage {
  private projects: Map<string, GanttProject>;

  constructor() {
    this.projects = new Map();
  }

  async getProject(shareId: string): Promise<GanttProject | undefined> {
    return this.projects.get(shareId);
  }

  async getAllProjects(): Promise<GanttProject[]> {
    return Array.from(this.projects.values()).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }

  async createProject(project: GanttProject): Promise<GanttProject> {
    this.projects.set(project.shareId, project);
    return project;
  }

  async deleteProject(shareId: string): Promise<void> {
    this.projects.delete(shareId);
  }
}

export const storage = new MemStorage();
