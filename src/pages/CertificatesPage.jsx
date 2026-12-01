import { useEffect, useMemo, useRef, useState } from 'react'
import { Award, Download, ImagePlus, LoaderCircle, RotateCcw, Save, Upload, X } from 'lucide-react'
import { Toaster, toast } from 'react-hot-toast'
import MainLayout from '@/components/layout/MainLayout'
import CertificateViewer from '@/components/certificates/CertificateViewer'
import { getEvents } from '@/services/eventService'
import { getStudents } from '@/services/studentService'
import { defaultCertificateTemplate, getCertificateTemplate, saveCertificateTemplate } from '@/services/certificateService'
import { exportCertificatePdf } from '@/services/certificatePdfService'
import { useAuth } from '@/context/AuthContext'

const textFields = [
	{ key: 'title', label: 'Main heading', placeholder: 'e.g. CERTIFICATE' },
	{ key: 'subtitleLine', label: 'Subtitle line', placeholder: 'e.g. OF APPRECIATION' },
	{ key: 'intro', label: 'Recipient introduction', placeholder: 'Text above the recipient name' },
	{ key: 'body', label: 'Recognition statement', multiline: true, placeholder: 'Recognition message' },
	{ key: 'footer', label: 'Date and venue line', multiline: true, placeholder: 'e.g. Given on {event_date} at {venue}.' },
]

const mergeTemplate = (saved) => ({
	...defaultCertificateTemplate,
	...(saved || {}),
	leftLogo: saved?.leftLogo || defaultCertificateTemplate.leftLogo,
	rightLogo: saved?.rightLogo || defaultCertificateTemplate.rightLogo,
})

function formatEventDate(date) {
	if (!date) return ''
	const parsed = new Date(`${date}T12:00:00`)
	return Number.isNaN(parsed.getTime())
		? date
		: new Intl.DateTimeFormat('en-PH', { timeZone: 'Asia/Manila', dateStyle: 'long' }).format(parsed)
}

function studentName(student) {
	if (!student) return 'Sample Student'
	return [student.first_name, student.middle_initial, student.last_name].filter(Boolean).join(' ')
}

function CertificateField({ field, value, onChange, disabled }) {
	const commonProps = {
		id: field.key,
		value: value || '',
		onChange: (event) => onChange(field.key, event.target.value),
		placeholder: field.placeholder,
		maxLength: 300,
		disabled,
		className: 'field',
	}

	return (
		<label htmlFor={field.key} className={field.multiline ? 'sm:col-span-2' : ''}>
			<span className="field-label">{field.label}</span>
			{field.multiline
				? <textarea {...commonProps} rows={2} className="field min-h-20 resize-y" />
				: <input {...commonProps} />}
		</label>
	)
}

async function readLogo(file) {
	if (!file) return null
	if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
		throw new Error('Choose a PNG, JPG, or WebP image.')
	}
	if (file.size > 350 * 1024) {
		throw new Error('Each logo must be 350 KB or smaller.')
	}

	return new Promise((resolve, reject) => {
		const reader = new FileReader()
		reader.onload = () => resolve(reader.result)
		reader.onerror = () => reject(new Error('Unable to read this image. Please try another file.'))
		reader.readAsDataURL(file)
	})
}

