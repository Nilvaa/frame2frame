
import {
  Clapperboard,
  CalendarDays,
  MapPin,
  Clock3,
  Plus,
  Film,
  Users,
  Share2,
  Printer,
  Sparkles,
  ChevronRight,
  Menu,
} from 'lucide-react'

function App() {
  return (
    <div className="min-h-screen bg-[#F8F7F4] text-[#252525]">

      {/* Navigation */}
      <header className="sticky top-0 z-10 border-b border-stone-200 bg-white/95">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4">

          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-[#292724] p-2 text-white">
              <Clapperboard size={22} />
            </div>

            <div>
              <h1 className="text-xl font-bold tracking-tight">
                Frame2Frame<span className="text-[#D97745]">.</span>
              </h1>
              <p className="text-xs text-stone-500">
                Smart production planning
              </p>
            </div>
          </div>

          <div className="hidden items-center gap-3 sm:flex">
            <span className="rounded-full bg-stone-100 px-3 py-1.5 text-xs text-stone-600">
              Untitled production
            </span>

            <button className="rounded-lg bg-[#292724] px-4 py-2 text-sm text-white hover:bg-stone-700">
              Save draft
            </button>
          </div>

          <button className="sm:hidden">
            <Menu size={23} />
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-5 py-8">

        {/* Page heading */}
        <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-[0.2em] text-[#D97745]">
              Production workspace
            </p>

            <h2 className="text-3xl font-bold tracking-tight">
              Create your call sheet
            </h2>

            <p className="mt-2 text-sm text-stone-500">
              Plan your shoot, organize your crew and keep everyone in sync.
            </p>
          </div>

          <div className="flex gap-2">
            <button className="flex items-center gap-2 rounded-lg border border-stone-300 bg-white px-4 py-2.5 text-sm hover:bg-stone-50">
              <Printer size={16} />
              Print
            </button>

            <button className="flex items-center gap-2 rounded-lg bg-[#D97745] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#bd6437]">
              <Share2 size={16} />
              Share
            </button>
          </div>
        </div>

        {/* Main layout */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.1fr_0.9fr]">

          {/* Editor */}
          <div className="space-y-6">

            {/* Shoot details */}
            <section className="rounded-2xl border border-stone-200 bg-white p-6 shadow-sm">

              <div className="mb-6 flex items-center gap-3">
                <div className="rounded-lg bg-orange-50 p-2 text-[#D97745]">
                  <CalendarDays size={20} />
                </div>

                <div>
                  <h3 className="font-semibold">Shoot details</h3>
                  <p className="text-xs text-stone-500">
                    Basic information about your production day
                  </p>
                </div>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="mb-2 block text-sm font-medium">
                    Production name
                  </label>
                  <input
                    placeholder="e.g. The Last Summer"
                    className="w-full rounded-lg border border-stone-200 px-4 py-3 text-sm outline-none focus:border-[#D97745]"
                  />
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-2 block text-sm font-medium">
                      Shoot date
                    </label>
                    <input
                      type="date"
                      className="w-full rounded-lg border border-stone-200 px-3 py-3 text-sm outline-none focus:border-[#D97745]"
                    />
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-medium">
                      General call time
                    </label>
                    <input
                      type="time"
                      className="w-full rounded-lg border border-stone-200 px-3 py-3 text-sm outline-none focus:border-[#D97745]"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-2 block text-sm font-medium">
                    Shooting location
                  </label>
                  <div className="relative">
                    <MapPin
                      size={17}
                      className="absolute left-3 top-3.5 text-stone-400"
                    />
                    <input
                      placeholder="Enter shoot location"
                      className="w-full rounded-lg border border-stone-200 py-3 pl-10 pr-4 text-sm outline-none focus:border-[#D97745]"
                    />
                  </div>
                </div>
              </div>
            </section>

            {/* Scenes */}
            <section className="rounded-2xl border border-stone-200 bg-white p-6 shadow-sm">

              <div className="mb-5 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="rounded-lg bg-orange-50 p-2 text-[#D97745]">
                    <Film size={20} />
                  </div>

                  <div>
                    <h3 className="font-semibold">Scenes</h3>
                    <p className="text-xs text-stone-500">
                      Organize your shooting schedule
                    </p>
                  </div>
                </div>

                <span className="rounded-full bg-stone-100 px-3 py-1 text-xs">
                  0 scenes
                </span>
              </div>

              <div className="rounded-xl border border-dashed border-stone-300 bg-stone-50/70 px-4 py-10 text-center">
                <Film className="mx-auto mb-3 text-stone-400" size={28} />
                <p className="text-sm font-medium">No scenes added yet</p>
                <p className="mt-1 text-xs text-stone-500">
                  Start building your shooting schedule.
                </p>

                <button className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[#292724] px-4 py-2.5 text-sm text-white">
                  <Plus size={16} />
                  Add first scene
                </button>
              </div>
            </section>

            {/* Cast */}
            <section className="rounded-2xl border border-stone-200 bg-white p-6 shadow-sm">

              <div className="mb-5 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="rounded-lg bg-orange-50 p-2 text-[#D97745]">
                    <Users size={20} />
                  </div>

                  <div>
                    <h3 className="font-semibold">Cast members</h3>
                    <p className="text-xs text-stone-500">
                      Manage actors and reporting times
                    </p>
                  </div>
                </div>

                <span className="rounded-full bg-stone-100 px-3 py-1 text-xs">
                  0 members
                </span>
              </div>

              <div className="rounded-xl border border-dashed border-stone-300 bg-stone-50/70 px-4 py-10 text-center">
                <Users className="mx-auto mb-3 text-stone-400" size={28} />
                <p className="text-sm font-medium">No cast members yet</p>
                <p className="mt-1 text-xs text-stone-500">
                  Add your actors and their call times.
                </p>

                <button className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[#292724] px-4 py-2.5 text-sm text-white">
                  <Plus size={16} />
                  Add cast member
                </button>
              </div>
            </section>

          </div>

          {/* Call sheet preview */}
          <div className="space-y-5">

            <section className="rounded-2xl border border-stone-200 bg-white p-6 shadow-sm lg:sticky lg:top-24">

              <div className="mb-6 flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#D97745]">
                    Live preview
                  </p>
                  <h3 className="mt-1 text-lg font-bold">
                    Your call sheet
                  </h3>
                </div>

                <span className="rounded-full bg-stone-100 px-3 py-1 text-xs text-stone-500">
                  Preview
                </span>
              </div>

              <div className="border border-stone-200 p-5">

                <div className="border-b-2 border-[#292724] pb-4">
                  <div className="flex items-center gap-2">
                    <Clapperboard size={19} />
                    <span className="text-sm font-bold tracking-widest">
                      FRAME2FRAME
                    </span>
                  </div>

                  <h2 className="mt-5 text-2xl font-black uppercase tracking-tight">
                    Untitled Production
                  </h2>

                  <p className="mt-1 text-xs text-stone-500">
                    DAILY PRODUCTION CALL SHEET
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-4 border-b border-stone-200 py-5">
                  <div>
                    <p className="text-[10px] font-semibold uppercase text-stone-400">
                      Shoot date
                    </p>
                    <p className="mt-1 text-sm font-medium">Not selected</p>
                  </div>

                  <div>
                    <p className="text-[10px] font-semibold uppercase text-stone-400">
                      General call
                    </p>
                    <p className="mt-1 text-sm font-medium">--:--</p>
                  </div>

                  <div className="col-span-2">
                    <p className="text-[10px] font-semibold uppercase text-stone-400">
                      Location
                    </p>
                    <p className="mt-1 text-sm font-medium">Not specified</p>
                  </div>
                </div>

                <div className="border-b border-stone-200 py-5">
                  <h4 className="text-xs font-bold uppercase tracking-wider">
                    Shooting schedule
                  </h4>

                  <div className="py-9 text-center">
                    <Film className="mx-auto mb-2 text-stone-300" size={25} />
                    <p className="text-xs text-stone-400">
                      Scenes will appear here
                    </p>
                  </div>
                </div>

                <div className="py-5">
                  <h4 className="text-xs font-bold uppercase tracking-wider">
                    Cast call times
                  </h4>

                  <div className="py-9 text-center">
                    <Users className="mx-auto mb-2 text-stone-300" size={25} />
                    <p className="text-xs text-stone-400">
                      Cast members will appear here
                    </p>
                  </div>
                </div>

                <div className="border-t border-stone-200 pt-4 text-center">
                  <p className="text-[10px] tracking-wide text-stone-400">
                    PREPARED WITH FRAME2FRAME
                  </p>
                </div>

              </div>

              <div className="mt-5 rounded-xl bg-orange-50 p-4">
                <div className="flex items-center gap-2 text-[#B65E32]">
                  <Sparkles size={17} />
                  <span className="text-sm font-semibold">
                    Smart scheduling
                  </span>
                </div>

                <p className="mt-2 text-xs leading-5 text-stone-600">
                  Add your scenes and cast to check your schedule for
                  potential conflicts before sharing.
                </p>

                <button className="mt-3 flex items-center gap-1 text-xs font-semibold text-[#B65E32]">
                  Schedule checker
                  <ChevronRight size={14} />
                </button>
              </div>

            </section>
          </div>

        </div>
      </main>
    </div>
  )
}

export default App
