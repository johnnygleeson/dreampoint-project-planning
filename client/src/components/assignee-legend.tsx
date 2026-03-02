import type { GanttTask } from "@shared/schema";

interface AssigneeLegendProps {
  tasks: GanttTask[];
  assignees: string[];
  selectedAssignee: string | null;
  onSelectAssignee: (name: string | null) => void;
}

export default function AssigneeLegend({ tasks, assignees, selectedAssignee, onSelectAssignee }: AssigneeLegendProps) {
  const assigneeColors = new Map<string, string>();
  tasks.forEach((t) => {
    if (!assigneeColors.has(t.assignee)) {
      assigneeColors.set(t.assignee, t.color);
    }
  });

  const taskCounts = new Map<string, number>();
  tasks.forEach((t) => {
    taskCounts.set(t.assignee, (taskCounts.get(t.assignee) || 0) + 1);
  });

  return (
    <div className="flex items-center gap-1 flex-wrap">
      {assignees.map((name) => {
        const isSelected = selectedAssignee === name;
        return (
          <button
            key={name}
            onClick={() => onSelectAssignee(isSelected ? null : name)}
            className={`flex items-center gap-1.5 px-2 py-1 rounded-md transition-all text-xs ${
              isSelected
                ? "bg-primary/10 ring-1 ring-primary/30 text-foreground"
                : selectedAssignee
                  ? "opacity-40 hover:opacity-70"
                  : "hover:bg-accent"
            }`}
            data-testid={`button-assignee-${name}`}
          >
            <span
              className="w-2.5 h-2.5 rounded-full shrink-0"
              style={{ backgroundColor: assigneeColors.get(name) || "#7c3aed" }}
            />
            <span>
              {name}
              <span className="ml-1 opacity-60">({taskCounts.get(name) || 0})</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
