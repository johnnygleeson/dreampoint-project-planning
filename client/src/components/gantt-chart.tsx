import { useState, useRef, useMemo, useCallback } from "react";
import { format, differenceInDays, addDays, parseISO, startOfDay, min as minDate, max as maxDate } from "date-fns";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { ChevronRight, ChevronDown, Calendar, User, ArrowRight } from "lucide-react";
import type { GanttTask } from "@shared/schema";

interface GanttChartProps {
  tasks: GanttTask[];
  onTaskClick?: (task: GanttTask) => void;
  highlightedAssignee?: string | null;
}

const DAY_WIDTH = 120;
const ROW_HEIGHT = 44;
const HEADER_HEIGHT = 48;
const LABEL_WIDTH = 280;

const STATUS_CONFIG: Record<string, { label: string; icon: string; bg: string; text: string }> = {
  "planning": { label: "Planning", icon: "📋", bg: "bg-slate-100 dark:bg-slate-800", text: "text-slate-600 dark:text-slate-400" },
  "in-progress": { label: "Working on", icon: "🔨", bg: "bg-blue-50 dark:bg-blue-950", text: "text-blue-600 dark:text-blue-400" },
  "almost-done": { label: "Almost done", icon: "🏁", bg: "bg-amber-50 dark:bg-amber-950", text: "text-amber-600 dark:text-amber-400" },
  "complete": { label: "Complete", icon: "✅", bg: "bg-emerald-50 dark:bg-emerald-950", text: "text-emerald-600 dark:text-emerald-400" },
};

