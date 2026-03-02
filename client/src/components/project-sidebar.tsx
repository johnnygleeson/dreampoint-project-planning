import { useQuery } from "@tanstack/react-query";
import { Link, useLocation } from "wouter";
import { format, parseISO } from "date-fns";
import {
  FolderKanban,
  ListChecks,
  Users,
  Plus,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

interface ProjectSummary {
  shareId: string;
  title: string;
  taskCount: number;
  assigneeCount: number;
  createdAt: string;
}

interface ProjectSidebarProps {
  currentShareId?: string;
  collapsed: boolean;
  onToggle: () => void;
}

export default function ProjectSidebar({ currentShareId, collapsed, onToggle }: ProjectSidebarProps) {
  const [, navigate] = useLocation();

  const { data: projects, isLoading } = useQuery<ProjectSummary[]>({
    queryKey: ["/api/projects"],
    staleTime: 10000,
  });

  if (collapsed) {
    return (
      <div className="w-12 shrink-0 border-r border-border/50 bg-muted/30 flex flex-col items-center py-3 gap-2">
        <button
          onClick={onToggle}
          className="w-8 h-8 rounded-md hover:bg-accent flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors"
          data-testid="button-expand-sidebar"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
        <div className="w-6 border-t border-border/50 my-1" />
        <button
          onClick={() => navigate("/")}
          className="w-8 h-8 rounded-md hover:bg-accent flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors"
          data-testid="button-new-project-collapsed"
        >
          <Plus className="w-4 h-4" />
        </button>
        {projects?.map((p) => (
          <button
            key={p.shareId}
            onClick={() => navigate(`/project/${p.shareId}`)}
            className={`w-8 h-8 rounded-md flex items-center justify-center text-xs font-bold transition-colors ${
              p.shareId === currentShareId
                ? "bg-primary text-primary-foreground"
                : "hover:bg-accent text-muted-foreground hover:text-foreground"
            }`}
            title={p.title}
            data-testid={`button-project-icon-${p.shareId}`}
          >
            {p.title.charAt(0).toUpperCase()}
          </button>
        ))}
      </div>
    );
  }

  return (
    <div className="w-64 shrink-0 border-r border-border/50 bg-muted/30 flex flex-col">
      <div className="px-3 py-3 flex items-center justify-between border-b border-border/50">
        <div className="flex items-center gap-2">
          <FolderKanban className="w-4 h-4 text-muted-foreground" />
          <span className="text-sm font-semibold">Projects</span>
        </div>
        <button
          onClick={onToggle}
          className="w-7 h-7 rounded-md hover:bg-accent flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors"
          data-testid="button-collapse-sidebar"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
      </div>

      <div className="p-2">
        <Button
          variant="outline"
          size="sm"
          className="w-full justify-start gap-2"
          onClick={() => navigate("/")}
          data-testid="button-new-project"
        >
          <Plus className="w-3.5 h-3.5" />
          New Project
        </Button>
      </div>

      <div className="flex-1 overflow-y-auto px-2 pb-2">
        {isLoading && (
          <div className="space-y-2">
            <Skeleton className="h-16 w-full rounded-lg" />
            <Skeleton className="h-16 w-full rounded-lg" />
          </div>
        )}

        {!isLoading && projects?.length === 0 && (
          <div className="text-center py-8">
            <FolderKanban className="w-8 h-8 text-muted-foreground/40 mx-auto mb-2" />
            <p className="text-xs text-muted-foreground">No projects yet</p>
            <p className="text-xs text-muted-foreground">Create one to get started</p>
          </div>
        )}

        {projects?.map((p) => {
          const isActive = p.shareId === currentShareId;
          return (
            <button
              key={p.shareId}
              onClick={() => navigate(`/project/${p.shareId}`)}
              className={`w-full text-left px-3 py-2.5 rounded-lg mb-1 transition-colors ${
                isActive
                  ? "bg-primary/10 border border-primary/20"
                  : "hover:bg-accent border border-transparent"
              }`}
              data-testid={`button-project-${p.shareId}`}
            >
              <p className={`text-sm truncate ${isActive ? "font-semibold text-foreground" : "font-medium text-foreground/80"}`}>
                {p.title}
              </p>
              <div className="flex items-center gap-3 mt-1">
                <span className="text-[11px] text-muted-foreground flex items-center gap-1">
                  <ListChecks className="w-3 h-3" />
                  {p.taskCount}
                </span>
                <span className="text-[11px] text-muted-foreground flex items-center gap-1">
                  <Users className="w-3 h-3" />
                  {p.assigneeCount}
                </span>
                <span className="text-[11px] text-muted-foreground ml-auto">
                  {format(parseISO(p.createdAt), "MMM d")}
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
