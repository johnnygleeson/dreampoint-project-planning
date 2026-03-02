import { useState, useCallback } from "react";
import { useDropzone } from "react-dropzone";
import { useLocation } from "wouter";
import { useMutation } from "@tanstack/react-query";
import { queryClient } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Upload,
  FileText,
  Zap,
  Users,
  ArrowRight,
  CalendarDays,
  Link2,
  Sparkles,
  ChevronDown,
  LogOut,
  LogIn,
  UserPlus,
} from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import type { GanttProject } from "@shared/schema";

interface AnalysisResult {
  hasDates: boolean;
  hasRoles: boolean;
  summary: string;
  extractedText: string;
}

export default function Home() {
  const [, navigate] = useLocation();
  const [textInput, setTextInput] = useState("");
  const [mode, setMode] = useState<"upload" | "paste">("upload");
  const { toast } = useToast();
  const { user, isAuthenticated, logout, loginMutation, registerMutation } = useAuth();
  const [showAuthDialog, setShowAuthDialog] = useState(false);
  const [authMode, setAuthMode] = useState<"login" | "register">("register");
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authName, setAuthName] = useState("");

  const [showPrompt, setShowPrompt] = useState(false);
  const [analysisResult, setAnalysisResult] = useState<AnalysisResult | null>(null);
  const [dateContext, setDateContext] = useState("");
  const [roleContext, setRoleContext] = useState("");

  const analyzeMutation = useMutation({
    mutationFn: async (data: { file?: File; text?: string }) => {
      if (data.file) {
        const formData = new FormData();
        formData.append("file", data.file);
        const res = await fetch("/api/analyze-file", { method: "POST", body: formData });
        if (!res.ok) {
          const err = await res.json();
          throw new Error(err.error || "Failed to analyze document");
        }
        return res.json() as Promise<AnalysisResult>;
      } else {
        const res = await fetch("/api/analyze", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text: data.text }),
        });
        if (!res.ok) {
          const err = await res.json();
          throw new Error(err.error || "Failed to analyze text");
        }
        return res.json() as Promise<AnalysisResult>;
      }
    },
    onSuccess: (result) => {
      setAnalysisResult(result);
      if (!result.hasDates || !result.hasRoles) {
        setDateContext("");
        setRoleContext("");
        setShowPrompt(true);
      } else {
        generateMutation.mutate({ text: result.extractedText });
      }
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const generateMutation = useMutation({
    mutationFn: async (data: { text: string; extraContext?: string }) => {
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed to generate timeline");
      }
      return res.json() as Promise<GanttProject>;
    },
    onSuccess: (project) => {
      setShowPrompt(false);
      queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
      navigate(`/project/${project.shareId}`);
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const isPending = analyzeMutation.isPending || generateMutation.isPending;

  const onDrop = useCallback(
    (acceptedFiles: File[]) => {
      if (acceptedFiles.length > 0) {
        analyzeMutation.mutate({ file: acceptedFiles[0] });
      }
    },
    [analyzeMutation]
  );

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document": [".docx"],
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": [".xlsx"],
      "application/vnd.ms-excel": [".xls"],
      "text/csv": [".csv"],
      "text/plain": [".txt"],
      "text/markdown": [".md"],
    },
    maxFiles: 1,
    disabled: isPending,
  });

  const handleTextSubmit = () => {
    if (textInput.trim().length < 10) {
      toast({ title: "Too short", description: "Please enter more text to generate a timeline.", variant: "destructive" });
      return;
    }
    analyzeMutation.mutate({ text: textInput });
  };

  const handlePromptSubmit = () => {
    if (!analysisResult) return;

    const parts: string[] = [];
    if (dateContext.trim()) {
      parts.push(`Timeline/Dates: ${dateContext.trim()}`);
    }
    if (roleContext.trim()) {
      parts.push(`Team/Roles: ${roleContext.trim()}`);
    }

    generateMutation.mutate({
      text: analysisResult.extractedText,
      extraContext: parts.length > 0 ? parts.join("\n") : undefined,
    });
  };

  return (
    <div className="min-h-screen bg-background">
      <nav className="border-b border-border/50 bg-background/80 backdrop-blur-sm sticky top-0 z-50">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-md bg-primary flex items-center justify-center">
              <Zap className="w-4 h-4 text-primary-foreground" />
            </div>
            <span className="font-semibold text-lg tracking-tight" data-testid="text-brand">Dreampoint</span>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-sm text-muted-foreground hidden sm:block">Doc to Gantt in seconds</span>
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
                  <DropdownMenuItem onClick={() => logout()} data-testid="button-logout">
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

      <section className="max-w-6xl mx-auto px-6 pt-16 pb-12 md:pt-24 md:pb-16">
        <div className="text-center max-w-3xl mx-auto mb-12 md:mb-16">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-accent text-accent-foreground text-xs font-medium mb-6">
            <Sparkles className="w-3 h-3" />
            AI-Powered Timeline Generation
          </div>
          <h1 className="text-4xl md:text-5xl lg:text-6xl font-bold tracking-tight leading-tight mb-5">
            Drop your doc.
            <br />
            <span className="text-primary">Get a Gantt chart.</span>
          </h1>
          <p className="text-lg md:text-xl text-muted-foreground leading-relaxed max-w-2xl mx-auto">
            Upload your run sheet, project plan, or event schedule and instantly get an interactive timeline
            with auto-detected tasks, roles, and dependencies. No sign-up required.
          </p>
        </div>

        <div className="max-w-2xl mx-auto">
          <div className="flex items-center justify-center gap-1 mb-6">
            <button
              onClick={() => setMode("upload")}
              className={`px-4 py-2 text-sm font-medium rounded-md transition-colors ${
                mode === "upload"
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground"
              }`}
              data-testid="button-mode-upload"
            >
              <Upload className="w-4 h-4 inline mr-1.5 -mt-0.5" />
              Upload File
            </button>
            <button
              onClick={() => setMode("paste")}
              className={`px-4 py-2 text-sm font-medium rounded-md transition-colors ${
                mode === "paste"
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground"
              }`}
              data-testid="button-mode-paste"
            >
              <FileText className="w-4 h-4 inline mr-1.5 -mt-0.5" />
              Paste Text
            </button>
          </div>

          {mode === "upload" ? (
            <div
              {...getRootProps()}
              className={`relative border-2 border-dashed rounded-lg p-12 md:p-16 text-center cursor-pointer transition-all duration-200 ${
                isDragActive
                  ? "border-primary bg-primary/5 scale-[1.01]"
                  : "border-border hover:border-primary/50 hover:bg-accent/30"
              } ${isPending ? "opacity-60 pointer-events-none" : ""}`}
              data-testid="dropzone-upload"
            >
              <input {...getInputProps()} data-testid="input-file" />
              {isPending ? (
                <div className="flex flex-col items-center gap-4">
                  <div className="w-12 h-12 rounded-full border-2 border-primary border-t-transparent animate-spin" />
                  <div>
                    <p className="text-base font-medium mb-1">
                      {generateMutation.isPending ? "Generating timeline..." : "Analyzing your document..."}
                    </p>
                    <p className="text-sm text-muted-foreground">AI is extracting tasks, roles & timelines</p>
                  </div>
                </div>
              ) : isDragActive ? (
                <div className="flex flex-col items-center gap-3">
                  <div className="w-14 h-14 rounded-full bg-primary/10 flex items-center justify-center">
                    <Upload className="w-7 h-7 text-primary" />
                  </div>
                  <p className="text-base font-medium text-primary">Drop it here!</p>
                </div>
              ) : (
                <div className="flex flex-col items-center gap-4">
                  <div className="w-14 h-14 rounded-full bg-muted flex items-center justify-center">
                    <Upload className="w-7 h-7 text-muted-foreground" />
                  </div>
                  <div>
                    <p className="text-base font-medium mb-1">
                      Drag & drop your document here
                    </p>
                    <p className="text-sm text-muted-foreground">
                      or click to browse — supports .xlsx, .xls, .csv, .docx, .txt, .md
                    </p>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              <Textarea
                placeholder={"Paste your run sheet, project plan, or schedule here...\n\nExample:\n\nEvent: Annual Company Retreat\n\nSetup Phase (March 15)\n- Venue team arrives for load-in\n- Sound crew sets up AV equipment\n- Catering lead preps breakfast area\n\nMain Event (March 15-16)\n- Opening keynote by CEO\n- Team workshops\n- Dinner event managed by events coordinator"}
                value={textInput}
                onChange={(e) => setTextInput(e.target.value)}
                className="min-h-[280px] text-sm resize-none"
                disabled={isPending}
                data-testid="input-text-paste"
              />
              <Button
                onClick={handleTextSubmit}
                disabled={isPending || textInput.trim().length < 10}
                className="w-full"
                size="lg"
                data-testid="button-generate"
              >
                {isPending ? (
                  <>
                    <div className="w-4 h-4 rounded-full border-2 border-primary-foreground border-t-transparent animate-spin mr-2" />
                    {generateMutation.isPending ? "Generating Timeline..." : "Analyzing..."}
                  </>
                ) : (
                  <>
                    Generate Gantt Chart
                    <ArrowRight className="w-4 h-4 ml-2" />
                  </>
                )}
              </Button>
            </div>
          )}
        </div>
      </section>

      <section className="max-w-6xl mx-auto px-6 pb-20">
        <div className="text-center mb-10">
          <ChevronDown className="w-5 h-5 text-muted-foreground mx-auto mb-4 animate-bounce" />
          <h2 className="text-2xl font-semibold mb-2">How it works</h2>
          <p className="text-muted-foreground">Three steps. Zero learning curve.</p>
        </div>

        <div className="grid md:grid-cols-3 gap-6">
          <Card className="p-6 text-center">
            <div className="w-10 h-10 rounded-md bg-primary/10 flex items-center justify-center mx-auto mb-4">
              <Upload className="w-5 h-5 text-primary" />
            </div>
            <h3 className="font-semibold mb-2">1. Upload your doc</h3>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Drop your Word doc, text file, or paste your run sheet directly. No formatting needed.
            </p>
          </Card>
          <Card className="p-6 text-center">
            <div className="w-10 h-10 rounded-md bg-primary/10 flex items-center justify-center mx-auto mb-4">
              <Zap className="w-5 h-5 text-primary" />
            </div>
            <h3 className="font-semibold mb-2">2. AI does the work</h3>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Tasks, durations, roles, and dependencies are automatically extracted and organized.
            </p>
          </Card>
          <Card className="p-6 text-center">
            <div className="w-10 h-10 rounded-md bg-primary/10 flex items-center justify-center mx-auto mb-4">
              <Link2 className="w-5 h-5 text-primary" />
            </div>
            <h3 className="font-semibold mb-2">3. Share & export</h3>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Get a shareable link or export as PDF, PNG, or CSV. Your team sees it instantly.
            </p>
          </Card>
        </div>

        <div className="grid md:grid-cols-3 gap-6 mt-6">
          <div className="flex items-start gap-3 p-4">
            <CalendarDays className="w-5 h-5 text-primary mt-0.5 shrink-0" />
            <div>
              <h4 className="text-sm font-medium mb-1">Smart date inference</h4>
              <p className="text-xs text-muted-foreground">Understands "next Monday", "Week 2", and "day before event"</p>
            </div>
          </div>
          <div className="flex items-start gap-3 p-4">
            <Users className="w-5 h-5 text-primary mt-0.5 shrink-0" />
            <div>
              <h4 className="text-sm font-medium mb-1">Auto role detection</h4>
              <p className="text-xs text-muted-foreground">Finds "sound guy", "catering lead", "volunteers" in your text</p>
            </div>
          </div>
          <div className="flex items-start gap-3 p-4">
            <Sparkles className="w-5 h-5 text-primary mt-0.5 shrink-0" />
            <div>
              <h4 className="text-sm font-medium mb-1">No sign-up needed</h4>
              <p className="text-xs text-muted-foreground">Anonymous sessions, instant results, zero friction</p>
            </div>
          </div>
        </div>
      </section>

      <footer className="border-t border-border/50 py-6">
        <div className="max-w-6xl mx-auto px-6 flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <div className="w-5 h-5 rounded bg-primary flex items-center justify-center">
              <Zap className="w-3 h-3 text-primary-foreground" />
            </div>
            <span className="text-sm font-medium">Dreampoint</span>
          </div>
          <p className="text-xs text-muted-foreground">Instant Gantt charts from your documents</p>
        </div>
      </footer>

      <Dialog open={showPrompt} onOpenChange={(open) => { if (!generateMutation.isPending) setShowPrompt(open); }}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>A few more details needed</DialogTitle>
            <DialogDescription>
              {analysisResult?.summary && (
                <span className="block mb-2">
                  We found: <span className="font-medium text-foreground">{analysisResult.summary}</span>
                </span>
              )}
              Your document is missing some information. Please fill in what you can so we can build an accurate timeline.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            {analysisResult && !analysisResult.hasDates && (
              <div className="space-y-2">
                <Label htmlFor="date-context" className="flex items-center gap-1.5">
                  <CalendarDays className="w-4 h-4 text-primary" />
                  When does this take place?
                </Label>
                <Input
                  id="date-context"
                  placeholder='e.g., "March 15-20, 2026" or "Starting next Monday for 2 weeks"'
                  value={dateContext}
                  onChange={(e) => setDateContext(e.target.value)}
                  disabled={generateMutation.isPending}
                  data-testid="input-date-context"
                />
                <p className="text-xs text-muted-foreground">
                  Provide dates, date ranges, or relative timeframes
                </p>
              </div>
            )}

            {analysisResult && !analysisResult.hasRoles && (
              <div className="space-y-2">
                <Label htmlFor="role-context" className="flex items-center gap-1.5">
                  <Users className="w-4 h-4 text-primary" />
                  Who is involved?
                </Label>
                <Textarea
                  id="role-context"
                  placeholder='e.g., "John (project lead), Sarah (design), Tech Crew (3 people), Volunteers"'
                  value={roleContext}
                  onChange={(e) => setRoleContext(e.target.value)}
                  className="min-h-[80px] resize-none text-sm"
                  disabled={generateMutation.isPending}
                  data-testid="input-role-context"
                />
                <p className="text-xs text-muted-foreground">
                  List team members, roles, or groups who will be working on tasks
                </p>
              </div>
            )}
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              variant="outline"
              onClick={() => {
                generateMutation.mutate({ text: analysisResult!.extractedText });
              }}
              disabled={generateMutation.isPending}
              data-testid="button-skip-prompt"
            >
              Skip, generate anyway
            </Button>
            <Button
              onClick={handlePromptSubmit}
              disabled={generateMutation.isPending}
              data-testid="button-submit-context"
            >
              {generateMutation.isPending ? (
                <>
                  <div className="w-4 h-4 rounded-full border-2 border-primary-foreground border-t-transparent animate-spin mr-2" />
                  Generating...
                </>
              ) : (
                <>
                  Generate Timeline
                  <ArrowRight className="w-4 h-4 ml-2" />
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={showAuthDialog} onOpenChange={setShowAuthDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle data-testid="text-auth-title">
              {authMode === "login" ? "Log in" : "Create an account"}
            </DialogTitle>
            <DialogDescription>
              {authMode === "login"
                ? "Sign in to save and edit your Gantt charts."
                : "Create a free account to save your work and collaborate."}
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
                    description: "You're now signed in.",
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
              <Button
                type="submit"
                disabled={loginMutation.isPending || registerMutation.isPending}
                data-testid="button-auth-submit"
              >
                {(loginMutation.isPending || registerMutation.isPending) ? (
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
