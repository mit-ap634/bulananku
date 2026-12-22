import * as React from "react";
import { cn } from "@/lib/utils";

type StatCardProps = {
  label: string;
  value: React.ReactNode;
  sublabel?: string;
  tag?: string;
  tone?: "default" | "primary" | "destructive";
  className?: string;
};

const toneStyles = {
  default: {
    tag: "bg-secondary text-secondary-foreground",
    value: "text-foreground",
  },
  primary: {
    tag: "bg-primary/10 text-primary",
    value: "text-primary",
  },
  destructive: {
    tag: "bg-destructive/10 text-destructive",
    value: "text-destructive",
  },
} as const;

export function StatCard({
  label,
  value,
  sublabel,
  tag,
  tone = "default",
  className,
}: StatCardProps) {
  const styles = toneStyles[tone];

  return (
    <div
      className={cn(
        "flex flex-col justify-between rounded-lg border border-border bg-card p-4 text-card-foreground min-w-0",
        className
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-medium text-muted-foreground">{label}</p>
        {tag && (
          <span
            className={cn(
              "shrink-0 rounded-sm px-1.5 py-0.5 text-[10px] font-medium",
              styles.tag
            )}
          >
            {tag}
          </span>
        )}
      </div>
      <div className="my-1.5">
        <p
          className={cn(
            "text-xl sm:text-2xl font-semibold tabular-nums tracking-tight",
            styles.value
          )}
        >
          {value}
        </p>
      </div>
      {sublabel && <p className="text-[11px] text-muted-foreground">{sublabel}</p>}
    </div>
  );
}