export default function CertificatesPage() {
	const { isSuperAdmin } = useAuth()
	const certificateRef = useRef(null)
	const [template, setTemplate] = useState(defaultCertificateTemplate)
	const [events, setEvents] = useState([])
	const [students, setStudents] = useState([])
	const [selectedEventId, setSelectedEventId] = useState('')
	const [selectedStudentId, setSelectedStudentId] = useState('')
	const [isLoadingTemplate, setIsLoadingTemplate] = useState(true)
	const [isLoadingEvents, setIsLoadingEvents] = useState(true)
	const [isLoadingStudents, setIsLoadingStudents] = useState(false)
	const [isSaving, setIsSaving] = useState(false)
	const [isDownloading, setIsDownloading] = useState(false)
	const [templateError, setTemplateError] = useState('')

	useEffect(() => {
		let isMounted = true

		async function loadTemplate() {
			const result = await getCertificateTemplate()
			if (!isMounted) return
			setIsLoadingTemplate(false)
			if (result.error) {
				setTemplateError(result.error)
				return
			}
			setTemplate(mergeTemplate(result.data))
		}

		async function loadEvents() {
			const result = await getEvents()
			if (!isMounted) return
			setIsLoadingEvents(false)
			if (result.error) {
				toast.error(`Could not load events: ${result.error}`)
				return
			}
			const nextEvents = result.data || []
			setEvents(nextEvents)
			if (nextEvents.length) setSelectedEventId(String(nextEvents[0].id))
		}

		loadTemplate()
		loadEvents()
		return () => { isMounted = false }
	}, [])

	useEffect(() => {
		let isMounted = true

		async function loadEventStudents() {
			if (!selectedEventId) {
				setStudents([])
				setSelectedStudentId('')
				return
			}
			setIsLoadingStudents(true)
			setSelectedStudentId('')
			const result = await getStudents(selectedEventId)
			if (!isMounted) return
			setIsLoadingStudents(false)
			if (result.error) {
				setStudents([])
				toast.error(`Could not load students: ${result.error}`)
				return
			}
			const nextStudents = result.data || []
			setStudents(nextStudents)
			setSelectedStudentId(nextStudents[0]?.id ? String(nextStudents[0].id) : '')
		}

		loadEventStudents()
		return () => { isMounted = false }
	}, [selectedEventId])

	const selectedEvent = useMemo(
		() => events.find((event) => String(event.id) === selectedEventId) || null,
		[events, selectedEventId],
	)
	const selectedStudent = useMemo(
		() => students.find((student) => String(student.id) === selectedStudentId) || null,
		[students, selectedStudentId],
	)
	const recipientName = studentName(selectedStudent)
	const certificateValues = {
		student_name: selectedStudent ? recipientName : '',
		event_name: selectedEvent?.title || '',
		event_date: formatEventDate(selectedEvent?.event_date) || 'September 24th, 2026',
		venue: selectedEvent?.location || 'comlab1',
		course: selectedStudent?.course || '',
		student_id: selectedStudent?.student_id || '',
		organizers: selectedEvent?.organizers || '',
	}

	function updateTemplateField(field, value) {
		setTemplate((current) => ({ ...current, [field]: value }))
	}

	async function handleLogoUpload(field, file) {
		try {
			const logo = await readLogo(file)
			if (logo) updateTemplateField(field, logo)
		} catch (error) {
			toast.error(error.message)
		}
	}

	async function handleSave(event) {
		event.preventDefault()
		setIsSaving(true)
		const result = await saveCertificateTemplate(template)
		setIsSaving(false)
		if (result.error) {
			toast.error(`Could not save certificate design: ${result.error}`)
			return
		}
		setTemplateError('')
		toast.success('Certificate design saved for your team.')
	}

	async function handleDownload() {
		if (!selectedStudent) {
			toast.error('Choose an event and student before downloading a certificate.')
			return
		}

		setIsDownloading(true)
		try {
			const safeName = recipientName.trim().replace(/[^\p{L}\p{N}-]+/gu, '-').replace(/^-|-$/g, '') || 'student'
			await exportCertificatePdf(certificateRef.current, `certificate-${safeName}.pdf`)
		} catch (error) {
			console.error('Certificate PDF export failed:', error)
			toast.error(`Could not create the PDF: ${error?.message || 'Please try again.'}`)
		} finally {
			setIsDownloading(false)
		}
	}

	return (
		<MainLayout>
			<Toaster position="top-right" />
			<main className="mx-auto max-w-7xl px-5 py-8 lg:px-10 lg:py-10">
				<div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
					<div>
						<p className="text-xs font-semibold uppercase tracking-[0.16em] text-blue-600">Design and issue</p>
						<h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950">Certificate studio</h1>
						<p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">Personalize your certificate, preview it with event and student details, then download a print-ready PDF.</p>
					</div>
					<div className="flex items-center gap-2 self-start rounded-full border border-blue-100 bg-blue-50 px-3 py-1.5 text-xs font-medium text-blue-700 sm:self-auto">
						<Award size={15} /> A4 landscape
					</div>
				</div>

				{templateError && (
					<div role="alert" className="mb-6 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-900">
						Could not load the shared certificate design: {templateError} Apply <code className="rounded bg-amber-100 px-1">supabase/migrations/010_certificate_templates.sql</code> in the Supabase SQL Editor to enable shared certificate designs.
					</div>
				)}

				<div className="grid items-start gap-6 xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
					<section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
						<div className="border-b border-slate-100 px-5 py-4 sm:px-6">
							<h2 className="font-semibold text-slate-950">Certificate design</h2>
							<p className="mt-1 text-sm text-slate-500">{isSuperAdmin ? 'Changes are shared with your team when saved.' : 'Contact a super admin to change the shared design.'}</p>
						</div>
						<form onSubmit={handleSave} className="space-y-6 p-5 sm:p-6">
							<fieldset disabled={!isSuperAdmin || isLoadingTemplate} className="space-y-5 disabled:opacity-75">
								<div>
									<p className="mb-3 text-sm font-semibold text-slate-800">Branding and copy</p>
									<div className="grid gap-4 sm:grid-cols-2">
										{textFields.map((field) => (
											<CertificateField key={field.key} field={field} value={template[field.key]} onChange={updateTemplateField} disabled={!isSuperAdmin || isLoadingTemplate} />
										))}
									</div>
								</div>

								<div className="grid gap-4 sm:grid-cols-2">
									<div>
										<span className="field-label">Accent color</span>
										<div className="flex items-center gap-3 rounded-lg border border-slate-300 bg-white px-3 py-2">
											<input aria-label="Certificate accent color" type="color" value={template.accentColor} onChange={(event) => updateTemplateField('accentColor', event.target.value)} className="h-8 w-10 cursor-pointer border-0 bg-transparent p-0" />
											<span className="font-mono text-sm text-slate-600">{template.accentColor}</span>
										</div>
									</div>
								</div>

								<div>
									<div className="mb-2 flex items-center justify-between gap-3">
										<span className="field-label mb-0">Logos</span>
										<span className="text-xs text-slate-400">PNG, JPG, WebP · max 350 KB each</span>
									</div>
									<div className="grid gap-3 sm:grid-cols-2">
										{[
											{ key: 'leftLogo', label: 'Left logo (Computer Society)' },
											{ key: 'rightLogo', label: 'Right logo (STI Alabang)' },
										].map(({ key, label }) => (
											<div key={key} className="flex min-w-0 items-center gap-3 rounded-xl border border-slate-200 p-3">
												<div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-slate-50">
													{template[key] ? <img src={template[key]} alt="" className="h-full w-full object-contain" /> : <ImagePlus size={20} className="text-slate-400" />}
												</div>
												<div className="min-w-0 flex-1">
													<p className="truncate text-sm font-medium text-slate-700">{label}</p>
													<div className="mt-1 flex items-center gap-2">
														<label className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-blue-700 hover:text-blue-800">
															<Upload size={13} /> Upload
															<input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(event) => { handleLogoUpload(key, event.target.files?.[0]); event.target.value = '' }} />
														</label>
														{template[key] && <button type="button" onClick={() => updateTemplateField(key, '')} className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-red-600"><X size={13} /> Remove</button>}
													</div>
												</div>
											</div>
										))}
									</div>
								</div>
							</fieldset>

								<div className="rounded-xl border border-slate-100 bg-slate-50 p-4">
									<p className="text-xs font-semibold uppercase tracking-wide text-slate-600">Dynamic fields</p>
									<p className="mt-1 text-xs leading-5 text-slate-500">Use these placeholders in the recognition statement and date/venue line:</p>
									<div className="mt-2 flex flex-wrap gap-1.5">
										{['{student_name}', '{event_name}', '{event_date}', '{venue}', '{course}', '{student_id}', '{organizers}'].map((token) => <code key={token} className="rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] text-slate-600">{token}</code>)}
									</div>
									<p className="mt-2 text-xs text-slate-500">Upload logos: left = Computer Society, right = STI Alabang (or as needed). Use the reference in <code className="rounded bg-white px-1">/certificate-reference.png</code>.</p>
								</div>

							{isSuperAdmin && (
								<div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:justify-between">
									<button type="button" onClick={() => setTemplate(defaultCertificateTemplate)} disabled={isLoadingTemplate || isSaving} className="button-secondary inline-flex items-center justify-center gap-2"><RotateCcw size={15} />Reset design</button>
									<button type="submit" disabled={isLoadingTemplate || isSaving} className="button-primary inline-flex items-center justify-center gap-2">
										{isSaving ? <LoaderCircle size={16} className="animate-spin" /> : <Save size={16} />}
										{isSaving ? 'Saving...' : 'Save shared design'}
									</button>
								</div>
							)}
						</form>
					</section>

					<section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
						<div className="flex flex-col justify-between gap-4 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:px-6">
							<div>
								<h2 className="font-semibold text-slate-950">Live preview</h2>
								<p className="mt-1 text-sm text-slate-500">{selectedStudent ? `Preview for ${recipientName}` : 'Sample recipient — choose a student to download'}</p>
							</div>
							<button type="button" onClick={handleDownload} disabled={!selectedStudent || isDownloading || isLoadingStudents} className="button-primary inline-flex items-center justify-center gap-2">
								{isDownloading ? <LoaderCircle size={16} className="animate-spin" /> : <Download size={16} />}
								{isDownloading ? 'Preparing PDF...' : 'Download PDF'}
							</button>
						</div>

						<div className="space-y-4 p-4 sm:p-6">
							<div className="grid gap-3 sm:grid-cols-2">
								<label>
									<span className="field-label">Event</span>
									<select className="field" value={selectedEventId} onChange={(event) => setSelectedEventId(event.target.value)} disabled={isLoadingEvents || !events.length}>
										{!events.length && <option value="">{isLoadingEvents ? 'Loading events...' : 'No events available'}</option>}
										{events.map((event) => <option key={event.id} value={event.id}>{event.title}</option>)}
									</select>
								</label>
								<label>
									<span className="field-label">Student</span>
									<select className="field" value={selectedStudentId} onChange={(event) => setSelectedStudentId(event.target.value)} disabled={!selectedEventId || isLoadingStudents || !students.length}>
										{!students.length && <option value="">{isLoadingStudents ? 'Loading students...' : 'No students assigned'}</option>}
										{students.map((student) => <option key={student.id} value={student.id}>{studentName(student)} · {student.student_id}</option>)}
									</select>
								</label>
							</div>
							<div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-100 p-2 sm:p-4">
								<CertificateViewer
									certificateRef={certificateRef}
									template={template}
									studentName={recipientName || 'Gabriel F Logmao'}
									values={certificateValues}
								/>
							</div>
							<p className="text-xs leading-5 text-slate-500">The PDF is sized to A4 landscape. Update the wording and logos on the left; changes appear in the preview right away.</p>
						</div>
					</section>
				</div>
			</main>
		</MainLayout>
	)
}
