
import { useRef, useState } from 'react'
import {
  Upload,
  FileText,
  Sparkles,
  X,
  Loader2,
  Check,
  ArrowLeft,
  AlertTriangle,
} from 'lucide-react'

const API_BASE_URL =
    import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000'

const normalizeSceneValue = (value) =>
    String(value || '')
        .toLowerCase()
        .replace(/[^a-z0-9]/g, '')

const findPossibleDuplicate = (importedScene, existingScenes = []) => {
    const importedHeading = normalizeSceneValue(importedScene.heading)
    const importedLocation = normalizeSceneValue(importedScene.location)
    const importedTime = normalizeSceneValue(importedScene.time_of_day)
    const importedNumber = normalizeSceneValue(importedScene.scene_number)

    if (!importedHeading) return null

    return existingScenes.find((existingScene) => {
        const existingHeading = normalizeSceneValue(existingScene.heading)
        const existingLocation = normalizeSceneValue(existingScene.location)
        const existingTime = normalizeSceneValue(existingScene.timeOfDay)

        const existingOriginalNumber = normalizeSceneValue(
            existingScene.screenplaySceneNumber
        )

        const sameHeading = importedHeading === existingHeading

        const sameOriginalNumber =
            importedNumber &&
            existingOriginalNumber &&
            importedNumber === existingOriginalNumber

        const sameLocation =
            importedLocation &&
            existingLocation &&
            importedLocation === existingLocation

        const sameTime =
            !importedTime ||
            !existingTime ||
            importedTime === existingTime

        return (
            sameHeading &&
            sameTime &&
            (sameLocation || sameOriginalNumber)
        )
    }) || null
}

