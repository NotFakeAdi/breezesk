/**
 * Loading placeholders for the settings, account and security pages
 * (used by their `loading.tsx`). Server-safe: no client hooks.
 */

function Bar({ className }: { className: string }) {
  return <span aria-hidden className={`block bg-paper-2 ${className}`} />;
}

export function SettingsSkeleton({
  label = "Loading settings",
  variant = "form",
}: {
  label?: string;
  variant?: "form" | "list" | "split";
}) {
  return (
    <div aria-busy="true" className="animate-pulse space-y-8">
      <p className="sr-only" role="status">
        {label}…
      </p>
      <div className="space-y-3 border-b border-ink pb-5">
        <Bar className="h-2.5 w-24" />
        <Bar className="h-9 w-72 max-w-full" />
        <Bar className="h-3.5 w-[28rem] max-w-full" />
      </div>

      {variant === "list" ? (
        <div className="border-t border-rule-soft">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="flex items-center gap-4 border-b border-rule-soft py-5">
              <Bar className="h-3 w-6" />
              <div className="flex-1 space-y-2">
                <Bar className="h-2.5 w-28" />
                <Bar className="h-5 w-64 max-w-full" />
                <Bar className="h-3 w-80 max-w-full" />
              </div>
              <Bar className="hidden h-8 w-48 md:block" />
            </div>
          ))}
        </div>
      ) : variant === "split" ? (
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_22rem]">
          <FormBars rows={4} />
          <Bar className="h-72 w-full" />
        </div>
      ) : (
        <FormBars rows={5} />
      )}
    </div>
  );
}

function FormBars({ rows }: { rows: number }) {
  return (
    <div className="max-w-3xl space-y-7">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="space-y-2">
          <Bar className="h-2.5 w-24" />
          <Bar className={i % 3 === 2 ? "h-24 w-full" : "h-10 w-full"} />
        </div>
      ))}
    </div>
  );
}
