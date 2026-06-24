import { FlaskConical } from "lucide-react";

export function DemoBadge() {
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 text-xs font-medium bg-accent-light text-accent rounded-full border border-accent/20">
      <FlaskConical className="w-3 h-3" />
      Demo 模式
    </span>
  );
}