function ScreenplayImporter({
    onClose,
    onImport,
    existingScenes = [],
}) {
    const fileInputRef = useRef(null)

    const [inputMode, setInputMode] = useState('upload')
    const [selectedFile, setSelectedFile] = useState(null)
    const [screenplayText, setScreenplayText] = useState('')
    const [analyzedScenes, setAnalyzedScenes] = useState([])
    const [selectedScenes, setSelectedScenes] = useState([])
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState('')
    const [step, setStep] = useState('input')

    const handleFileChange = (event) => {
        const file = event.target.files?.[0]

        if (!file) return

        const allowedExtensions = ['pdf', 'docx', 'txt']
        const extension = file.name.split('.').pop().toLowerCase()

        if (!allowedExtensions.includes(extension)) {
            setError('Please upload a PDF, DOCX or TXT file.')
            return
        }

        if (file.size > 15 * 1024 * 1024) {
            setError('File size must be 15 MB or less.')
            return
        }

        setSelectedFile(file)
        setError('')
        setScreenplayText('')
    }

    const handleAnalyze = async () => {
        setError('')
        setLoading(true)

        try {
            let extractedText = screenplayText.trim()

            // Step 1: Extract text from the uploaded document.
            if (inputMode === 'upload') {
                if (!selectedFile) {
                    throw new Error('Please select a screenplay file first.')
                }

                const formData = new FormData()
                formData.append('file', selectedFile)

                const extractionResponse = await fetch(
                    `${API_BASE_URL}/api/extract-text`,
                    {
                        method: 'POST',
                        body: formData,
                    }
                )

                const extractionData = await extractionResponse.json()

                if (!extractionResponse.ok) {
                    throw new Error(
                        extractionData.detail || 'Unable to extract screenplay text.'
                    )
                }

                extractedText = extractionData.extracted_text || ''
            }

            if (!extractedText) {
                throw new Error('Please enter screenplay text or upload a file.')
            }

            // Step 2: Send extracted text to Groq for scene analysis.
            const analysisResponse = await fetch(
                `${API_BASE_URL}/api/analyze-screenplay`,
                {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                    },
                    body: JSON.stringify({
                        screenplay_text: extractedText,
                    }),
                }
            )

            const analysisData = await analysisResponse.json()

            if (!analysisResponse.ok) {
                throw new Error(
                    analysisData.detail || 'AI scene analysis failed.'
                )
            }

            const scenes = (analysisData.scenes || []).map((scene, index) => ({
                ...scene,
                _reviewId: `${Date.now()}-${index}`,
                characters: Array.isArray(scene.characters)
                    ? scene.characters
                    : [],
            }))

            if (scenes.length === 0) {
                throw new Error('No scenes were identified. Try another screenplay.')
            }

            setAnalyzedScenes(scenes)
            setSelectedScenes(scenes.map((scene) => scene._reviewId))
            setStep('review')
        } catch (err) {
            setError(err.message || 'Something went wrong. Please try again.')
        } finally {
            setLoading(false)
        }
    }

    const updateScene = (reviewId, field, value) => {
        setAnalyzedScenes((previousScenes) =>
            previousScenes.map((scene) =>
                scene._reviewId === reviewId
                    ? { ...scene, [field]: value }
                    : scene
            )
        )
    }

    const toggleScene = (reviewId) => {
        setSelectedScenes((previousSelected) =>
            previousSelected.includes(reviewId)
                ? previousSelected.filter((id) => id !== reviewId)
                : [...previousSelected, reviewId]
        )
    }

    const toggleAllScenes = () => {
        if (selectedScenes.length === analyzedScenes.length) {
            setSelectedScenes([])
        } else {
            setSelectedScenes(
                analyzedScenes.map((scene) => scene._reviewId)
            )
        }
    }

    const handleImport = () => {
        const scenesToImport = analyzedScenes
            .filter((scene) => selectedScenes.includes(scene._reviewId))
            .map(({ _reviewId, ...scene }) => ({
                ...scene,
                characters: Array.isArray(scene.characters)
                    ? scene.characters
                    : [],
            }))

        if (scenesToImport.length === 0) {
            setError('Please select at least one scene to import.')
            return
        }

        if (
            scenesToImport.some(
                (scene) => !scene.scene_number?.trim() || !scene.description?.trim()
            )
        ) {
            setError(
                'Please provide a scene number and description for every selected scene.'
            )
            return
        }

        if (onImport) {
            onImport(scenesToImport)
        }
    }

    const handleClose = () => {
        if (onClose) onClose()
    }

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white shadow-xl">

                {/* Header */}
                <div className="flex items-center justify-between border-b border-stone-200 p-5">
                    <div>
                        <div className="flex items-center gap-2">
                            <Sparkles size={20} className="text-[#D97745]" />
                            <h2 className="text-lg font-bold">AI Scene Import</h2>
                        </div>

                        <p className="mt-1 text-xs text-stone-500">
                            Extract, review and import screenplay scenes.
                        </p>
                    </div>

                    <button
                        type="button"
                        onClick={handleClose}
                        className="rounded-lg p-2 text-stone-500 hover:bg-stone-100"
                        aria-label="Close importer"
                    >
                        <X size={20} />
                    </button>
                </div>

                <div className="space-y-5 p-5">

                    {/* INPUT STEP */}
                    {step === 'input' && (
                        <>
                            <div className="flex gap-2 rounded-lg bg-stone-100 p-1">
                                <button
                                    type="button"
                                    onClick={() => {
                                        setInputMode('upload')
                                        setError('')
                                    }}
                                    className={`flex-1 rounded-md px-3 py-2 text-sm ${inputMode === 'upload'
                                            ? 'bg-white font-semibold shadow-sm'
                                            : 'text-stone-500'
                                        }`}
                                >
                                    Upload file
                                </button>

                                <button
                                    type="button"
                                    onClick={() => {
                                        setInputMode('paste')
                                        setError('')
                                    }}
                                    className={`flex-1 rounded-md px-3 py-2 text-sm ${inputMode === 'paste'
                                            ? 'bg-white font-semibold shadow-sm'
                                            : 'text-stone-500'
                                        }`}
                                >
                                    Paste text
                                </button>
                            </div>

                            {inputMode === 'upload' ? (
                                <div>
                                    <input
                                        ref={fileInputRef}
                                        type="file"
                                        accept=".pdf,.docx,.txt"
                                        onChange={handleFileChange}
                                        className="hidden"
                                    />

                                    <button
                                        type="button"
                                        onClick={() => fileInputRef.current?.click()}
                                        className="flex w-full flex-col items-center justify-center rounded-xl border-2 border-dashed border-stone-300 bg-stone-50 px-4 py-10 text-center hover:border-[#D97745]"
                                    >
                                        <Upload size={30} className="mb-3 text-[#D97745]" />

                                        <span className="text-sm font-semibold">
                                            Choose screenplay file
                                        </span>

                                        <span className="mt-1 text-xs text-stone-500">
                                            PDF, DOCX or TXT · Maximum 15 MB
                                        </span>
                                    </button>

                                    {selectedFile && (
                                        <div className="mt-3 flex items-center gap-3 rounded-lg border border-stone-200 p-3">
                                            <FileText className="text-[#D97745]" size={20} />

                                            <span className="flex-1 truncate text-sm">
                                                {selectedFile.name}
                                            </span>

                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setSelectedFile(null)
                                                    if (fileInputRef.current) {
                                                        fileInputRef.current.value = ''
                                                    }
                                                }}
                                                aria-label="Remove selected file"
                                            >
                                                <X size={17} className="text-stone-500" />
                                            </button>
                                        </div>
                                    )}
                                </div>
                            ) : (
                                <div>
                                    <label className="mb-2 block text-sm font-medium">
                                        Paste screenplay
                                    </label>

                                    <textarea
                                        value={screenplayText}
                                        onChange={(event) =>
                                            setScreenplayText(event.target.value)
                                        }
                                        placeholder={'1. INT. HOUSE - DAY\n\nJOHN enters the room...'}
                                        rows={12}
                                        className="w-full rounded-xl border border-stone-200 p-4 text-sm outline-none focus:border-[#D97745]"
                                    />

                                    <p className="mt-1 text-right text-xs text-stone-400">
                                        {screenplayText.length.toLocaleString()} characters
                                    </p>
                                </div>
                            )}

                            <div className="rounded-lg bg-orange-50 p-3 text-xs leading-relaxed text-stone-600">
                                AI identifies scene details, locations, characters and
                                descriptions. You will review everything before importing.
                                Shooting times and cast call times will not be generated.
                            </div>

                            {error && (
                                <p
                                    role="alert"
                                    className="rounded-lg bg-red-50 p-3 text-sm text-red-700"
                                >
                                    {error}
                                </p>
                            )}

                            <button
                                type="button"
                                onClick={handleAnalyze}
                                disabled={loading}
                                className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#292724] px-4 py-3 text-sm font-semibold text-white hover:bg-stone-700 disabled:cursor-not-allowed disabled:opacity-60"
                            >
                                {loading ? (
                                    <>
                                        <Loader2 size={17} className="animate-spin" />
                                        Analyzing screenplay...
                                    </>
                                ) : (
                                    <>
                                        <Sparkles size={17} />
                                        Extract scenes with AI
                                    </>
                                )}
                            </button>
                        </>
                    )}

                    {/* REVIEW STEP */}
                    {step === 'review' && (
                        <div className="space-y-4">

                            <div className="rounded-lg bg-green-50 p-3 text-sm text-green-800">
                                Successfully identified {analyzedScenes.length} scenes.
                                Review and edit them before importing.
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <p className="text-sm font-semibold text-stone-800">
                                    Select scenes to import
                                </p>

                                <button
                                    type="button"
                                    onClick={toggleAllScenes}
                                    className="text-xs font-semibold text-[#D97745]"
                                >
                                    {selectedScenes.length === analyzedScenes.length
                                        ? 'Deselect all'
                                        : 'Select all'}
                                </button>
                            </div>

                            {analyzedScenes.map((scene, index) => (
                                <div
                                    key={scene._reviewId}

                                    className={`rounded-xl border p-4 ${selectedScenes.includes(scene._reviewId)
                                            ? 'border-[#D97745] bg-orange-50/30'
                                            : 'border-stone-200'
                                        }`}
                                >
                                    {(() => {
                                        const duplicate = findPossibleDuplicate(scene, existingScenes)

                                        if (!duplicate) return null

                                        return (
                                            <div className="mb-3 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-800">
                                                <div className="flex items-center gap-2 font-semibold">
                                                    <AlertTriangle size={16} />
                                                    Possible duplicate detected
                                                </div>

                                                <p className="mt-1 text-xs">
                                                    This scene may already exist as Scene {duplicate.number || 'in this shooting day'}.
                                                    You can deselect it to skip, or keep it selected to import it anyway.
                                                </p>
                                            </div>
                                        )
                                    })()}
                                    <div className="mb-4 flex items-center gap-3">
                                        <input
                                            type="checkbox"
                                            checked={selectedScenes.includes(scene._reviewId)}
                                            onChange={() => toggleScene(scene._reviewId)}
                                            className="h-4 w-4 accent-[#D97745]"
                                            aria-label={`Select scene ${scene.scene_number || index + 1}`}
                                        />

                                        <p className="flex-1 font-semibold text-stone-800">
                                            Scene {scene.scene_number || index + 1}
                                        </p>

                                        {selectedScenes.includes(scene._reviewId) && (
                                            <span className="text-xs text-[#D97745]">
                                                Selected
                                            </span>
                                        )}
                                    </div>

                                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">

                                        <div>
                                            <label className="mb-1 block text-xs font-medium text-stone-500">
                                                Scene number
                                            </label>
                                            <input
                                                value={scene.scene_number || ''}
                                                onChange={(event) =>
                                                    updateScene(
                                                        scene._reviewId,
                                                        'scene_number',
                                                        event.target.value
                                                    )
                                                }
                                                className="w-full rounded-lg border border-stone-200 p-2 text-sm outline-none focus:border-[#D97745]"
                                            />
                                        </div>

                                        <div>
                                            <label className="mb-1 block text-xs font-medium text-stone-500">
                                                INT / EXT
                                            </label>
                                            <input
                                                value={scene.interior_exterior || ''}
                                                onChange={(event) =>
                                                    updateScene(
                                                        scene._reviewId,
                                                        'interior_exterior',
                                                        event.target.value
                                                    )
                                                }
                                                placeholder="INT / EXT"
                                                className="w-full rounded-lg border border-stone-200 p-2 text-sm outline-none focus:border-[#D97745]"
                                            />
                                        </div>

                                        <div>
                                            <label className="mb-1 block text-xs font-medium text-stone-500">
                                                Location
                                            </label>
                                            <input
                                                value={scene.location || ''}
                                                onChange={(event) =>
                                                    updateScene(
                                                        scene._reviewId,
                                                        'location',
                                                        event.target.value
                                                    )
                                                }
                                                className="w-full rounded-lg border border-stone-200 p-2 text-sm outline-none focus:border-[#D97745]"
                                            />
                                        </div>

                                        <div>
                                            <label className="mb-1 block text-xs font-medium text-stone-500">
                                                Time of day (story)
                                            </label>
                                            <input
                                                value={scene.time_of_day || ''}
                                                onChange={(event) =>
                                                    updateScene(
                                                        scene._reviewId,
                                                        'time_of_day',
                                                        event.target.value
                                                    )
                                                }
                                                placeholder="DAY / NIGHT"
                                                className="w-full rounded-lg border border-stone-200 p-2 text-sm outline-none focus:border-[#D97745]"
                                            />
                                        </div>
                                    </div>

                                    <div className="mt-3">
                                        <label className="mb-1 block text-xs font-medium text-stone-500">
                                            Scene heading
                                        </label>
                                        <input
                                            value={scene.heading || ''}
                                            onChange={(event) =>
                                                updateScene(
                                                    scene._reviewId,
                                                    'heading',
                                                    event.target.value
                                                )
                                            }
                                            className="w-full rounded-lg border border-stone-200 p-2 text-sm outline-none focus:border-[#D97745]"
                                        />
                                    </div>

                                    <div className="mt-3">
                                        <label className="mb-1 block text-xs font-medium text-stone-500">
                                            Characters (separate names with commas)
                                        </label>
                                        <input
                                            value={(scene.characters || []).join(', ')}
                                            onChange={(event) =>
                                                updateScene(
                                                    scene._reviewId,
                                                    'characters',
                                                    event.target.value
                                                        .split(',')
                                                        .map((name) => name.trim())
                                                        .filter(Boolean)
                                                )
                                            }
                                            className="w-full rounded-lg border border-stone-200 p-2 text-sm outline-none focus:border-[#D97745]"
                                        />
                                    </div>

                                    <div className="mt-3">
                                        <label className="mb-1 block text-xs font-medium text-stone-500">
                                            Description
                                        </label>
                                        <textarea
                                            value={scene.description || ''}
                                            onChange={(event) =>
                                                updateScene(
                                                    scene._reviewId,
                                                    'description',
                                                    event.target.value
                                                )
                                            }
                                            rows={3}
                                            className="w-full rounded-lg border border-stone-200 p-2 text-sm outline-none focus:border-[#D97745]"
                                        />
                                    </div>

                                    <div className="mt-3">
                                        <label className="mb-1 block text-xs font-medium text-stone-500">
                                            Production notes
                                        </label>
                                        <textarea
                                            value={scene.notes || ''}
                                            onChange={(event) =>
                                                updateScene(
                                                    scene._reviewId,
                                                    'notes',
                                                    event.target.value
                                                )
                                            }
                                            rows={2}
                                            placeholder="Optional notes..."
                                            className="w-full rounded-lg border border-stone-200 p-2 text-sm outline-none focus:border-[#D97745]"
                                        />
                                    </div>
                                </div>
                            ))}

                            {error && (
                                <p
                                    role="alert"
                                    className="rounded-lg bg-red-50 p-3 text-sm text-red-700"
                                >
                                    {error}
                                </p>
                            )}

                            <p className="text-xs text-stone-500">
                                {selectedScenes.length} of {analyzedScenes.length} scenes
                                selected. Shooting times and cast assignments will remain
                                empty for you to complete later.
                            </p>

                            <div className="flex flex-col gap-2 sm:flex-row">
                                <button
                                    type="button"
                                    onClick={() => {
                                        setStep('input')
                                        setError('')
                                    }}
                                    className="flex flex-1 items-center justify-center gap-2 rounded-lg border border-stone-300 px-4 py-3 text-sm font-medium hover:bg-stone-50"
                                >
                                    <ArrowLeft size={16} />
                                    Back
                                </button>

                                <button
                                    type="button"
                                    onClick={handleImport}
                                    disabled={selectedScenes.length === 0}
                                    className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-[#D97745] px-4 py-3 text-sm font-semibold text-white hover:bg-[#c56839] disabled:cursor-not-allowed disabled:opacity-50"
                                >
                                    <Check size={17} />
                                    Import {selectedScenes.length} selected scenes
                                </button>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    )
}

export default ScreenplayImporter