export default function GanttChart({ tasks, onTaskClick, highlightedAssignee }: GanttChartProps) {
  const [collapsedParents, setCollapsedParents] = useState<Set<string>>(new Set());
  const [hoveredTask, setHoveredTask] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(1);

  const timelineData = useMemo(() => {
    if (tasks.length === 0) return null;

    const dates = tasks.flatMap((t) => [startOfDay(parseISO(t.start)), startOfDay(parseISO(t.end))]);
    const earliest = startOfDay(minDate(dates));
    const latest = startOfDay(maxDate(dates));

    const paddedStart = addDays(earliest, -1);
    const paddedEnd = addDays(latest, 2);
    const totalDays = Math.max(differenceInDays(paddedEnd, paddedStart), 3);

    const days: Date[] = [];
    for (let i = 0; i <= totalDays; i++) {
      days.push(addDays(paddedStart, i));
    }

    return { paddedStart, paddedEnd, totalDays, days };
  }, [tasks]);

  const visibleTasks = useMemo(() => {
    return tasks.filter((t) => {
      if (!t.isSubtask) return true;
      if (t.parentId && collapsedParents.has(t.parentId)) return false;
      return true;
    });
  }, [tasks, collapsedParents]);

  const toggleCollapse = useCallback((taskId: string) => {
    setCollapsedParents((prev) => {
      const next = new Set(prev);
      if (next.has(taskId)) next.delete(taskId);
      else next.add(taskId);
      return next;
    });
  }, []);

  const getTaskPosition = useCallback(
    (task: GanttTask) => {
      if (!timelineData) return { left: 0, width: 0 };
      const start = startOfDay(parseISO(task.start));
      const end = startOfDay(parseISO(task.end));
      const offsetDays = differenceInDays(start, timelineData.paddedStart);
      const durationDays = Math.max(differenceInDays(end, start), 1);

      const scaledDayWidth = DAY_WIDTH * zoom;
      const left = offsetDays * scaledDayWidth;
      const width = Math.max(durationDays * scaledDayWidth, 20);
      return { left, width };
    },
    [timelineData, zoom]
  );

  const hasSubtasks = useCallback(
    (taskId: string) => tasks.some((t) => t.parentId === taskId),
    [tasks]
  );

  const isDimmed = useCallback(
    (task: GanttTask) => highlightedAssignee !== null && highlightedAssignee !== undefined && task.assignee !== highlightedAssignee,
    [highlightedAssignee]
  );

  if (!timelineData) return null;

  const scaledDayWidth = DAY_WIDTH * zoom;
  const timelineWidth = timelineData.totalDays * scaledDayWidth;

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-end gap-2 px-4 py-2 border-b border-border/50 bg-background">
        <span className="text-xs text-muted-foreground mr-1">Zoom</span>
        <button
          onClick={() => setZoom((z) => Math.max(0.5, z - 0.25))}
          className="w-7 h-7 rounded-md bg-muted flex items-center justify-center text-sm font-medium"
          data-testid="button-zoom-out"
        >
          -
        </button>
        <span className="text-xs text-muted-foreground w-10 text-center">{Math.round(zoom * 100)}%</span>
        <button
          onClick={() => setZoom((z) => Math.min(4, z + 0.25))}
          className="w-7 h-7 rounded-md bg-muted flex items-center justify-center text-sm font-medium"
          data-testid="button-zoom-in"
        >
          +
        </button>
      </div>

      <div className="flex flex-1 overflow-hidden">
        <div
          className="shrink-0 border-r border-border/50 bg-background z-10"
          style={{ width: LABEL_WIDTH }}
        >
          <div
            className="border-b border-border/50 px-4 flex items-center"
            style={{ height: HEADER_HEIGHT }}
          >
            <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Task</span>
          </div>
          {visibleTasks.map((task) => {
            const dimmed = isDimmed(task);
            const statusCfg = STATUS_CONFIG[task.status] || STATUS_CONFIG["planning"];
            return (
              <div
                key={task.id}
                className={`flex items-center gap-2 px-3 border-b border-border/30 cursor-pointer transition-all ${
                  hoveredTask === task.id ? "bg-accent/40" : ""
                } ${dimmed ? "opacity-25" : ""}`}
                style={{ height: ROW_HEIGHT, paddingLeft: task.isSubtask ? 28 : 12 }}
                onMouseEnter={() => setHoveredTask(task.id)}
                onMouseLeave={() => setHoveredTask(null)}
                onClick={() => onTaskClick?.(task)}
                data-testid={`row-task-${task.id}`}
              >
                {!task.isSubtask && hasSubtasks(task.id) && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleCollapse(task.id);
                    }}
                    className="shrink-0"
                    data-testid={`button-collapse-${task.id}`}
                  >
                    {collapsedParents.has(task.id) ? (
                      <ChevronRight className="w-3.5 h-3.5 text-muted-foreground" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5 text-muted-foreground" />
                    )}
                  </button>
                )}
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: task.color }}
                />
                <span
                  className={`text-sm truncate flex-1 ${
                    task.isSubtask ? "text-muted-foreground" : "font-medium"
                  }`}
                >
                  {task.name}
                </span>
                <span
                  className={`text-[10px] px-1.5 py-0.5 rounded-full shrink-0 ${statusCfg.bg} ${statusCfg.text}`}
                  data-testid={`status-task-${task.id}`}
                >
                  {statusCfg.icon}
                </span>
              </div>
            );
          })}
        </div>

        <div ref={scrollRef} className="flex-1 overflow-auto">
          <div style={{ minWidth: timelineWidth }}>
            <div
              className="border-b border-border/50 flex sticky top-0 bg-background z-10"
              style={{ height: HEADER_HEIGHT }}
            >
              {timelineData.days.map((day, i) => {
                const isWeekend = day.getDay() === 0 || day.getDay() === 6;
                return (
                  <div
                    key={i}
                    className={`shrink-0 border-r border-border/20 flex items-center justify-center px-2 ${
                      isWeekend ? "bg-muted/30" : ""
                    }`}
                    style={{ width: scaledDayWidth }}
                  >
                    <div className="text-center">
                      <span className="text-xs font-medium">
                        {format(day, "EEE, MMM d")}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="relative">
              {timelineData.days.map((day, i) => {
                const isWeekend = day.getDay() === 0 || day.getDay() === 6;
                return (
                  <div
                    key={i}
                    className={`absolute top-0 bottom-0 border-r border-border/10 ${
                      isWeekend ? "bg-muted/15" : ""
                    }`}
                    style={{
                      left: i * scaledDayWidth,
                      width: scaledDayWidth,
                      height: visibleTasks.length * ROW_HEIGHT,
                    }}
                  />
                );
              })}

              {visibleTasks.map((task) => {
                const { left, width } = getTaskPosition(task);
                const dimmed = isDimmed(task);
                const statusCfg = STATUS_CONFIG[task.status] || STATUS_CONFIG["planning"];
                const isComplete = task.status === "complete";

                return (
                  <div
                    key={task.id}
                    className="relative border-b border-border/30"
                    style={{ height: ROW_HEIGHT }}
                  >
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <div
                          className={`absolute top-2 rounded-md cursor-pointer transition-all duration-150 overflow-hidden ${
                            hoveredTask === task.id ? "ring-2 ring-primary/30 scale-y-110" : ""
                          } ${task.isSubtask ? "opacity-80" : ""} ${dimmed ? "opacity-20" : ""}`}
                          style={{
                            left,
                            width,
                            height: ROW_HEIGHT - 16,
                            backgroundColor: task.color,
                          }}
                          onMouseEnter={() => setHoveredTask(task.id)}
                          onMouseLeave={() => setHoveredTask(null)}
                          onClick={() => onTaskClick?.(task)}
                          data-testid={`bar-task-${task.id}`}
                        >
                          {isComplete && (
                            <div
                              className="absolute inset-0"
                              style={{
                                background: "repeating-linear-gradient(135deg, transparent, transparent 4px, rgba(255,255,255,0.15) 4px, rgba(255,255,255,0.15) 8px)",
                              }}
                            />
                          )}
                          <div className="flex items-center h-full px-2 gap-1.5 relative">
                            {width > 40 && (
                              <span className="text-[10px]">{statusCfg.icon}</span>
                            )}
                            {width > 80 && (
                              <span className="text-[11px] text-white font-medium truncate">
                                {task.name}
                              </span>
                            )}
                          </div>
                        </div>
                      </TooltipTrigger>
                      <TooltipContent side="top" className="max-w-xs">
                        <div className="space-y-1.5">
                          <p className="font-semibold text-sm">{task.name}</p>
                          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                            <User className="w-3 h-3" />
                            {task.assignee}
                          </div>
                          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                            <Calendar className="w-3 h-3" />
                            {format(parseISO(task.start), "MMM d, yyyy")}
                            <ArrowRight className="w-3 h-3" />
                            {format(parseISO(task.end), "MMM d, yyyy")}
                          </div>
                          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                            <span>{task.duration} day{task.duration !== 1 ? "s" : ""}</span>
                          </div>
                          <div className={`inline-flex items-center gap-1 text-xs px-1.5 py-0.5 rounded-full ${statusCfg.bg} ${statusCfg.text}`}>
                            <span>{statusCfg.icon}</span>
                            <span>{statusCfg.label}</span>
                          </div>
                          {task.dependencies.length > 0 && (
                            <p className="text-xs text-muted-foreground">
                              Depends on: {task.dependencies.join(", ")}
                            </p>
                          )}
                        </div>
                      </TooltipContent>
                    </Tooltip>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
