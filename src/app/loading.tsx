export default function HomeLoading() {
  return (
    <div className="flex flex-col min-h-screen animate-pulse">
      {/* Featured products */}
      <section className="py-3 md:py-12 bg-white">
        <div className="container mx-auto px-2 md:px-4">
          <div className="h-7 bg-slate-200 rounded w-48 mb-4 md:mb-8" />
          <div className="grid grid-cols-3 lg:grid-cols-4 gap-1.5 sm:gap-2 md:gap-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="bg-slate-100 rounded-2xl overflow-hidden">
                <div className="aspect-video bg-slate-200" />
                <div className="p-4 space-y-2">
                  <div className="h-4 bg-slate-200 rounded w-3/4" />
                  <div className="h-4 bg-slate-200 rounded w-1/2" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* New arrivals */}
      <section className="py-3 md:py-12 bg-slate-50">
        <div className="container mx-auto px-2 md:px-4">
          <div className="h-7 bg-slate-200 rounded w-40 mb-4 md:mb-8" />
          <div className="grid grid-cols-3 lg:grid-cols-4 gap-1.5 sm:gap-2 md:gap-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="bg-white rounded-2xl overflow-hidden border border-slate-100">
                <div className="aspect-video bg-slate-200" />
                <div className="p-4 space-y-2">
                  <div className="h-4 bg-slate-200 rounded w-3/4" />
                  <div className="h-4 bg-slate-200 rounded w-1/2" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
