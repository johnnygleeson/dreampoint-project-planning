import { useState, useRef, useCallback } from "react";
import { useQuery } from "@tanstack/react-query";
import { queryClient } from "@/lib/queryClient";
import { useParams, Link, useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Share2,
  Download,
  FileImage,
  FileSpreadsheet,
  FileText,
  Check,
  Users,
  ListChecks,
  LogOut,
  LogIn,
  UserPlus,
  ArrowLeft,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import GanttChart from "@/components/gantt-chart";
import TaskDetailPanel from "@/components/task-detail-panel";
import AssigneeLegend from "@/components/assignee-legend";
import ProjectSidebar from "@/components/project-sidebar";
import { useAuth } from "@/hooks/use-auth";
import type { GanttProject, GanttTask } from "@shared/schema";

export default function Project() {
  const params = useParams<{ shareId: string }>();
  const [selectedTask, setSelectedTask] = useState<GanttTask | null>(null);
  const [selectedAssignee, setSelectedAssignee] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const { toast } = useToast();
  const chartRef = useRef<HTMLDivElement>(null);
  const { user, isAuthenticated, logout, loginMutation, registerMutation } = useAuth();
  const [, navigate] = useLocation();

  const [showAuthDialog, setShowAuthDialog] = useState(false);
  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authName, setAuthName] = useState("");

  const { data: project, isLoading, error } = useQuery<GanttProject>({
    queryKey: ["/api/projects", params.shareId],
  });

  const handleTaskClick = useCallback((task: GanttTask) => {
    if (!isAuthenticated) {
      setAuthMode("login");
      setAuthEmail("");
      setAuthPassword("");
      setShowAuthDialog(true);
      return;
    }
    setSelectedTask(task);
  }, [isAuthenticated]);

  const handleCopyLink = useCallback(async () => {
    const url = window.location.href;
    await navigator.clipboard.writeText(url);
    setCopied(true);
    toast({ title: "Link copied!", description: "Share this link so others can view and edit." });
    setTimeout(() => setCopied(false), 2000);
  }, [toast]);

  const handleExportCSV = useCallback(() => {
    if (!project) return;
    const headers = ["Task", "Assignee", "Start", "End", "Duration (days)", "Dependencies"];
    const rows = project.tasks.map((t) => [
      t.name,
      t.assignee,
      t.start,
      t.end,
      String(t.duration),
      t.dependencies.join("; "),
    ]);
    const csv = [headers, ...rows].map((r) => r.map((c) => `"${c}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${project.title.replace(/\s+/g, "_")}_gantt.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }, [project]);

  const handleExportImage = useCallback(async () => {
    if (!chartRef.current) return;
    try {
      const html2canvas = (await import("html2canvas")).default;
      const canvas = await html2canvas(chartRef.current, {
        backgroundColor: "#ffffff",
        scale: 2,
      });
      const url = canvas.toDataURL("image/png");
      const a = document.createElement("a");
      a.href = url;
      a.download = `${project?.title.replace(/\s+/g, "_") || "gantt"}_chart.png`;
      a.click();
    } catch {
      toast({ title: "Export failed", description: "Could not generate image.", variant: "destructive" });
    }
  }, [project, toast]);

  const handleExportPDF = useCallback(async () => {
    if (!chartRef.current) return;
    try {
      const html2canvas = (await import("html2canvas")).default;
      const { jsPDF } = await import("jspdf");
      const canvas = await html2canvas(chartRef.current, {
        backgroundColor: "#ffffff",
        scale: 2,
      });
      const imgData = canvas.toDataURL("image/png");
      const pdf = new jsPDF({
        orientation: "landscape",
        unit: "px",
        format: [canvas.width / 2, canvas.height / 2],
      });
      pdf.addImage(imgData, "PNG", 0, 0, canvas.width / 2, canvas.height / 2);
      pdf.save(`${project?.title.replace(/\s+/g, "_") || "gantt"}_chart.pdf`);
    } catch {
      toast({ title: "Export failed", description: "Could not generate PDF.", variant: "destructive" });
    }
  }, [project, toast]);

  const authIsPending = loginMutation.isPending || registerMutation.isPending;

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background">
        <nav className="border-b border-border/50 bg-background/80 backdrop-blur-sm sticky top-0 z-50">
          <div className="max-w-full mx-auto px-6 py-4 flex items-center gap-4">
            <Skeleton className="w-8 h-8 rounded-md" />
            <Skeleton className="w-48 h-5" />
          </div>
        </nav>
        <div className="p-8 space-y-4">
          <Skeleton className="w-full h-12" />
          <Skeleton className="w-full h-64" />
        </div>
      </div>
    );
  }

  if (error || !project) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center space-y-4">
          <div className="w-16 h-16 rounded-full bg-destructive/10 flex items-center justify-center mx-auto">
            <FileText className="w-8 h-8 text-destructive" />
          </div>
          <h2 className="text-xl font-semibold">Project not found</h2>
          <p className="text-muted-foreground text-sm">This timeline may have expired or doesn't exist.</p>
          <Link href="/">
            <Button data-testid="button-back-home">
              <ArrowLeft className="w-4 h-4 mr-2" />
              Create a new timeline
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen flex bg-background">
      <ProjectSidebar
        currentShareId={params.shareId}
        collapsed={sidebarCollapsed}
        onToggle={() => setSidebarCollapsed(!sidebarCollapsed)}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <nav className="border-b border-border/50 bg-background/80 backdrop-blur-sm sticky top-0 z-50 shrink-0">
          <div className="px-4 py-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="min-w-0">
                <h1 className="font-semibold text-sm truncate" data-testid="text-project-title">{project.title}</h1>
                <div className="flex items-center gap-3 mt-0.5">
                  <span className="text-xs text-muted-foreground flex items-center gap-1">
                    <ListChecks className="w-3 h-3" />
                    {project.tasks.length} tasks
                  </span>
                  <span className="text-xs text-muted-foreground flex items-center gap-1">
                    <Users className="w-3 h-3" />
                    {project.assignees.length} assignees
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <AssigneeLegend
                tasks={project.tasks}
                assignees={project.assignees}
                selectedAssignee={selectedAssignee}
                onSelectAssignee={setSelectedAssignee}
              />

              <div className="w-px h-6 bg-border/50 mx-1" />

              <Button
                variant="outline"
                size="sm"
                onClick={handleCopyLink}
                data-testid="button-share"
              >
                {copied ? <Check className="w-3.5 h-3.5 mr-1.5" /> : <Share2 className="w-3.5 h-3.5 mr-1.5" />}
                {copied ? "Copied" : "Share"}
              </Button>

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" size="sm" data-testid="button-export">
                    <Download className="w-3.5 h-3.5 mr-1.5" />
                    Export
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onClick={handleExportPDF} data-testid="button-export-pdf">
                    <FileText className="w-4 h-4 mr-2" />
                    Export as PDF
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={handleExportImage} data-testid="button-export-png">
                    <FileImage className="w-4 h-4 mr-2" />
                    Export as PNG
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={handleExportCSV} data-testid="button-export-csv">
                    <FileSpreadsheet className="w-4 h-4 mr-2" />
                    Export as CSV
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>

              <div className="w-px h-6 bg-border/50 mx-1" />

              {isAuthenticated && user ? (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="sm" className="gap-2" data-testid="button-user-menu">
                      <div className="w-6 h-6 rounded-full bg-primary/10 flex items-center justify-center text-xs font-bold text-primary">
                        {(user.firstName || user.email || "U").charAt(0).toUpperCase()}
                      </div>
                      <span className="text-sm hidden sm:inline" data-testid="text-username">
                        {user.firstName || user.email || "User"}
                      </span>
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem
                      onClick={() => logout()}
                      data-testid="button-logout"
                    >
                      <LogOut className="w-4 h-4 mr-2" />
                      Sign out
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              ) : (
                <div className="flex items-center gap-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setAuthMode("login");
                      setAuthEmail("");
                      setAuthPassword("");
                      setShowAuthDialog(true);
                    }}
                    data-testid="button-login"
                  >
                    <LogIn className="w-3.5 h-3.5 mr-1.5" />
                    Log in
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => {
                      setAuthMode("register");
                      setAuthEmail("");
                      setAuthPassword("");
                      setAuthName("");
                      setShowAuthDialog(true);
                    }}
                    data-testid="button-signup"
                  >
                    <UserPlus className="w-3.5 h-3.5 mr-1.5" />
                    Sign up
                  </Button>
                </div>
              )}
            </div>
          </div>
        </nav>

        <div className="flex flex-1 overflow-hidden">
          <div ref={chartRef} className="flex-1 overflow-hidden">
            <GanttChart
              tasks={project.tasks}
              onTaskClick={handleTaskClick}
              highlightedAssignee={selectedAssignee}
            />
          </div>

          {selectedTask && (
            <TaskDetailPanel
              task={selectedTask}
              shareId={params.shareId!}
              onClose={() => setSelectedTask(null)}
              onSaved={() => {
                queryClient.invalidateQueries({ queryKey: ["/api/projects", params.shareId] });
                queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
                setSelectedTask(null);
              }}
            />
          )}
        </div>
      </div>

      <Dialog open={showAuthDialog} onOpenChange={setShowAuthDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle data-testid="text-auth-title">
              {authMode === "login" ? "Log in to edit" : "Create an account"}
            </DialogTitle>
            <DialogDescription>
              {authMode === "login"
                ? "Sign in to edit tasks in this timeline."
                : "Create a free account to edit and save your work."}
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const mutation = authMode === "login" ? loginMutation : registerMutation;
              const payload = authMode === "login"
                ? { email: authEmail, password: authPassword }
                : { email: authEmail, password: authPassword, firstName: authName || undefined };
              mutation.mutate(payload, {
                onSuccess: () => {
                  setShowAuthDialog(false);
                  toast({
                    title: authMode === "login" ? "Welcome back!" : "Account created!",
                    description: "You can now edit tasks.",
                  });
                },
                onError: (error: Error) => {
                  toast({
                    title: authMode === "login" ? "Login failed" : "Registration failed",
                    description: error.message,
                    variant: "destructive",
                  });
                },
              });
            }}
            className="space-y-4"
          >
            {authMode === "register" && (
              <div className="space-y-2">
                <Label htmlFor="auth-name">Name (optional)</Label>
                <Input
                  id="auth-name"
                  type="text"
                  placeholder="Your name"
                  value={authName}
                  onChange={(e) => setAuthName(e.target.value)}
                  data-testid="input-auth-name"
                />
              </div>
            )}
            <div className="space-y-2">
              <Label htmlFor="auth-email">Email</Label>
              <Input
                id="auth-email"
                type="email"
                placeholder="you@example.com"
                value={authEmail}
                onChange={(e) => setAuthEmail(e.target.value)}
                required
                data-testid="input-auth-email"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="auth-password">Password</Label>
              <Input
                id="auth-password"
                type="password"
                placeholder={authMode === "register" ? "At least 6 characters" : "Your password"}
                value={authPassword}
                onChange={(e) => setAuthPassword(e.target.value)}
                required
                minLength={6}
                data-testid="input-auth-password"
              />
            </div>
            <div className="flex flex-col gap-2">
              <Button type="submit" disabled={authIsPending} data-testid="button-auth-submit">
                {authIsPending ? (
                  <span className="flex items-center gap-2">
                    <span className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                    {authMode === "login" ? "Signing in..." : "Creating account..."}
                  </span>
                ) : (
                  authMode === "login" ? "Log in" : "Create account"
                )}
              </Button>
              <button
                type="button"
                className="text-sm text-muted-foreground hover:text-foreground transition-colors text-center"
                onClick={() => {
                  setAuthMode(authMode === "login" ? "register" : "login");
                  setAuthEmail("");
                  setAuthPassword("");
                  setAuthName("");
                }}
                data-testid="button-toggle-auth-mode"
              >
                {authMode === "login"
                  ? "Don't have an account? Sign up"
                  : "Already have an account? Log in"}
              </button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
