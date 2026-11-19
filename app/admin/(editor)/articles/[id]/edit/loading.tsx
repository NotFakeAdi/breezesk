/** Skeleton matching the editor's layout so the page doesn't jump when it loads. */
export default function EditorLoading() {
  return (
    <div aria-busy="true" className="min-h-dvh">
      <div className="border-b border-rule-soft">
        <div className="flex h-14 items-center gap-3 px-4">
          <span className="h-4 w-20 animate-pulse bg-paper-2" />
          <span className="h-5 w-16 animate-pulse bg-paper-2" />
          <span className="ml-auto h-8 w-24 animate-pulse bg-paper-2" />
        </div>
      </div>
      <div className="border-b border-rule-soft">
        <div className="flex h-11 items-center gap-1.5 px-3">
          {Array.from({ length: 14 }, (_, i) => (
            <span key={i} className="size-7 animate-pulse bg-paper-2" />
          ))}
        </div>
      </div>
      <div className="flex">
        <div className="min-w-0 flex-1 px-5 pt-10 sm:px-8 md:pt-16">
          <div className="mx-auto max-w-[40rem] space-y-5">
            <span className="block h-12 w-4/5 animate-pulse bg-paper-2" />
            <span className="block h-6 w-3/5 animate-pulse bg-paper-2" />
            <span className="mt-10 block h-px w-16 bg-ink" />
            <div className="space-y-3 pt-6">
              {[100, 96, 92, 98, 60].map((w, i) => (
                <span key={i} className="block h-4 animate-pulse bg-paper-2" style={{ width: `${w}%` }} />
              ))}
            </div>
          </div>
        </div>
        <div className="hidden w-[22rem] shrink-0 border-l border-rule-soft lg:block" />
      </div>
      <p className="sr-only" role="status">
        Loading the editor…
      </p>
    </div>
  );
}
