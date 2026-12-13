import {
  Film,
  Users,
  MapPin,
  Megaphone,
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
} from 'lucide-react'

function formatDate(date) {
  if (!date) return 'Not selected'
  const parsed = new Date(`${date}T00:00:00`)
  if (Number.isNaN(parsed.getTime())) return 'Not selected'
  return parsed.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  })
}

function formatTime(time) {
  if (!time) return '--:--'
  const [hours, minutes] = time.split(':').map(Number)
  if (!Number.isInteger(hours) || !Number.isInteger(minutes) ||
      hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return '--:--'
  const period = hours >= 12 ? 'PM' : 'AM'
  return `${hours % 12 || 12}:${String(minutes).padStart(2, '0')} ${period}`
}

function CallSheetPreview({
  production,
  scenes,
  cast,
  announcements = [],
  shootDayId,
  scheduleIssues = [],
  errorCount = 0,
  warningCount = 0,
}) {
  const castMap = new Map(cast.map((member) => [member.id, member]))
  const sortedScenes = [...scenes].sort((a, b) =>
    (a.time || '99:99').localeCompare(b.time || '99:99')
  )
  const getCastCallTime = (member) => member.callTimes?.[shootDayId] || ''
  const dayCastIds = new Set(scenes.flatMap((scene) => scene.castIds || []))
  const dayCast = cast.filter((member) => dayCastIds.has(member.id))
  const sortedCast = [...dayCast].sort((a, b) =>
    (getCastCallTime(a) || '99:99').localeCompare(getCastCallTime(b) || '99:99')
  )
  const hasIssues = errorCount > 0 || warningCount > 0
  const statusColor = errorCount > 0
    ? 'border-red-200 bg-red-50 text-red-800'
    : warningCount > 0
      ? 'border-amber-200 bg-amber-50 text-amber-900'
      : 'border-green-200 bg-green-50 text-green-800'

  return (
    <>
      <section id="call-sheet-preview" className="screen-preview rounded-xl border border-stone-200 bg-white p-3 shadow-sm sm:p-4">
        {/* Production title, shoot details and counts */}
        <header className="grid grid-cols-1 items-center gap-2 border-b border-stone-200 pb-3 xl:grid-cols-[minmax(260px,1.6fr)_repeat(3,minmax(135px,1fr))_88px_88px]">
          <div className="flex min-w-0 items-center gap-3">
            <img
              src="/frame2frame-logo.png"
              alt="Frame2Frame logo"
              className="h-14 w-14 shrink-0 object-contain"
            />
            <div className="min-w-0">
              <h2 className="break-words text-xl font-black uppercase leading-tight tracking-tight sm:text-2xl">
                {production.name || 'Untitled Production'}
              </h2>
              <p className="mt-1 text-xs font-semibold tracking-wider text-stone-500">DAILY PRODUCTION CALL SHEET</p>
            </div>
          </div>
          <div className="rounded-lg border border-stone-200 bg-[#faf9f6] px-3 py-2">
            <p className="text-[10px] font-bold uppercase tracking-widest text-stone-500">Shoot date</p>
            <p className="mt-0.5 text-base font-bold leading-tight">{formatDate(production.date)}</p>
          </div>
          <div className="rounded-lg border border-stone-200 bg-[#faf9f6] px-3 py-2">
            <p className="text-[10px] font-bold uppercase tracking-widest text-stone-500">General call</p>
            <p className="mt-0.5 text-base font-bold leading-tight">{formatTime(production.generalCallTime)}</p>
          </div>
          <div className="rounded-lg border border-stone-200 bg-[#faf9f6] px-3 py-2">
            <p className="text-[10px] font-bold uppercase tracking-widest text-stone-500">Location</p>
            <p className="mt-0.5 flex items-center gap-1.5 text-base font-bold leading-tight">
              <MapPin size={14} className="shrink-0 text-[#D97745]" />
              <span className="truncate">{production.location || 'Not specified'}</span>
            </p>
          </div>
          <div className="rounded-lg border border-stone-200 bg-[#faf9f6] px-2 py-2 text-center">
            <p className="text-[10px] font-bold uppercase tracking-widest text-stone-500">Scenes</p>
            <p className="mt-0.5 text-2xl font-black leading-none">{scenes.length}</p>
          </div>
          <div className="rounded-lg border border-stone-200 bg-[#faf9f6] px-2 py-2 text-center">
            <p className="text-[10px] font-bold uppercase tracking-widest text-stone-500">Cast</p>
            <p className="mt-0.5 text-2xl font-black leading-none">{cast.length}</p>
          </div>
        </header>

        {/* Always-visible schedule checker */}
        <section className={`mt-3 rounded-xl border px-3 py-2.5 ${statusColor}`}>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <div className="flex items-center gap-2 font-extrabold">
              {errorCount > 0
                ? <AlertCircle size={18} />
                : warningCount > 0
                  ? <AlertTriangle size={18} />
                  : <CheckCircle2 size={18} />}
              <span>Smart Schedule Checker</span>
            </div>
            <span className="rounded-full bg-red-100 px-2.5 py-1 text-xs font-bold text-red-800">{errorCount} errors</span>
            <span className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-bold text-amber-900">{warningCount} warnings</span>
            <span className="text-sm font-semibold">
              {errorCount > 0
                ? 'Please resolve the errors before sharing.'
                : warningCount > 0
                  ? 'Review these items before sharing.'
                  : 'Your schedule looks good.'}
            </span>
          </div>
          {hasIssues ? (
            <div className="mt-2 grid gap-x-5 gap-y-1 border-t border-current/10 pt-2 sm:grid-cols-2">
              {scheduleIssues.slice(0, 6).map((issue) => (
                <p key={issue.id} className="text-xs leading-snug">
                  <strong>{issue.title}:</strong> {issue.message}
                </p>
              ))}
              {scheduleIssues.length > 6 && (
                <p className="text-xs font-semibold">+{scheduleIssues.length - 6} more checks</p>
              )}
            </div>
          ) : (
            <p className="mt-1 text-xs">No issues were found by the current checks.</p>
          )}
        </section>

        {/* Shooting schedule on the left, cast calls on the right */}
        <div className="mt-3 grid grid-cols-1 gap-5 lg:grid-cols-[1.45fr_1fr]">
          <section className="min-w-0">
            <div className="mb-2 flex items-center gap-2">
              <Film size={16} />
              <h3 className="text-sm font-extrabold uppercase tracking-widest">Shooting schedule</h3>
            </div>
            {sortedScenes.length === 0 ? (
              <p className="py-3 text-sm text-stone-500">No scenes added yet.</p>
            ) : (
              <div className="space-y-2">
                {sortedScenes.map((scene) => {
                  const assignedCast = (scene.castIds || []).map((id) => castMap.get(id)).filter(Boolean)
                  return (
                    <article key={scene.id} className="grid grid-cols-[max-content_minmax(0,1fr)] items-start gap-3 border-l-[3px] border-[#D97745] py-1.5 pl-3">
                      <span className="mt-0.5 min-w-[94px] rounded-md bg-[#fff1e8] px-2.5 py-1.5 text-center text-sm font-extrabold text-[#a9542c]">
                        {formatTime(scene.time)}
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm leading-snug text-stone-800">
                          <strong>Scene {scene.number}</strong>
                          <span className="text-stone-500"> · </span>
                          <span>{scene.description || 'No description'}</span>
                          {scene.notes?.trim() && (
                            <span className="ml-2 inline rounded bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-900">
                              Note: {scene.notes}
                            </span>
                          )}
                        </p>
                        {(scene.interiorExterior || scene.location || scene.timeOfDay) && (
                          <p className="mt-1 text-xs font-medium text-stone-500">
                            {[scene.interiorExterior, scene.location, scene.timeOfDay].filter(Boolean).join(' · ')}
                          </p>
                        )}
                        <p className="mt-1 text-xs text-stone-500">
                          <strong>Cast:</strong> {assignedCast.length
                            ? assignedCast.map((member) => member.name).join(', ')
                            : 'No cast assigned'}
                        </p>
                      </div>
                    </article>
                  )
                })}
              </div>
            )}
          </section>

          <section className="min-w-0">
            <div className="mb-2 flex items-center gap-2">
              <Users size={16} />
              <h3 className="text-sm font-extrabold uppercase tracking-widest">Cast call times</h3>
            </div>
            {sortedCast.length === 0 ? (
              <p className="py-3 text-sm text-stone-500">No cast members assigned to this day.</p>
            ) : (
              <div className="divide-y divide-stone-100">
                {sortedCast.map((member) => (
                  <div key={member.id} className="grid grid-cols-[104px_minmax(0,1fr)] items-center gap-3 py-1.5">
                    <span className="rounded-md bg-stone-100 px-2.5 py-1.5 text-center text-sm font-bold">{formatTime(getCastCallTime(member))}</span>
                    <p className="min-w-0 text-sm leading-snug">
                      <strong>{member.name}</strong>
                      {member.character && <span className="text-stone-500"> · {member.character}</span>}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Announcements span the full width beneath both columns */}
        {announcements.length > 0 && (
          <section className="mt-3 border-t border-stone-200 pt-3">
            <div className="mb-2 flex items-center gap-2">
              <Megaphone size={16} />
              <h3 className="text-sm font-extrabold uppercase tracking-widest">Production announcements</h3>
            </div>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {announcements.map((item) => (
                <article key={item.id} className={`border-l-[3px] pl-3 ${item.priority === 'important' ? 'border-red-500' : 'border-[#D97745]'}`}>
                  <p className="text-sm font-bold">{item.title}{item.priority === 'important' && ' - IMPORTANT'}</p>
                  <p className="text-sm leading-snug text-stone-600">{item.message}</p>
                </article>
              ))}
            </div>
          </section>
        )}
        <footer className="mt-3 border-t border-stone-200 pt-2 text-center text-[10px] font-semibold tracking-widest text-stone-400">
          PREPARED WITH FRAME2FRAME
        </footer>
      </section>

      {/* Dedicated A4 print layout */}
      <div className="print-only-sheet">
        <header className="print-header">
          <div className="print-brand">
            <img src="/frame2frame-logo.png" alt="Frame2Frame logo" />
          </div>
          <h1>{production.name || 'Untitled Production'}</h1>
          <p>DAILY PRODUCTION CALL SHEET</p>
        </header>
        <div className="print-details">
          <div><strong>SHOOT DATE</strong><span>{formatDate(production.date)}</span></div>
          <div><strong>GENERAL CALL</strong><span>{formatTime(production.generalCallTime)}</span></div>
          <div><strong>LOCATION</strong><span>{production.location || 'Not specified'}</span></div>
        </div>
        {announcements.length > 0 && (
          <>
            <h3 className="print-section-title">PRODUCTION ANNOUNCEMENTS</h3>
            <div className="print-announcements">
              {announcements.map((item) => (
                <div key={item.id} className="print-announcement">
                  <strong>{item.title}{item.priority === 'important' && ' - IMPORTANT'}</strong>
                  <p>{item.message}</p>
                </div>
              ))}
            </div>
          </>
        )}
        <h3 className="print-section-title">SHOOTING SCHEDULE</h3>
        <table className="print-table">
          <thead><tr><th>Scene</th><th>Time</th><th>Description</th><th>Cast</th></tr></thead>
          <tbody>
            {sortedScenes.length === 0 ? <tr><td colSpan="4">No scenes added</td></tr> : sortedScenes.map((scene) => {
              const assignedCast = (scene.castIds || []).map((id) => castMap.get(id)).filter(Boolean)
              return (
                <tr key={scene.id}>
                  <td>Scene {scene.number}</td>
                  <td>{formatTime(scene.time)}</td>
                  <td>
                    {scene.description || '-'}
                    {scene.notes?.trim() && <p className="mt-1 text-xs"><strong>Notes:</strong> {scene.notes}</p>}
                  </td>
                  <td>{assignedCast.length ? assignedCast.map((member) => member.name).join(', ') : '-'}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
        <h3 className="print-section-title">CAST CALL TIMES</h3>
        <table className="print-table">
          <thead><tr><th>Actor</th><th>Character</th><th>Call Time</th></tr></thead>
          <tbody>
            {sortedCast.length === 0 ? <tr><td colSpan="3">No cast members added</td></tr> : sortedCast.map((member) => (
              <tr key={member.id}>
                <td>{member.name}</td><td>{member.character || '-'}</td><td>{formatTime(getCastCallTime(member))}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <footer className="print-footer">PREPARED WITH FRAME2FRAME</footer>
      </div>
    </>
  )
}

export default CallSheetPreview
