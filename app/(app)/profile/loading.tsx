import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div aria-busy="true" className="mx-auto w-full max-w-6xl px-3 py-4 sm:px-6 sm:py-6 lg:px-8">
      <div className="glass rounded-[1.75rem]">
        <Skeleton className="h-[clamp(7.5rem,25vw,15rem)] w-full rounded-t-[1.7rem] rounded-b-none" />
        <div className="relative px-4 pb-4 sm:px-6 sm:pb-6">
          <Skeleton className="-mt-10 size-20 rounded-full ring-[3px] ring-background sm:-mt-14 sm:size-28" />
          <div className="mt-3 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div className="min-w-0 flex-1 space-y-2.5">
              <Skeleton className="h-8 w-48 max-w-full rounded-md" />
              <Skeleton className="h-4 w-40 max-w-full rounded-md" />
              <Skeleton className="h-3.5 w-56 max-w-full rounded-md" />
            </div>
            <div className="flex gap-2">
              <Skeleton className="h-11 flex-1 rounded-xl sm:w-28 sm:flex-none" />
              <Skeleton className="size-11 rounded-xl" />
              <Skeleton className="size-11 rounded-xl" />
            </div>
          </div>
        </div>
      </div>
      <div className="mt-4 flex gap-1 sm:mt-6">
        {Array.from({ length: 3 }).map((_, index) => (
          <Skeleton key={index} className="h-11 min-w-0 flex-1 rounded-lg sm:w-24 sm:flex-none" />
        ))}
      </div>
      <div className="mt-3 grid gap-3 md:grid-cols-2">
        <Skeleton className="h-24 rounded-2xl" />
        <Skeleton className="h-24 rounded-2xl" />
      </div>
    </div>
  );
}
