import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/utils";

/** A way back into the DMS from the website screens, drawn as the DMS's, not the website's (D-096). */
export function DmsLink({ href, children, testId, className }: { href: string; children: React.ReactNode; testId?: string; className?: string }) {
  return (
    <Link
      href={href}
      className={cn("inline-flex items-center gap-1.5 rounded-md border border-dashed border-primary/50 bg-background px-2 py-1 text-xs font-medium text-primary hover:bg-primary/5", className)}
      data-testid={testId}
    >
      <span className="rounded bg-primary px-1 text-[10px] font-semibold tracking-wide text-primary-foreground">DMS</span>
      {children}
      <ArrowUpRight className="size-3.5" aria-hidden />
    </Link>
  );
}
