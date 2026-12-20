import { useSortable } from "@dnd-kit/sortable";
import type { ReactNode } from "react";
import { Icon } from "./ui-icon";

export function SortableWorkoutExercise({ id, name, disabled, onMove, children }: {
  id: string; name: string; disabled: boolean; onMove: (offset: number) => void; children: ReactNode;
}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } =
    useSortable({ id, disabled });

  return <div ref={setNodeRef} className="sortable-workout-exercise" data-dragging={isDragging}
    style={{ transform: transform ? `translate3d(0, ${transform.y}px, 0)` : undefined, transition }}>
    <button type="button" ref={setActivatorNodeRef} {...attributes} {...listeners}
      className="button tertiary workout-drag-handle" disabled={disabled}
      aria-label={`Déplacer ${name}`} aria-keyshortcuts="ArrowUp ArrowDown" title="Glisser ou utiliser les flèches haut et bas"
      onKeyDown={(event) => {
        if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
        event.preventDefault();
        onMove(event.key === "ArrowUp" ? -1 : 1);
      }}>
      <Icon name="grip" />
    </button>
    {children}
  </div>;
}
