import {
    Clapperboard,
    Film,
    Users,
    MapPin,
    Megaphone,
} from 'lucide-react'

// Format date for display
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

// Convert 24-hour time into 12-hour display
function formatTime(time) {
    if (!time) return '--:--'

    const [hours, minutes] = time.split(':').map(Number)

    if (
        !Number.isInteger(hours) ||
        !Number.isInteger(minutes) ||
        hours < 0 ||
        hours > 23 ||
        minutes < 0 ||
        minutes > 59
    ) {
        return '--:--'
    }

    const period = hours >= 12 ? 'PM' : 'AM'
    const displayHours = hours % 12 || 12

    return `${displayHours}:${String(minutes).padStart(2, '0')} ${period}`
}

function CallSheetPreview({ production, scenes, cast, announcements = [], shootDayId }) {



    // Create cast lookup
    const castMap = new Map(
        cast.map((member) => [member.id, member])
    )

    // Sort scenes by shooting time
    const sortedScenes = [...scenes].sort((a, b) =>
        (a.time || '99:99').localeCompare(b.time || '99:99')
    )

    // Keep cast reporting times specific to the selected shooting day.
    const getCastCallTime = (member) => member.callTimes?.[shootDayId] || ''
    const dayCastIds = new Set(scenes.flatMap((scene) => scene.castIds || []))
    const dayCast = cast.filter((member) => dayCastIds.has(member.id))
    const sortedCast = [...dayCast].sort((a, b) =>
        (getCastCallTime(a) || '99:99').localeCompare(getCastCallTime(b) || '99:99')
    )

    return (
        <>
            {/* ================================= */}
            {/* NORMAL WEBSITE PREVIEW */}
            {/* ================================= */}

            <section
                id="call-sheet-preview"
                className="screen-preview rounded-2xl border border-stone-200 bg-white p-5 shadow-sm sm:p-6"
            >

                {/* Preview heading */}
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

                {/* Call sheet document */}
                <div className="border border-stone-200 p-4 sm:p-5">

                    {/* Document header */}
                    <div className="border-b-2 border-[#292724] pb-5">
                        <div className="flex items-center gap-2">
                            <Clapperboard size={20} />

                            <span className="text-sm font-bold tracking-widest">
                                FRAME2FRAME
                            </span>
                        </div>

                        <h2 className="mt-5 break-words text-2xl font-black uppercase tracking-tight">
                            {production.name || 'Untitled Production'}
                        </h2>

                        <p className="mt-1 text-xs font-medium tracking-wider text-stone-500">
                            DAILY PRODUCTION CALL SHEET
                        </p>
                    </div>

                    {/* Production information */}
                    <div className="grid grid-cols-2 gap-4 border-b border-stone-200 py-5">

                        <div>
                            <p className="text-[10px] font-semibold uppercase tracking-wider text-stone-400">
                                Shoot date
                            </p>

                            <p className="mt-1 text-sm font-semibold">
                                {formatDate(production.date)}
                            </p>
                        </div>

                        <div>
                            <p className="text-[10px] font-semibold uppercase tracking-wider text-stone-400">
                                General call
                            </p>

                            <p className="mt-1 text-sm font-semibold">
                                {formatTime(production.generalCallTime)}
                            </p>
                        </div>

                        <div className="col-span-2">
                            <p className="text-[10px] font-semibold uppercase tracking-wider text-stone-400">
                                Shooting location
                            </p>

                            <p className="mt-1 flex items-center gap-2 text-sm font-semibold">
                                <MapPin size={14} className="text-[#D97745]" />
                                {production.location || 'Not specified'}
                            </p>
                        </div>
                    </div>

                    {/* Production Announcements */}
                    {announcements.length > 0 && (
                        <div className="border-b border-stone-200 py-5">
                            <div className="mb-3 flex items-center gap-2">
                                <Megaphone size={16} />
                                <h4 className="text-xs font-bold uppercase tracking-wider">
                                    Production Announcements
                                </h4>
                            </div>

                            <div className="space-y-3">
                                {announcements.map((item) => (
                                    <div
                                        key={item.id}
                                        className={`border-l-2 pl-3 ${item.priority === 'important'
                                                ? 'border-red-500'
                                                : 'border-[#D97745]'
                                            }`}
                                    >
                                        <p className="text-sm font-bold">
                                            {item.title}
                                            {item.priority === 'important' && ' - IMPORTANT'}
                                        </p>
                                        <p className="mt-1 text-sm text-stone-600">{item.message}</p>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Shooting schedule */}
                    <div className="border-b border-stone-200 py-5">

                        <div className="mb-4 flex items-center gap-2">
                            <Film size={16} />

                            <h4 className="text-xs font-bold uppercase tracking-wider">
                                Shooting schedule
                            </h4>
                        </div>

                        {sortedScenes.length === 0 ? (
                            <p className="py-6 text-center text-sm text-stone-500">
                                No scenes added yet
                            </p>
                        ) : (
                            <div className="space-y-4">

                                {sortedScenes.map((scene) => {
                                    const assignedCast = (scene.castIds || [])
                                        .map((id) => castMap.get(id))
                                        .filter(Boolean)

                                    return (
                                        <div
                                            key={scene.id}
                                            className="border-l-2 border-[#D97745] pl-3"
                                        >

                                            <div className="flex flex-wrap items-start justify-between gap-2">

                                                <div>
                                                    <p className="text-sm font-bold">
                                                        Scene {scene.number}
                                                    </p>

                                                    <p className="mt-1 text-sm text-stone-600">
                                                        {scene.description || 'No description'}
                                                    </p>
                                                    {scene.notes?.trim() && (
                                                        <p className="mt-2 rounded-md bg-amber-50 px-2.5 py-2 text-xs leading-relaxed text-stone-600">
                                                            <span className="font-semibold text-stone-700">Notes: </span>
                                                            {scene.notes}
                                                        </p>
                                                    )}
                                                </div>

                                                <span className="whitespace-nowrap rounded-md bg-orange-50 px-2 py-1 text-xs font-semibold text-[#B65E32]">
                                                    {formatTime(scene.time)}
                                                </span>

                                            </div>

                                            <p className="mt-2 text-xs text-stone-500">
                                                Cast:{' '}
                                                {assignedCast.length > 0
                                                    ? assignedCast.map((member) => member.name).join(', ')
                                                    : 'No cast assigned'}
                                            </p>

                                        </div>
                                    )
                                })}

                            </div>
                        )}
                    </div>

                    {/* Cast reporting times */}
                    <div className="py-5">

                        <div className="mb-4 flex items-center gap-2">
                            <Users size={16} />

                            <h4 className="text-xs font-bold uppercase tracking-wider">
                                Cast call times
                            </h4>
                        </div>

                        {sortedCast.length === 0 ? (
                            <p className="py-6 text-center text-sm text-stone-500">
                                No cast members added yet
                            </p>
                        ) : (
                            <div className="space-y-3">

                                {sortedCast.map((member) => (
                                    <div
                                        key={member.id}
                                        className="flex items-center justify-between gap-3 border-b border-stone-100 pb-3 last:border-0"
                                    >

                                        <div>
                                            <p className="text-sm font-semibold">
                                                {member.name}
                                            </p>

                                            <p className="mt-0.5 text-xs text-stone-500">
                                                {member.character}
                                            </p>
                                        </div>

                                        <span className="whitespace-nowrap rounded-md bg-stone-100 px-3 py-1.5 text-xs font-semibold">
                                            {formatTime(getCastCallTime(member))}
                                        </span>

                                    </div>
                                ))}

                            </div>
                        )}
                    </div>

                    {/* Footer */}
                    <div className="border-t border-stone-200 pt-4 text-center">
                        <p className="text-[10px] font-medium tracking-wider text-stone-400">
                            PREPARED WITH FRAME2FRAME
                        </p>
                    </div>

                </div>

                {/* Summary cards */}
                <div className="mt-4 grid grid-cols-2 gap-3">

                    <div className="rounded-lg bg-stone-50 p-3">
                        <p className="text-xs text-stone-500">
                            Total scenes
                        </p>

                        <p className="mt-1 text-xl font-bold">
                            {scenes.length}
                        </p>
                    </div>

                    <div className="rounded-lg bg-stone-50 p-3">
                        <p className="text-xs text-stone-500">
                            Cast members
                        </p>

                        <p className="mt-1 text-xl font-bold">
                            {cast.length}
                        </p>
                    </div>

                </div>

            </section>


            {/* ================================= */}
            {/* COMPACT A4 PRINT LAYOUT */}
            {/* ================================= */}

            <div className="print-only-sheet">

                {/* Document header */}
                <header className="print-header">

                    <div className="print-brand">
                        ▣ FRAME2FRAME
                    </div>

                    <h1>
                        {production.name || 'Untitled Production'}
                    </h1>

                    <p>DAILY PRODUCTION CALL SHEET</p>

                </header>


                {/* Production details */}
                <div className="print-details">

                    <div>
                        <strong>SHOOT DATE</strong>
                        <span>{formatDate(production.date)}</span>
                    </div>

                    <div>
                        <strong>GENERAL CALL</strong>
                        <span>{formatTime(production.generalCallTime)}</span>
                    </div>

                    <div>
                        <strong>LOCATION</strong>
                        <span>{production.location || 'Not specified'}</span>
                    </div>

                </div>

                {/* Production Announcements */}
                {announcements.length > 0 && (
                    <>
                        <h3 className="print-section-title">
                            PRODUCTION ANNOUNCEMENTS
                        </h3>

                        <div className="print-announcements">
                            {announcements.map((item) => (
                                <div key={item.id} className="print-announcement">
                                    <strong>
                                        {item.title}
                                        {item.priority === 'important' && ' - IMPORTANT'}
                                    </strong>
                                    <p>{item.message}</p>
                                </div>
                            ))}
                        </div>
                    </>
                )}

                {/* Shooting schedule */}
                <h3 className="print-section-title">
                    SHOOTING SCHEDULE
                </h3>

                <table className="print-table">

                    <thead>
                        <tr>
                            <th>Scene</th>
                            <th>Time</th>
                            <th>Description</th>
                            <th>Cast</th>
                        </tr>
                    </thead>

                    <tbody>

                        {sortedScenes.length === 0 ? (
                            <tr>
                                <td colSpan="4">No scenes added</td>
                            </tr>
                        ) : (
                            sortedScenes.map((scene) => {

                                const assignedCast = (scene.castIds || [])
                                    .map((id) => castMap.get(id))
                                    .filter(Boolean)

                                return (
                                    <tr key={scene.id}>

                                        <td>Scene {scene.number}</td>

                                        <td>{formatTime(scene.time)}</td>

                                        <td>
                                            {scene.description || '-'}
                                            {scene.notes?.trim() && (
                                                <div
                                                    style={{
                                                        fontSize: 'inherit',
                                                        fontWeight: 'normal',
                                                        lineHeight: '1.3',
                                                        marginTop: '3px',
                                                    }}
                                                >
                                                    <strong style={{ fontWeight: 600 }}>Notes: </strong>
                                                    {scene.notes}
                                                </div>
                                            )}
                                        </td>

                                        <td>
                                            {assignedCast.length > 0
                                                ? assignedCast.map((member) => member.name).join(', ')
                                                : '-'}
                                        </td>

                                    </tr>
                                )
                            })
                        )}

                    </tbody>

                </table>


                {/* Cast reporting times */}
                <h3 className="print-section-title">
                    CAST CALL TIMES
                </h3>

                <table className="print-table">

                    <thead>
                        <tr>
                            <th>Actor</th>
                            <th>Character</th>
                            <th>Call Time</th>
                        </tr>
                    </thead>

                    <tbody>

                        {sortedCast.length === 0 ? (
                            <tr>
                                <td colSpan="3">No cast members added</td>
                            </tr>
                        ) : (
                            sortedCast.map((member) => (

                                <tr key={member.id}>

                                    <td>{member.name}</td>

                                    <td>{member.character || '-'}</td>

                                    <td>{formatTime(getCastCallTime(member))}</td>

                                </tr>

                            ))
                        )}

                    </tbody>

                </table>


                {/* Document footer */}
                <footer className="print-footer">
                    PREPARED WITH FRAME2FRAME
                </footer>

            </div>

        </>
    )
}

export default CallSheetPreview
