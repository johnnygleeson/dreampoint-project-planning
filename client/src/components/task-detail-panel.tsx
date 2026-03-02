import { useState, useCallback } from "react";
import { format, parseISO, differenceInCalendarDays } from "date-fns";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { X, Calendar, User, CalendarDays, Link2, ArrowRight, Activity, Save, Loader2 } from "lucide-react";
import type { GanttTask } from "@shared/schema";

interface TaskDetailPanelProps {
  task: GanttTask;
  shareId: string;
  onClose: () => void;
  onSaved: (updatedTask: GanttTask) => void;
}

const STATUS_OPTIONS = [
  { value: "planning", label: "Planning", icon: "📋" },
  { value: "in-progress", label: "Working on", icon: "🔨" },
  { value: "almost-done", label: "Almost done", icon: "🏁" },
  { value: "complete", label: "Complete", icon: "✅" },
];

const STATUS_CONFIG: Record<string, { label: string; icon: string; bg: string; text: string }> = {
  "planning": { label: "Planning", icon: "📋", bg: "bg-slate-100 dark:bg-slate-800", text: "text-slate-600 dark:text-slate-400" },
  "in-progress": { label: "Working on", icon: "🔨", bg: "bg-blue-50 dark:bg-blue-950", text: "text-blue-600 dark:text-blue-400" },
  "almost-done": { label: "Almost done", icon: "🏁", bg: "bg-amber-50 dark:bg-amber-950", text: "text-amber-600 dark:text-amber-400" },
  "complete": { label: "Complete", icon: "✅", bg: "bg-emerald-50 dark:bg-emerald-950", text: "text-emerald-600 dark:text-emerald-400" },
};

export default function TaskDetailPanel({ task, shareId, onClose, onSaved }: TaskDetailPanelProps) {
  const [name, setName] = useState(task.name);
  const [assignee, setAssignee] = useState(task.assignee);
  const [status, setStatus] = useState(task.status);
  const [start, setStart] = useState(task.start);
  const [end, setEnd] = useState(task.end);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const statusCfg = STATUS_CONFIG[task.status] || STATUS_CONFIG["planning"];

  const hasChanges =
    name !== task.name ||
    assignee !== task.assignee ||
    status !== task.status ||
    start !== task.start ||
    end !== task.end;

  const handleSave = useCallback(async () => {
    setSaving(true);
    setError(null);
    try {
      const duration = Math.max(1, differenceInCalendarDays(parseISO(end), parseISO(start)) + 1);
      const res = await fetch(`/api/projects/${shareId}/tasks/${task.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ name, assignee, status, start, end, duration }),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to save");
      }
      const updatedTask: GanttTask = await res.json();
      onSaved(updatedTask);
    } catch (err: any) {
      setError(err.message || "Failed to save changes");
    } finally {
      setSaving(false);
    }
  }, [name, assignee, status, start, end, shareId, task.id, onSaved]);

  return (
    <div className="border-l border-border/50 bg-background w-80 shrink-0 flex flex-col">
      <div className="flex items-center justify-between gap-2 p-4 border-b border-border/50">
        <h3 className="font-semibold text-sm truncate">Edit Task</h3>
        <Button size="icon" variant="ghost" onClick={onClose} data-testid="button-close-detail">
          <X className="w-4 h-4" />
        </Button>
      </div>
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        <div>
          <div className="flex items-start gap-2 mb-3">
            <span
              className="w-3 h-3 rounded-full mt-1.5 shrink-0"
              style={{ backgroundColor: task.color }}
            />
            <div className="flex-1">
              <Label className="text-xs text-muted-foreground mb-1 block">Task Name</Label>
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="text-sm font-semibold"
                data-testid="input-task-name"
              />
            </div>
          </div>
          <div className="flex items-center gap-2">
            {task.isSubtask && (
              <Badge variant="secondary" className="text-xs">Subtask</Badge>
            )}
          </div>
        </div>

        <div className="space-y-4">
          <div className="flex items-start gap-2.5">
            <User className="w-4 h-4 text-muted-foreground shrink-0 mt-6" />
            <div className="flex-1">
              <Label className="text-xs text-muted-foreground mb-1 block">Assignee</Label>
              <Input
                value={assignee}
                onChange={(e) => setAssignee(e.target.value)}
                className="text-sm"
                data-testid="input-task-assignee"
              />
            </div>
          </div>

          <div className="flex items-start gap-2.5">
            <Activity className="w-4 h-4 text-muted-foreground shrink-0 mt-6" />
            <div className="flex-1">
              <Label className="text-xs text-muted-foreground mb-1 block">Status</Label>
              <Select value={status} onValueChange={(val: any) => setStatus(val)}>
                <SelectTrigger className="text-sm" data-testid="select-task-status">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {STATUS_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value} data-testid={`option-status-${opt.value}`}>
                      <span className="flex items-center gap-2">
                        <span>{opt.icon}</span>
                        <span>{opt.label}</span>
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="flex items-start gap-2.5">
            <CalendarDays className="w-4 h-4 text-muted-foreground shrink-0 mt-6" />
            <div className="flex-1">
              <Label className="text-xs text-muted-foreground mb-1 block">Start Date</Label>
              <Input
                type="date"
                value={start}
                onChange={(e) => setStart(e.target.value)}
                className="text-sm"
                data-testid="input-task-start"
              />
            </div>
          </div>

          <div className="flex items-start gap-2.5">
            <ArrowRight className="w-4 h-4 text-muted-foreground shrink-0 mt-6" />
            <div className="flex-1">
              <Label className="text-xs text-muted-foreground mb-1 block">End Date</Label>
              <Input
                type="date"
                value={end}
                onChange={(e) => setEnd(e.target.value)}
                className="text-sm"
                data-testid="input-task-end"
              />
            </div>
          </div>

          <div className="flex items-start gap-2.5">
            <Calendar className="w-4 h-4 text-muted-foreground shrink-0 mt-0.5" />
            <div>
              <p className="text-xs text-muted-foreground">Duration</p>
              <p className="text-sm font-medium" data-testid="text-task-duration">
                {Math.max(1, differenceInCalendarDays(parseISO(end), parseISO(start)) + 1)} day{differenceInCalendarDays(parseISO(end), parseISO(start)) + 1 !== 1 ? "s" : ""}
              </p>
            </div>
          </div>

          {task.dependencies.length > 0 && (
            <div className="flex items-start gap-2.5">
              <Link2 className="w-4 h-4 text-muted-foreground shrink-0 mt-0.5" />
              <div>
                <p className="text-xs text-muted-foreground">Dependencies</p>
                <div className="flex flex-wrap gap-1 mt-1">
                  {task.dependencies.map((dep) => (
                    <Badge key={dep} variant="secondary" className="text-xs">
                      {dep}
                    </Badge>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {error && (
          <p className="text-sm text-destructive" data-testid="text-save-error">{error}</p>
        )}
      </div>

      <div className="p-4 border-t border-border/50">
        <Button
          className="w-full"
          disabled={!hasChanges || saving}
          onClick={handleSave}
          data-testid="button-save-task"
        >
          {saving ? (
            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
          ) : (
            <Save className="w-4 h-4 mr-2" />
          )}
          {saving ? "Saving..." : "Save Changes"}
        </Button>
      </div>
    </div>
  );
}
