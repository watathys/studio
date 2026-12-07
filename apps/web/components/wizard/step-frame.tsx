import { InfoTip } from "@/components/ui/info-tip";
import { cn } from "@/lib/utils";

/**
 * One wizard page: a big question, the content. Explanations live behind the "i" next to the title (`help`), not on
 * the page. Pages put their own Back / Next in `footer`.
 */
export function StepFrame({
  title,
  help,
  children,
  footer,
  width = "max-w-3xl",
}: {
  title: string;
  help?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  width?: string;
}) {
  return (
    <div className={cn("mx-auto w-full", width)}>
      <h1 className="flex items-center gap-3 text-3xl font-black leading-tight tracking-tight sm:text-4xl">
        {title}
        {help && (
          <InfoTip align="start" label={`About: ${title}`} className="mt-1">
            {help}
          </InfoTip>
        )}
      </h1>
      <div className="mt-6">{children}</div>
      {footer && <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t pt-5">{footer}</div>}
    </div>
  );
}
