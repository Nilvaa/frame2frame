
import { useState, useEffect } from 'react'
import {
  Clapperboard,
  CalendarDays,
  Sparkles,
  Clock3,
  Plus,
  Film,
  Users,
  Share2,
  Printer,
  Trash2,
  Pencil,
  X,
  Check,
  AlertTriangle,
  AlertCircle,
  CheckCircle2,
  Megaphone,
  CircleHelp,
  BookOpen,
} from 'lucide-react'

import ScreenplayImporter from './components/ScreenplayImporter'

import CallSheetPreview from './components/CallSheetPreview'

import LZString from 'lz-string'
// Create a default shooting day for projects created before multi-day support.
const getTodayLocalDate = () => {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

const createLegacyShootDay = (production = {}) => ({
  id: 'shoot-day-1',
  date: production.date || '',
  location: production.location || '',
  generalCallTime: production.generalCallTime || '',
})

// Upgrade older saved/shared projects without discarding existing information.
const normalizeSavedData = (data) => {
  if (!data || !data.production || !Array.isArray(data.scenes) || !Array.isArray(data.cast)) {
    return null
  }

  const shootDays = Array.isArray(data.shootDays) && data.shootDays.length > 0
    ? data.shootDays
    : [createLegacyShootDay(data.production)]
  const fallbackShootDayId = shootDays[0]?.id || 'shoot-day-1'

  return {
    ...data,
    shootDays,
    scenes: data.scenes.map((scene) => ({
      ...scene,
      shootDayId: scene.shootDayId || fallbackShootDayId,
      notes: scene.notes || '',
    })),
    cast: data.cast.map((member) => ({
      ...member,
      callTimes: member.callTimes || (member.callTime ? { [fallbackShootDayId]: member.callTime } : {}),
    })),
    announcements: Array.isArray(data.announcements)
      ? data.announcements.map((item) => ({ ...item, scope: item.scope || 'all', shootDayId: item.shootDayId || null }))
      : [],
  }
}

// Read saved production data from LocalStorage

const loadSavedData = () => {
  try {
    // 1. Check whether a shared URL exists
    if (window.location.hash.startsWith('#s=')) {

      // 2. Decompress the URL data
      const compressed = window.location.hash.replace('#s=', '')

      const decoded = LZString.decompressFromEncodedURIComponent(compressed)

      const parsed = decoded ? JSON.parse(decoded) : null
      // Validate and migrate the shared data.
      const normalized = normalizeSavedData(parsed)
      if (normalized) return normalized
    }

    // 4. Otherwise load locally saved data
    const savedData = localStorage.getItem('frame2frame_data')

    if (!savedData) return null

    const parsed = JSON.parse(savedData)
    return normalizeSavedData(parsed)

  } catch (error) {
    console.error('Failed to load saved data:', error)
    return null
  }
}


// Format stored 24-hour HH:MM values for people reading the interface.
// Keep the original HH:MM values in state so sorting and schedule checks remain reliable.
const formatTime = (time) => {
  if (!time || typeof time !== 'string') return ''

  const match = time.match(/^(\d{1,2}):(\d{2})$/)
  if (!match) return time

  const hours = Number(match[1])
  const minutes = match[2]
  if (hours < 0 || hours > 23) return time

  const period = hours >= 12 ? 'PM' : 'AM'
  const displayHours = String(hours % 12 || 12).padStart(2, '0')
  return `${displayHours}:${minutes} ${period}`
}

// Deterministic schedule checks. Times use 24-hour HH:MM strings.
const getScheduleIssues = (production, scenes, cast, shootDayId) => {
  const issues = []

  // Protect against missing or malformed shared data
  production = production || {}
  scenes = (Array.isArray(scenes) ? scenes : []).filter((scene) => !shootDayId || scene.shootDayId === shootDayId)
  cast = Array.isArray(cast) ? cast : []

  const productionFields = [
    ['name', 'Production name'],
    ['date', 'Shoot date'],
    ['location', 'Shooting location'],
    ['generalCallTime', 'General call time'],
  ]

  productionFields.forEach(([field, label]) => {
    if (!String(production[field] || '').trim()) {
      issues.push({
        id: `production-${field}`,
        severity: 'warning',
        title: `Missing ${label.toLowerCase()}`,
        message: `Add the ${label.toLowerCase()} before sharing the call sheet.`,
      })
    }
  })

  const seenSceneNumbers = new Set()

  scenes.forEach((scene) => {
    const sceneLabel = scene.number?.trim()
      ? `Scene ${scene.number.trim()}`
      : 'An unnamed scene'

    if (!String(scene.number || '').trim()) {
      issues.push({
        id: `scene-number-${scene.id}`,
        severity: 'warning',
        title: 'Missing scene number',
        message: 'A scene is missing its scene number.',
      })
    }

    if (!String(scene.description || '').trim()) {
      issues.push({
        id: `scene-description-${scene.id}`,
        severity: 'warning',
        title: `${sceneLabel}: missing description`,
        message: 'Add a short description so the crew knows what is being filmed.',
      })
    }

    if (!String(scene.time || '').trim()) {
      issues.push({
        id: `scene-time-${scene.id}`,
        severity: 'warning',
        title: `${sceneLabel}: missing shooting time`,
        message: 'Add a shooting time to place this scene in the schedule.',
      })
    }

    const normalizedNumber = String(scene.number || '').trim().toLowerCase()
    if (normalizedNumber) {
      if (seenSceneNumbers.has(normalizedNumber)) {
        issues.push({
          id: `duplicate-scene-${scene.id}`,
          severity: 'warning',
          title: `Duplicate scene number: ${scene.number}`,
          message: 'Another scene already uses this scene number.',
        })
      } else {
        seenSceneNumbers.add(normalizedNumber)
      }
    }

    const assignedCast = (scene.castIds || [])
      .map((castId) => cast.find((member) => member.id === castId))
      .filter(Boolean)

    if (assignedCast.length === 0) {
      issues.push({
        id: `scene-cast-${scene.id}`,
        severity: 'warning',
        title: `${sceneLabel}: no cast assigned`,
        message: 'Assign at least one cast member, or confirm that this is an intentionally cast-free scene.',
      })
    }

    // A cast member must be called no later than the start of each scene they are assigned to.
    if (scene.time) {
      assignedCast.forEach((member) => {
        const memberCallTime = member.callTimes?.[shootDayId] || ''
        if (!memberCallTime) {
          issues.push({
            id: `missing-call-${scene.id}-${member.id}`,
            severity: 'warning',
            title: `${member.name}: missing cast call time`,
            message: `Add ${member.name}'s individual call time for this shooting day.`,
          })
        } else if (scene.time && memberCallTime > scene.time) {
          issues.push({
            id: `late-${scene.id}-${member.id}`,
            severity: 'error',
            title: `${member.name}: call time is after ${sceneLabel.toLowerCase()}`,
            message: `${member.name} is called at ${formatTime(memberCallTime)}, but ${sceneLabel.toLowerCase()} starts at ${formatTime(scene.time)}.`,
          })
        }
      })
    }
  })

  return issues
}



const normalizeCharacterName = (name) => {
  return String(name || '')
    .replace(/\(.*?\)/g, '')
    .replace(/\bV\.?O\.?\b/gi, '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
}

const findMatchingCastIds = (characters, castMembers) => {
  const screenplayCharacters = new Set(
    (Array.isArray(characters) ? characters : [])
      .map(normalizeCharacterName)
      .filter(Boolean)
  )

  return castMembers
    .filter((member) => {
      const castCharacter = normalizeCharacterName(member.character)

      return castCharacter && screenplayCharacters.has(castCharacter)
    })
    .map((member) => member.id)
}





function App() {
  // Restore production details


  const [production, setProduction] = useState(() => {
    if (window.location.hash.startsWith('#call-sheet=')) {
      return
    }
    const saved = loadSavedData()

    return saved?.production || {
      name: '',
      date: '',
      location: '',
      generalCallTime: '',
    }
  })

  // Restore scenes
  const [scenes, setScenes] = useState(() => {
    const saved = loadSavedData()
    return Array.isArray(saved?.scenes) ? saved.scenes : []
  })

  // Restore cast members
  const [cast, setCast] = useState(() => {
    const saved = loadSavedData()
    return Array.isArray(saved?.cast) ? saved.cast : []
  })



  // Automatically connect existing imported scenes to cast members.
  useEffect(() => {
    if (!cast.length) return

    setScenes((previousScenes) => {
      let changed = false

      const updatedScenes = previousScenes.map((scene) => {
        // Only repair screenplay-imported scenes without cast assignments.
        if (
          !Array.isArray(scene.characters) ||
          scene.characters.length === 0 ||
          (scene.castIds || []).length > 0
        ) {
          return scene
        }

        const matchedCastIds = findMatchingCastIds(
          scene.characters,
          cast
        )

        if (matchedCastIds.length === 0) return scene

        changed = true

        return {
          ...scene,
          castIds: matchedCastIds,
        }
      })

      return changed ? updatedScenes : previousScenes
    })
  }, [cast])


  // Announcements state — declare BEFORE useEffect
  const [announcements, setAnnouncements] = useState(
    () => loadSavedData()?.announcements || []
  )

  // Shooting-day data. Older projects are migrated to one default day on load.
  const [shootDays, setShootDays] = useState(
    () => loadSavedData()?.shootDays || [createLegacyShootDay(production)]
  )

  const [selectedShootDayId, setSelectedShootDayId] = useState(() => {
    const saved = loadSavedData()
    return saved?.shootDays?.some((day) => day.id === saved.selectedShootDayId)
      ? saved.selectedShootDayId
      : saved?.shootDays?.[0]?.id || 'shoot-day-1'
  })
  const [shootDayForm, setShootDayForm] = useState(() => {
    const saved = loadSavedData()
    const dayId = saved?.selectedShootDayId || saved?.shootDays?.[0]?.id
    const day = saved?.shootDays?.find((item) => item.id === dayId) || saved?.shootDays?.[0]
    return day
      ? { date: day.date || '', location: day.location || '', generalCallTime: day.generalCallTime || '' }
      : { date: production.date || '', location: production.location || '', generalCallTime: production.generalCallTime || '' }
  })
  const [editingShootDayId, setEditingShootDayId] = useState(() => {
    const saved = loadSavedData()
    return saved?.shootDays?.some((day) => day.id === saved.selectedShootDayId)
      ? saved.selectedShootDayId
      : saved?.shootDays?.[0]?.id || 'shoot-day-1'
  })
  const selectedShootDay = shootDays.find((day) => day.id === selectedShootDayId) || shootDays[0] || createLegacyShootDay(production)
  const selectedDayProduction = { ...production, ...selectedShootDay }
  const selectedDayScenes = scenes.filter((scene) => scene.shootDayId === selectedShootDay.id)
  const selectedDayAnnouncements = announcements.filter((item) => item.scope !== 'day' || item.shootDayId === selectedShootDay.id)
  const getCastCallTime = (member, dayId = selectedShootDay.id) => member.callTimes?.[dayId] || ''

  // Save production details, scenes, cast and announcements whenever they change.
  // Keep this as the single persistence effect to avoid duplicate writes.
  useEffect(() => {
    const dataToSave = {
      production,
      scenes,
      cast,
      announcements,
      shootDays,
      selectedShootDayId,
    }

    try {
      localStorage.setItem('frame2frame_data', JSON.stringify(dataToSave))
    } catch (error) {
      console.error('Failed to save production data:', error)
    }
  }, [production, scenes, cast, announcements, shootDays, selectedShootDayId])

  // 4. Scene form state
  const [sceneForm, setSceneForm] = useState({
    number: '',
    description: '',
    notes: '',
    time: '',
    castIds: [],
    shootDayId: selectedShootDayId || 'shoot-day-1',
  })

  const [showScreenplayImporter, setShowScreenplayImporter] = useState(false)



  const handleImportScenes = (importedScenes) => {
    setScenes((previousScenes) => {
      const existingNumbers = previousScenes
        .map((scene) => Number(scene.number))
        .filter((number) => Number.isInteger(number) && number > 0)

      let nextNumber = Math.max(0, ...existingNumbers) + 1

      const newScenes = importedScenes.map((scene) => {
        const assignedNumber = String(nextNumber++)

        return {
          id: crypto.randomUUID(),
          number: assignedNumber,
          screenplaySceneNumber: scene.scene_number || '',
          description: scene.description || scene.heading || '',
          notes: scene.notes || '',
          time: '',
          castIds: findMatchingCastIds(scene.characters, cast),
          shootDayId: selectedShootDayId,

          heading: scene.heading || '',
          interiorExterior: scene.interior_exterior || '',
          location: scene.location || '',
          timeOfDay: scene.time_of_day || '',
          characters: Array.isArray(scene.characters)
            ? scene.characters
            : [],
        }
      })

      return [...previousScenes, ...newScenes]
    })

    setShowScreenplayImporter(false)
  }


  const [announcementTitle, setAnnouncementTitle] = useState('')
  const [announcementMessage, setAnnouncementMessage] = useState('')
  const [announcementPriority, setAnnouncementPriority] = useState('normal')
  const [announcementScope, setAnnouncementScope] = useState('day')
  const [editingAnnouncementId, setEditingAnnouncementId] = useState(null)


  const handleAnnouncementSubmit = (e) => {
    e.preventDefault()

    if (!announcementTitle.trim() || !announcementMessage.trim()) {
      return
    }

    const announcement = {
      id: editingAnnouncementId || crypto.randomUUID(),
      title: announcementTitle.trim(),
      message: announcementMessage.trim(),
      priority: announcementPriority,
      scope: announcementScope,
      shootDayId: announcementScope === 'day' ? selectedShootDayId : null,
    }

    if (editingAnnouncementId) {
      setAnnouncements((prev) =>
        prev.map((item) =>
          item.id === editingAnnouncementId ? announcement : item
        )
      )
    } else {
      setAnnouncements((prev) => [...prev, announcement])
    }

    setAnnouncementTitle('')
    setAnnouncementMessage('')
    setAnnouncementPriority('normal')
    setAnnouncementScope('day')
    setEditingAnnouncementId(null)
  }

  const handleEditAnnouncement = (announcement) => {
    setAnnouncementTitle(announcement.title)
    setAnnouncementMessage(announcement.message)
    setAnnouncementPriority(announcement.priority)
    setAnnouncementScope(announcement.scope || 'all')
    setEditingAnnouncementId(announcement.id)
  }

  const handleDeleteAnnouncement = (id) => {
    setAnnouncements((prev) =>
      prev.filter((item) => item.id !== id)
    )
  }

  const [editingSceneId, setEditingSceneId] = useState(null)
  const [showSceneForm, setShowSceneForm] = useState(false)

  // 5. Cast form state
  const [castForm, setCastForm] = useState({
    name: '',
    character: '',
    callTime: '',
  })

  const [editingCastId, setEditingCastId] = useState(null)
  const [showCastForm, setShowCastForm] = useState(false)

  // Recalculate schedule warnings whenever production, scenes or cast change.
  const scheduleIssues = getScheduleIssues({ ...production, ...selectedShootDay }, selectedDayScenes, cast, selectedShootDay.id)
  const errorCount = scheduleIssues.filter((issue) => issue.severity === 'error').length
  const warningCount = scheduleIssues.filter((issue) => issue.severity === 'warning').length

  // Update production details
  const handleProductionChange = (field, value) => {
    setProduction((previous) => ({
      ...previous,
      [field]: value,
    }))
  }

  // Update scene form
  const handleSceneChange = (field, value) => {
    setSceneForm((previous) => ({
      ...previous,
      [field]: value,
    }))
  }

  // Add or remove cast from scene form
  const toggleSceneCast = (castId) => {
    setSceneForm((previous) => ({
      ...previous,
      castIds: previous.castIds.includes(castId)
        ? previous.castIds.filter((id) => id !== castId)
        : [...previous.castIds, castId],
    }))
  }

  // Reset scene form
  const resetSceneForm = () => {
    setSceneForm({
      number: '',
      description: '',
      notes: '',
      time: '',
      castIds: [],
      shootDayId: selectedShootDayId,
    })
    setEditingSceneId(null)
    setShowSceneForm(false)
  }

  // Add or update scene
  const handleSceneSubmit = (event) => {
    event.preventDefault()

    if (
      !sceneForm.number.trim() ||
      !sceneForm.description.trim() ||
      !sceneForm.time
    ) {
      return
    }

    if (editingSceneId) {
      setScenes((previous) =>
        previous.map((scene) =>
          scene.id === editingSceneId
            ? { ...sceneForm, id: editingSceneId }
            : scene
        )
      )
    } else {
      setScenes((previous) => [
        ...previous,
        {
          ...sceneForm,
          id: crypto.randomUUID(),
        },
      ])
    }

    resetSceneForm()
  }

  // Edit scene
  const handleEditScene = (scene) => {
    setSceneForm({
      number: scene.number,
      description: scene.description,
      notes: scene.notes || '',
      time: scene.time,
      castIds: scene.castIds || [],
      shootDayId: scene.shootDayId || shootDays[0]?.id || 'shoot-day-1',
    })

    setEditingSceneId(scene.id)
    setShowSceneForm(true)
  }

  // Delete scene
  const handleDeleteScene = (sceneId) => {
    setScenes((previous) =>
      previous.filter((scene) => scene.id !== sceneId)
    )
  }

  // Update cast form
  const handleCastChange = (field, value) => {
    setCastForm((previous) => ({
      ...previous,
      [field]: value,
    }))
  }

  // Reset cast form
  const resetCastForm = () => {
    setCastForm({
      name: '',
      character: '',
      callTime: '',
    })
    setEditingCastId(null)
    setShowCastForm(false)
  }

  // Add or update cast member
  const handleCastSubmit = (event) => {
    event.preventDefault()

    if (
      !castForm.name.trim() ||
      !castForm.character.trim() ||
      !castForm.callTime
    ) {
      return
    }

    if (editingCastId) {
      setCast((previous) =>
        previous.map((member) =>
          member.id === editingCastId
            ? {
              ...member,
              name: castForm.name,
              character: castForm.character,
              callTimes: { ...(member.callTimes || {}), [selectedShootDayId]: castForm.callTime },
            }
            : member
        )
      )
    } else {
      setCast((previous) => [
        ...previous,
        {
          name: castForm.name,
          character: castForm.character,
          callTime: castForm.callTime,
          callTimes: { [selectedShootDayId]: castForm.callTime },
          id: crypto.randomUUID(),
        },
      ])
    }

    resetCastForm()
  }

  // Edit cast member
  const handleEditCast = (member) => {
    setCastForm({
      name: member.name,
      character: member.character,
      callTime: getCastCallTime(member),
    })

    setEditingCastId(member.id)
    setShowCastForm(true)
  }

  // Delete cast member and remove their scene assignments
  const handleDeleteCast = (castId) => {
    setCast((previous) =>
      previous.filter((member) => member.id !== castId)
    )

    setScenes((previous) =>
      previous.map((scene) => ({
        ...scene,
        castIds: (scene.castIds || []).filter(
          (id) => id !== castId
        ),
      }))
    )

    if (editingSceneId) {
      setSceneForm((previous) => ({
        ...previous,
        castIds: previous.castIds.filter((id) => id !== castId),
      }))
    }
  }



  // Share call sheet using a URL

  const handleShare = async () => {
    const shareData = {

      production,
      scenes,
      cast,
      announcements,
      shootDays,
      selectedShootDayId,
      permission: sharePermission,
    }


    const compressed = LZString.compressToEncodedURIComponent(
      JSON.stringify(shareData)
    )

    const shareUrl = `${window.location.origin}/#s=${compressed}`

    try {
      await navigator.clipboard.writeText(shareUrl)
      alert('Call sheet link copied successfully!')
    } catch (error) {
      window.prompt('Copy your call sheet link:', shareUrl)
    }
  }

  // Print call sheet
  const handlePrint = () => {
    window.print()
  }
  const [showShareModal, setShowShareModal] = useState(false)
  const [showEditor, setShowEditor] = useState(false)
  const [showHelp, setShowHelp] = useState(false)
  const [showHelpBanner, setShowHelpBanner] = useState(true)
  const [sharePermission, setSharePermission] = useState('view')

  const isSharedLink = window.location.hash.startsWith('#s=')

  const sharedPermission = isSharedLink
    ? loadSavedData()?.permission || 'view'
    : 'edit'

  const isReadOnly = isSharedLink && sharedPermission === 'view'
  // Keep edit forms reusable so they can appear directly below their selected card.
  const renderSceneForm = () => (
    <form
      onSubmit={handleSceneSubmit}
      className="mt-4 space-y-4 rounded-xl border border-orange-200 bg-orange-50/40 p-4"
    >
      <div className="flex items-center justify-between">
        <h4 className="font-semibold">
          {editingSceneId ? 'Edit scene' : 'Add new scene'}
        </h4>

        <button type="button" onClick={resetSceneForm}>
          <X size={18} className="text-stone-500" />
        </button>
      </div>

      <div>
        <label className="mb-2 block text-sm font-medium">
          Scene number
        </label>

        <input
          required
          value={sceneForm.number}
          onChange={(e) =>
            handleSceneChange('number', e.target.value)
          }
          placeholder="e.g. 01"
          className="w-full rounded-lg border border-stone-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-[#D97745]"
        />
      </div>

      <div>
        <label className="mb-2 block text-sm font-medium">
          Description
        </label>

        <textarea
          required
          value={sceneForm.description}
          onChange={(e) =>
            handleSceneChange('description', e.target.value)
          }
          placeholder="Describe what happens in this scene"
          rows={2}
          className="w-full rounded-lg border border-stone-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-[#D97745]"
        />
      </div>

      <div>
        <label className="mb-2 block text-sm font-medium">
          Scene-specific notes <span className="font-normal text-stone-400">(optional)</span>
        </label>
        <textarea
          value={sceneForm.notes}
          onChange={(e) => handleSceneChange('notes', e.target.value)}
          placeholder="Special instructions, props, costumes, effects, or setup notes"
          rows={2}
          className="w-full rounded-lg border border-stone-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-[#D97745]"
        />
      </div>

      <div>
        <label className="mb-2 block text-sm font-medium">Shooting day</label>
        <select
          value={sceneForm.shootDayId}
          onChange={(e) => handleSceneChange('shootDayId', e.target.value)}
          className="w-full rounded-lg border border-stone-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-[#D97745]"
        >
          {shootDays.map((day, index) => (
            <option key={day.id} value={day.id}>Day {index + 1} · {day.date || 'Date not set'}</option>
          ))}
        </select>
      </div>

      <div>
        <label className="mb-2 block text-sm font-medium">
          Shooting time
        </label>

        <input
          required
          type="time"
          value={sceneForm.time}
          onChange={(e) =>
            handleSceneChange('time', e.target.value)
          }
          className="w-full rounded-lg border border-stone-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-[#D97745]"
        />
      </div>

      <div>
        <p className="mb-2 text-sm font-medium">
          Assign cast members
        </p>

        {cast.length === 0 ? (
          <p className="text-xs text-stone-500">
            Add cast members before assigning them to scenes.
          </p>
        ) : (
          <div className="space-y-2 rounded-lg border border-stone-200 bg-white p-3">
            {cast.map((member) => (
              <label
                key={member.id}
                className="flex cursor-pointer items-center gap-3 text-sm"
              >
                <input
                  type="checkbox"
                  checked={sceneForm.castIds.includes(member.id)}
                  onChange={() => toggleSceneCast(member.id)}
                  className="accent-[#D97745]"
                />

                <span>
                  {member.name}
                  <span className="ml-1 text-xs text-stone-400">
                    ({member.character})
                  </span>
                </span>
              </label>
            ))}
          </div>
        )}
      </div>

      <div className="flex gap-2">
        <button
          type="submit"
          className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-[#292724] px-4 py-2.5 text-sm text-white hover:bg-stone-700"
        >
          <Check size={16} />
          {editingSceneId ? 'Update scene' : 'Add scene'}
        </button>

        <button
          type="button"
          onClick={resetSceneForm}
          className="rounded-lg border border-stone-300 bg-white px-4 py-2.5 text-sm"
        >
          Cancel
        </button>
      </div>
    </form>
  )

  const renderCastForm = () => (
    <form
      onSubmit={handleCastSubmit}
      className="mt-4 space-y-4 rounded-xl border border-orange-200 bg-orange-50/40 p-4"
    >
      <div className="flex items-center justify-between">
        <h4 className="font-semibold">
          {editingCastId ? 'Edit cast member' : 'Add cast member'}
        </h4>

        <button type="button" onClick={resetCastForm}>
          <X size={18} className="text-stone-500" />
        </button>
      </div>

      <div>
        <label className="mb-2 block text-sm font-medium">
          Actor name
        </label>

        <input
          required
          value={castForm.name}
          onChange={(e) =>
            handleCastChange('name', e.target.value)
          }
          placeholder="e.g. Emma"
          className="w-full rounded-lg border border-stone-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-[#D97745]"
        />
      </div>

      <div>
        <label className="mb-2 block text-sm font-medium">
          Character name
        </label>

        <input
          required
          value={castForm.character}
          onChange={(e) =>
            handleCastChange('character', e.target.value)
          }
          placeholder="e.g. Sarah"
          className="w-full rounded-lg border border-stone-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-[#D97745]"
        />
      </div>

      <div>
        <label className="mb-2 block text-sm font-medium">
          Individual call time · {selectedShootDay.date || 'Selected day'}
        </label>

        <input
          required
          type="time"
          value={castForm.callTime}
          onChange={(e) =>
            handleCastChange('callTime', e.target.value)
          }
          className="w-full rounded-lg border border-stone-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-[#D97745]"
        />
      </div>

      <div className="flex gap-2">
        <button
          type="submit"
          className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-[#292724] px-4 py-2.5 text-sm text-white hover:bg-stone-700"
        >
          <Check size={16} />
          {editingCastId ? 'Update member' : 'Add member'}
        </button>

        <button
          type="button"
          onClick={resetCastForm}
          className="rounded-lg border border-stone-300 bg-white px-4 py-2.5 text-sm"
        >
          Cancel
        </button>
      </div>
    </form>
  )

  return (
    <div className="min-h-screen bg-[#F8F7F4] text-[#252525]">

      {/* Navigation */}
      <header className="sticky top-0 z-30 border-b border-stone-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex w-full max-w-[1800px] flex-col gap-3 px-3 py-2.5 sm:px-5 lg:flex-row lg:items-center lg:gap-5 lg:px-6">
          <div className="flex shrink-0 items-center">
            <img
              src="/frame2frame-logo.png"
              alt="Frame2Frame"
              className="h-9 w-auto max-w-[190px] object-contain"
            />
          </div>

          <div className={`flex min-w-0 flex-1 flex-col gap-1.5 lg:flex-row lg:items-center lg:gap-4 ${showEditor ? '' : 'lg:border-l lg:border-stone-200 lg:pl-5'}`}>
            {showEditor && (
              <h1 className="max-w-full truncate text-base font-bold text-stone-900 sm:text-lg">
                {production.name || 'Untitled production'}
              </h1>
            )}
            <div className="flex min-w-0 max-w-full gap-1.5 overflow-x-auto pb-0.5">
              {shootDays.map((day, index) => {
                const selected = selectedShootDayId === day.id
                const dateLabel = day.date
                  ? new Date(`${day.date}T00:00:00`).toLocaleDateString('en-IN', {
                    day: 'numeric',
                    month: 'short',
                  })
                  : 'Date not set'
                return (
                  <button
                    key={day.id}
                    type="button"
                    onClick={() => setSelectedShootDayId(day.id)}
                    aria-pressed={selected}
                    className={`shrink-0 rounded-md px-3 py-1.5 text-xs font-semibold transition ${selected
                        ? 'bg-[#292724] text-white'
                        : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                      }`}
                  >
                    Day {index + 1} · {dateLabel}
                  </button>
                )
              })}
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowHelp(true)}
              className="rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm font-medium text-stone-700 hover:bg-stone-50 no-print"
              aria-label="Open Frame2Frame help guide"
            >
              <CircleHelp size={16} className="mr-1.5 inline" /> Help
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm hover:bg-stone-50"
            >
              <Printer size={15} className="mr-1.5 inline" /> Print
            </button>
            <button
              type="button"
              onClick={() => setShowShareModal(true)}
              className="rounded-lg bg-[#D97745] px-3 py-2 text-sm font-medium text-white hover:bg-[#bd6437]"
            >
              <Share2 size={15} className="mr-1.5 inline" /> Share
            </button>
            {!isReadOnly && (
              <button
                type="button"
                onClick={() => setShowEditor((previous) => !previous)}
                className="rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm font-medium hover:bg-stone-50"
              >
                {showEditor ? 'Back to overview' : 'Edit production'}
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1800px] px-3 py-3 sm:px-5 lg:px-6 lg:py-4">

        {!isReadOnly && showHelpBanner && (
          <section className="mb-3 flex flex-col gap-2 rounded-xl border border-orange-200 bg-orange-50/80 px-4 py-3 sm:flex-row sm:items-center sm:justify-between no-print">
            <div className="flex items-start gap-3">

              <div>
                <p className="text-sm font-semibold text-stone-800">New to Frame2Frame?</p>
                <p className="text-sm text-stone-600">Take a quick look at the guide to learn how to create and share your call sheet.</p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-3">
              <button type="button" onClick={() => setShowHelp(true)} className="text-sm font-semibold text-[#B85E32] hover:underline">View quick guide</button>
              <button type="button" onClick={() => setShowHelpBanner(false)} className="rounded-md p-1 text-stone-500 hover:bg-white" aria-label="Dismiss help banner">
                <X size={16} />
              </button>
            </div>
          </section>
        )}

        {/* Page heading */}
        {/* <div className="mb-7 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div className="min-w-0">
            <p className="mb-2 text-xs font-semibold uppercase tracking-[0.2em] text-[#D97745]">
              {showEditor ? 'Production editor' : 'Production workspace'}
            </p>

            <h2 className="break-words text-2xl font-bold tracking-tight sm:text-3xl">
              {showEditor
                ? 'Edit your production'
                : production.name || 'Your production'}
            </h2>

            <p className="mt-2 text-sm text-stone-500">
              {showEditor
                ? 'Manage your shooting days, cast, scenes and announcements.'
                : 'Your call sheet and shooting schedule at a glance.'}
            </p>
          </div>

          <div className="flex flex-wrap gap-2 no-print">
            <button
              onClick={handlePrint}
              className="flex flex-1 items-center justify-center gap-2 rounded-lg border border-stone-300 bg-white px-4 py-2.5 text-sm hover:bg-stone-50 sm:flex-none"
            >
              <Printer size={16} />
              Print
            </button>

            <button
              onClick={() => setShowShareModal(true)}
              className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-[#D97745] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#bd6437] sm:flex-none"
            >
              <Share2 size={16} />
              Share
            </button>
          </div>
        </div> */}

        {/* Main layout */}
        {/* Dashboard shooting-day navigation */}
        <div className="grid grid-cols-1 gap-6">

          {/* Left: Editor */}
          {!isReadOnly && showEditor && (
           <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2 no-print">
              {/* Production + cast, followed by announcements + scenes */}
                            {/* Left column: Production details and announcements */}
              <div className="flex flex-col gap-4">
{/* Production and shooting-day details */}
              <section className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm">
                <div className="mb-4 flex items-center gap-3">
                  <div className="rounded-lg bg-orange-50 p-2 text-[#D97745]">
                    <CalendarDays size={20} />
                  </div>
                  <div>
                    <h3 className="font-semibold">Production details</h3>
                    <p className="text-xs text-stone-500">Set the production name and manage each shooting day</p>
                  </div>
                </div>

                <div className="mb-5">
                  <label className="mb-2 block text-sm font-medium">Production name</label>
                  <input
                    value={production.name || ''}
                    onChange={(e) => handleProductionChange('name', e.target.value)}
                    placeholder="e.g. The Last Summer"
                    className="w-full rounded-lg border border-stone-200 px-4 py-3 text-sm outline-none focus:border-[#D97745]"
                  />
                </div>

                <div className="mb-4 flex items-center justify-between gap-3">
                  <h4 className="text-sm font-semibold">Shooting days</h4>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingShootDayId(null)
                      setShootDayForm({ date: '', location: '', generalCallTime: '' })
                    }}
                    className="flex items-center gap-1 rounded-lg bg-[#292724] px-3 py-2 text-xs font-medium text-white hover:bg-stone-700"
                  >
                    <Plus size={14} /> Add day
                  </button>
                </div>

                <div className="mb-5 flex flex-wrap gap-2">
                  {shootDays.map((day, index) => (
                    <button
                      type="button"
                      key={day.id}
                      onClick={() => {
                        setSelectedShootDayId(day.id)
                        setEditingShootDayId(day.id)
                        setShootDayForm({ date: day.date || '', location: day.location || '', generalCallTime: day.generalCallTime || '' })
                        resetSceneForm()
                        resetCastForm()
                      }}
                      className={`rounded-lg border px-3 py-2 text-left text-xs ${selectedShootDayId === day.id ? 'border-[#D97745] bg-orange-50 text-[#A64F29]' : 'border-stone-200 bg-white text-stone-600'}`}
                    >
                      <span className="block font-semibold">Day {index + 1}</span>
                      <span>{day.date || 'Date not set'}</span>
                    </button>
                  ))}
                </div>

                <form
                  onSubmit={(event) => {
                    event.preventDefault()
                    if (!shootDayForm.date || !shootDayForm.location.trim() || !shootDayForm.generalCallTime) return
                    if (editingShootDayId) {
                      setShootDays((previous) => previous.map((day) => day.id === editingShootDayId ? { ...day, ...shootDayForm } : day))
                    } else {
                      const newDay = { ...shootDayForm, id: crypto.randomUUID() }
                      setShootDays((previous) => [...previous, newDay])
                      setSelectedShootDayId(newDay.id)
                      setEditingShootDayId(newDay.id)
                    }
                  }}
                  className="space-y-4 rounded-xl border border-orange-200 bg-orange-50/40 p-4"
                >
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-semibold">{editingShootDayId ? 'Edit selected day' : 'New shooting day'}</p>
                    {editingShootDayId && shootDays.length > 1 && !scenes.some((scene) => scene.shootDayId === editingShootDayId) && (
                      <button
                        type="button"
                        onClick={() => {
                          const remainingDays = shootDays.filter((day) => day.id !== editingShootDayId)
                          setShootDays(remainingDays)
                          setSelectedShootDayId(remainingDays[0].id)
                          setEditingShootDayId(remainingDays[0].id)
                          setShootDayForm({ date: remainingDays[0].date || '', location: remainingDays[0].location || '', generalCallTime: remainingDays[0].generalCallTime || '' })
                          setCast((previous) => previous.map((member) => {
                            const callTimes = { ...(member.callTimes || {}) }
                            delete callTimes[editingShootDayId]
                            return { ...member, callTimes }
                          }))
                        }}
                        className="text-xs font-medium text-red-600 hover:text-red-700"
                      >Delete empty day</button>
                    )}
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1.5 block text-xs font-medium">Shoot date</label>
                      <input required type="date" min={shootDayForm.date && shootDayForm.date < getTodayLocalDate() ? shootDayForm.date : getTodayLocalDate()} value={shootDayForm.date} onChange={(e) => setShootDayForm((prev) => ({ ...prev, date: e.target.value }))} className="w-full rounded-lg border border-stone-200 bg-white px-3 py-2.5 text-sm" />
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs font-medium">General call time</label>
                      <input required type="time" value={shootDayForm.generalCallTime} onChange={(e) => setShootDayForm((prev) => ({ ...prev, generalCallTime: e.target.value }))} className="w-full rounded-lg border border-stone-200 bg-white px-3 py-2.5 text-sm" />
                    </div>
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-medium">Shooting location</label>
                    <input required value={shootDayForm.location} onChange={(e) => setShootDayForm((prev) => ({ ...prev, location: e.target.value }))} placeholder="Enter shoot location" className="w-full rounded-lg border border-stone-200 bg-white px-3 py-2.5 text-sm" />
                  </div>
                  <button type="submit" className="w-full rounded-lg bg-[#292724] px-4 py-2.5 text-sm font-medium text-white hover:bg-stone-700">
                    {editingShootDayId ? 'Save shooting day' : 'Create shooting day'}
                  </button>

                </form>
              </section>

{/* Production Announcements */}
              <section className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm">

                <div className="mb-3 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="rounded-xl bg-orange-50 p-3">
                      <Megaphone className="text-[#D97745]" size={22} />
                    </div>

                    <div>
                      <h3 className="font-bold text-lg">
                        Production Announcements
                      </h3>
                      <p className="text-sm text-stone-500">
                        Important updates for cast and crew
                      </p>
                    </div>
                  </div>


                </div>

                <form onSubmit={handleAnnouncementSubmit} className="space-y-4">

                  <div>
                    <label className="mb-2 block text-sm font-medium">
                      Announcement title
                    </label>

                    <input
                      value={announcementTitle}
                      onChange={(e) => setAnnouncementTitle(e.target.value)}
                      placeholder="e.g. Lunch break update"
                      className="w-full rounded-lg border border-stone-200 p-3 outline-none focus:border-[#D97745]"
                      required
                    />
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-medium">
                      Message
                    </label>

                    <textarea
                      value={announcementMessage}
                      onChange={(e) => setAnnouncementMessage(e.target.value)}
                      placeholder="Write your announcement..."
                      rows={3}
                      className="w-full rounded-lg border border-stone-200 p-3 outline-none focus:border-[#D97745]"
                      required
                    />
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-medium">
                      Applies to
                    </label>
                    <select
                      value={announcementScope}
                      onChange={(e) => setAnnouncementScope(e.target.value)}
                      className="w-full rounded-lg border border-stone-200 p-3"
                    >
                      <option value="day">Selected shooting day only</option>
                      <option value="all">All shooting days (production-wide)</option>
                    </select>
                    <p className="mt-1 text-xs text-stone-500">
                      {announcementScope === 'day'
                        ? `This announcement will appear on Day ${shootDays.findIndex((day) => day.id === selectedShootDayId) + 1} only.`
                        : 'This announcement will appear on every shooting day.'}
                    </p>
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-medium">
                      Priority
                    </label>

                    <select
                      value={announcementPriority}
                      onChange={(e) => setAnnouncementPriority(e.target.value)}
                      className="w-full rounded-lg border border-stone-200 p-3"
                    >
                      <option value="normal">Normal</option>
                      <option value="important">Important</option>
                    </select>
                  </div>

                  <button
                    type="submit"
                    className="w-full rounded-lg bg-[#292724] px-4 py-3 font-medium text-white"
                  >
                    {editingAnnouncementId ? 'Update announcement' : '+ Add announcement'}
                  </button>

                  {editingAnnouncementId && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingAnnouncementId(null)
                        setAnnouncementTitle('')
                        setAnnouncementMessage('')
                        setAnnouncementPriority('normal')
                        setAnnouncementScope('day')
                      }}
                      className="w-full rounded-lg border border-stone-300 p-2"
                    >
                      Cancel editing
                    </button>
                  )}

                </form>

                <div className="mt-5 space-y-3">

                  {announcements.map((item) => (
                    <div
                      key={item.id}
                      className={`rounded-xl border p-4 ${item.priority === 'important'
                        ? 'border-red-200 bg-red-50'
                        : 'border-stone-200 bg-stone-50'
                        }`}
                    >
                      <div className="flex items-start justify-between gap-3">

                        <div>
                          <div className="flex items-center gap-2">
                            <Megaphone size={16} />

                            <h4 className="font-semibold">
                              {item.title}
                            </h4>
                            <span className="rounded-full bg-white px-2 py-0.5 text-[10px] text-stone-500">
                              {item.scope === 'day'
                                ? `Day ${Math.max(1, shootDays.findIndex((day) => day.id === item.shootDayId) + 1)} only`
                                : 'All days'}
                            </span>

                            {item.priority === 'important' && (
                              <span className="text-xs font-semibold text-red-600">
                                IMPORTANT
                              </span>
                            )}
                          </div>

                          <p className="mt-2 text-sm text-stone-600">
                            {item.message}
                          </p>
                        </div>

                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => handleEditAnnouncement(item)}
                            className="text-stone-500 hover:text-black"
                            aria-label="Edit announcement"
                          >
                            <Pencil size={17} />
                          </button>

                          <button
                            type="button"
                            onClick={() => handleDeleteAnnouncement(item.id)}
                            className="text-red-500"
                            aria-label="Delete announcement"
                          >
                            <Trash2 size={17} />
                          </button>
                        </div>

                      </div>
                    </div>
                  ))}

                </div>

              </section>
              </div>

              {/* Right column: Cast members and scenes */}
              <div className="flex flex-col gap-4">
{/* Cast management */}
              <section className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm">
                <div className="mb-3 flex items-center justify-between">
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
                    {cast.length} members
                  </span>
                </div>

                {/* Existing cast */}
                <div className="space-y-3">
                  {cast.length === 0 && !showCastForm && (
                    <div className="rounded-xl border border-dashed border-stone-300 bg-stone-50/70 px-4 py-10 text-center">
                      <Users className="mx-auto mb-3 text-stone-400" size={28} />
                      <p className="text-sm font-medium">
                        No cast members yet
                      </p>
                      <p className="mt-1 text-xs text-stone-500">
                        Add actors and their call times.
                      </p>
                    </div>
                  )}

                  {cast.map((member) => (
                    <div key={member.id} className="space-y-3">
                      <div
                        onClick={() => handleEditCast(member)}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(event) => {
                          if (event.key === 'Enter' || event.key === ' ') {
                            event.preventDefault()
                            handleEditCast(member)
                          }
                        }}
                        className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-stone-200 p-4 transition hover:border-orange-300 hover:bg-orange-50/30 focus:outline-none focus:ring-2 focus:ring-orange-200"
                      >
                        <div className="min-w-0">
                          <p className="font-semibold">{member.name}</p>
                          <p className="text-xs text-stone-500">
                            {member.character} · {formatTime(getCastCallTime(member))}
                          </p>
                        </div>

                        <div className="flex shrink-0 gap-1">
                          <button
                            onClick={(event) => {
                              event.stopPropagation()
                              handleEditCast(member)
                            }}
                            aria-label="Edit cast member"
                            className="rounded-lg p-2 text-stone-500 hover:bg-stone-100"
                          >
                            <Pencil size={16} />
                          </button>

                          <button
                            onClick={(event) => {
                              event.stopPropagation()
                              handleDeleteCast(member.id)
                            }}
                            aria-label="Delete cast member"
                            className="rounded-lg p-2 text-red-500 hover:bg-red-50"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </div>
                      {showCastForm && editingCastId === member.id && renderCastForm()}
                    </div>
                  ))}
                </div>

                {showCastForm && !editingCastId ? (
                  renderCastForm()
                ) : !showCastForm ? (
                  <button
                    onClick={() => setShowCastForm(true)}
                    className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg bg-[#292724] px-4 py-3 text-sm font-medium text-white hover:bg-stone-700"
                  >
                    <Plus size={17} />
                    Add cast member
                  </button>
                ) : null}
              </section>

{/* Scene management */}
              <section className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm">
                <div className="mb-3 flex items-center justify-between">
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

                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-stone-100 px-3 py-1 text-xs">
                      {selectedDayScenes.length} scenes
                    </span>

                    <button
                      type="button"
                      onClick={() => setShowScreenplayImporter(true)}
                      className="flex items-center gap-2 rounded-lg bg-[#D97745] px-3 py-2 text-xs font-semibold text-white hover:bg-[#bd6437]"
                    >
                      <Sparkles size={15} />
                      AI Scene Import
                    </button>
                  </div>
                </div>

                {/* Existing scenes */}
                <div className="space-y-3">
                  {selectedDayScenes.length === 0 && !showSceneForm && (
                    <div className="rounded-xl border border-dashed border-stone-300 bg-stone-50/70 px-4 py-10 text-center">
                      <Film className="mx-auto mb-3 text-stone-400" size={28} />
                      <p className="text-sm font-medium">No scenes added yet</p>
                      <p className="mt-1 text-xs text-stone-500">
                        Start building your shooting schedule.
                      </p>
                    </div>
                  )}

                  {selectedDayScenes.map((scene) => (
                    <div key={scene.id} className="space-y-3">
                      <div
                        onClick={() => handleEditScene(scene)}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(event) => {
                          if (event.key === 'Enter' || event.key === ' ') {
                            event.preventDefault()
                            handleEditScene(scene)
                          }
                        }}
                        className="cursor-pointer rounded-xl border border-stone-200 p-4 transition hover:border-orange-300 hover:bg-orange-50/30 focus:outline-none focus:ring-2 focus:ring-orange-200"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="font-semibold">
                              Scene {scene.number}
                            </p>
                            <div className={`mt-1 ${scene.notes?.trim() ? 'grid grid-cols-1 gap-2 md:grid-cols-[minmax(0,1fr)_minmax(180px,0.8fr)]' : ''}`}>
                              <p className="text-sm text-stone-600">
                                {scene.description}
                              </p>
                              {scene.notes?.trim() && (
                                <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs leading-relaxed text-stone-700">
                                  <span className="font-semibold">Notes: </span>
                                  {scene.notes}
                                </div>
                              )}
                            </div>
                            <p className="mt-2 flex items-center gap-2 text-xs text-stone-500">
                              <Clock3 size={13} />
                              {formatTime(scene.time)}
                            </p>
                            <p className="mt-2 text-xs text-stone-500">
                              Cast:{' '}
                              {(scene.castIds || [])
                                .map((id) => cast.find((m) => m.id === id)?.name)
                                .filter(Boolean)
                                .join(', ') || 'None assigned'}
                            </p>
                          </div>

                          <div className="flex shrink-0 gap-1">
                            <button
                              onClick={(event) => {
                                event.stopPropagation()
                                handleEditScene(scene)
                              }}
                              aria-label="Edit scene"
                              className="rounded-lg p-2 text-stone-500 hover:bg-stone-100"
                            >
                              <Pencil size={16} />
                            </button>

                            <button
                              onClick={(event) => {
                                event.stopPropagation()
                                handleDeleteScene(scene.id)
                              }}
                              aria-label="Delete scene"
                              className="rounded-lg p-2 text-red-500 hover:bg-red-50"
                            >
                              <Trash2 size={16} />
                            </button>
                          </div>
                        </div>
                      </div>
                      {showSceneForm && editingSceneId === scene.id && renderSceneForm()}
                    </div>
                  ))}
                </div>

                {showSceneForm && !editingSceneId ? (
                  renderSceneForm()
                ) : !showSceneForm ? (
                  <button
                    onClick={() => { setSceneForm((previous) => ({ ...previous, shootDayId: selectedShootDayId })); setShowSceneForm(true) }}
                    className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg bg-[#292724] px-4 py-3 text-sm font-medium text-white hover:bg-stone-700"
                  >
                    <Plus size={17} />
                    Add scene
                  </button>
                ) : null}
              </section>
              </div>

            </div>
          )}
          {/* Right: Schedule checker and live call sheet preview */}
          {/* Dashboard: Live preview and schedule checker */}
          {(!showEditor || isReadOnly) && (
            <CallSheetPreview
              production={selectedDayProduction}
              scenes={selectedDayScenes}
              cast={cast}
              announcements={selectedDayAnnouncements}
              shootDayId={selectedShootDay.id}
              scheduleIssues={scheduleIssues}
              errorCount={errorCount}
              warningCount={warningCount}
            />
          )}
        </div>
      </main>

      {/* Help guide */}
      {showHelp && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/45 p-3 sm:p-5 no-print" role="dialog" aria-modal="true" aria-labelledby="frame2frame-help-title">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl sm:p-7">
            <div className="mb-5 flex items-start justify-between gap-4">
              <div>
                <div className="mb-2 inline-flex items-center gap-2 rounded-full bg-orange-50 px-3 py-1 text-xs font-semibold text-[#B85E32]">
                  QUICK START GUIDE
                </div>
                <h2 id="frame2frame-help-title" className="text-xl font-bold text-stone-900 sm:text-2xl">How to use Frame2Frame</h2>
                <p className="mt-1 text-sm text-stone-500">Create a production call sheet in a few simple steps.</p>
              </div>
              <button type="button" onClick={() => setShowHelp(false)} className="rounded-lg p-2 text-stone-500 hover:bg-stone-100" aria-label="Close help guide">
                <X size={20} />
              </button>
            </div>

            <div className="space-y-4">
              {[
                { n: '01', title: 'Set up your production', body: 'Open Edit production. Enter your production or film name, then add each shooting day with its date, location and general call time.' },
                { n: '02', title: 'Add your cast and crew', body: 'Add each cast member, their character and their call time. You can manage call times for different shooting days.' },
                { n: '03', title: 'Add scenes to the schedule', body: 'Create scenes, assign the shooting day, add the scene time and select the cast members involved. Add optional notes when the crew needs extra instructions.' },
                { n: '04', title: 'Import scenes with AI', body: 'Use AI Scene Import to upload a screenplay or paste its text. Review the extracted scenes, edit them and choose which ones to import. Check possible duplicates before importing.' },
                { n: '05', title: 'Post production announcements', body: 'Add important updates such as reporting instructions, meal breaks or location changes. Announcements can apply to all days or one selected day.' },
                { n: '06', title: 'Review, print and share', body: 'Return to the overview to see the call sheet and Smart Schedule Checker. Review any errors or warnings, then print the sheet or share a link with view or edit access.' },
              ].map((step) => (
                <div key={step.n} className="flex gap-3 border-b border-stone-100 pb-4 last:border-0 last:pb-0">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-stone-100 text-xs font-bold text-stone-600">{step.n}</span>
                  <div>
                    <h3 className="text-sm font-semibold text-stone-900">{step.title}</h3>
                    <p className="mt-1 text-sm leading-6 text-stone-600">{step.body}</p>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-6 flex flex-col-reverse gap-2 border-t border-stone-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs text-stone-500">Tip: Select a shooting day from the top bar to switch the call sheet view.</p>
              <button type="button" onClick={() => { setShowHelp(false); setShowEditor(true) }} className="rounded-lg bg-[#292724] px-4 py-2.5 text-sm font-semibold text-white hover:bg-stone-700">Start setting up production</button>
            </div>

            <div className="mt-5 border-t border-stone-100 pt-4 text-center">
              <p className="text-xs font-medium tracking-wide text-stone-500">Developed by <span className="font-semibold text-stone-800">Avlin Antony</span></p>
            </div>
          </div>
        </div>
      )}

      {/* Share Modal */}
      {showShareModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">

            <div className="mb-5 flex items-center justify-between">
              <h3 className="text-lg font-semibold">
                Share your call sheet
              </h3>

              <button onClick={() => setShowShareModal(false)}>
                <X size={20} />
              </button>
            </div>

            <p className="mb-4 text-sm text-stone-500">
              Choose how people can access your call sheet.
            </p>

            <div className="space-y-3">

              <label className="flex cursor-pointer items-start gap-3 rounded-xl border p-4">
                <input
                  type="radio"
                  name="permission"
                  value="view"
                  checked={sharePermission === 'view'}
                  onChange={() => setSharePermission('view')}
                  className="mt-1 accent-[#D97745]"
                />

                <div>
                  <p className="font-medium">Read-only access</p>
                  <p className="text-xs text-stone-500">
                    People can view the call sheet but cannot edit it.
                  </p>
                </div>
              </label>

              <label className="flex cursor-pointer items-start gap-3 rounded-xl border p-4">
                <input
                  type="radio"
                  name="permission"
                  value="edit"
                  checked={sharePermission === 'edit'}
                  onChange={() => setSharePermission('edit')}
                  className="mt-1 accent-[#D97745]"
                />

                <div>
                  <p className="font-medium">Edit access</p>
                  <p className="text-xs text-stone-500">
                    People can edit their own copy of the call sheet.
                  </p>
                </div>
              </label>

            </div>

            <div className="mt-6 flex gap-3">
              <button
                onClick={() => setShowShareModal(false)}
                className="flex-1 rounded-lg border border-stone-300 px-4 py-3 text-sm"
              >
                Cancel
              </button>

              <button
                onClick={handleShare}
                className="flex-1 rounded-lg bg-[#D97745] px-4 py-3 text-sm font-medium text-white"
              >
                <Share2 size={16} className="mr-2 inline" />
                Generate link
              </button>
            </div>

          </div>
        </div>
      )}
      {showScreenplayImporter && (
        <ScreenplayImporter
          onClose={() => setShowScreenplayImporter(false)}
          onImport={handleImportScenes}
          existingScenes={selectedDayScenes}
        />
      )}

    </div>

  )
}

export default App