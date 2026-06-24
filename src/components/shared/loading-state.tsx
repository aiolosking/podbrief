import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

interface LoadingStateProps {
  message?: string;
  className?: string;
}

export function LoadingState({ message = "加载中...", className }: LoadingStateProps) {
  return (
    <div className={cn("flex flex-col items-center justify-center py-16", className)}>
      <Loader2 className="w-8 h-8 text-accent animate-spin mb-4" />
      <p className="text-sm text-muted">{message}</p>
    </div>
  );
}
