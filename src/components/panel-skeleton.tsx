import { Skeleton } from "@/components/ui/skeleton";

/**
 * Genel panel iskeleti — hem route geçişlerinde (loading.tsx) hem de
 * veri yüklenirken (sayfa içi) gösterilir. Başlık + KPI kartları +
 * büyük içerik blokları şeklinde nötr bir yer tutucu.
 */
export function PanelSkeleton() {
  return (
    <div className="space-y-5 md:space-y-6">
      {/* Başlık satırı */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div className="space-y-2">
          <Skeleton className="h-8 w-64" />
          <Skeleton className="h-4 w-80" />
        </div>
        <div className="flex gap-2">
          <Skeleton className="h-10 w-24 rounded-xl" />
          <Skeleton className="h-10 w-28 rounded-xl" />
          <Skeleton className="h-10 w-28 rounded-xl" />
        </div>
      </div>

      {/* KPI kartları */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="rounded-2xl bg-white border border-stone-200/80 p-5">
            <div className="flex items-center gap-2.5">
              <Skeleton className="h-9 w-9 rounded-xl" />
              <Skeleton className="h-4 w-28" />
            </div>
            <div className="my-3 border-t border-dashed border-stone-200" />
            <Skeleton className="h-8 w-32" />
            <Skeleton className="mt-2.5 h-3 w-24" />
          </div>
        ))}
      </div>

      {/* İki sütun blok */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 md:gap-4">
        {Array.from({ length: 2 }).map((_, i) => (
          <div key={i} className="rounded-2xl bg-white border border-stone-200/80 p-5">
            <Skeleton className="h-5 w-40" />
            <div className="mt-4 grid grid-cols-2 gap-3">
              {Array.from({ length: 4 }).map((_, j) => (
                <Skeleton key={j} className="h-16 rounded-xl" />
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* Geniş tablo/grafik bloğu */}
      <div className="rounded-2xl bg-white border border-stone-200/80 p-5">
        <Skeleton className="h-5 w-48" />
        <div className="mt-4 space-y-2.5">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-10 w-full rounded-lg" />
          ))}
        </div>
      </div>
    </div>
  );
}
