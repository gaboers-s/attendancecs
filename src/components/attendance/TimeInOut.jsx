import emailjs from '@emailjs/browser'
import { useState } from 'react'
import { Clock3, LoaderCircle, LogIn, LogOut } from 'lucide-react'
import { toast } from 'react-hot-toast'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { supabase } from '@/lib/supabase'
import { timeInStudent, timeOutStudent } from '@/services/attendanceService'
import { buildCertificateEmailPayload, buildStudentEmail, getCachedEmailConfig, loadEmailConfig } from '@/services/emailConfigService'
import { getCertificateTemplate, defaultCertificateTemplate } from '@/services/certificateService'
import { generateCertificatePdfBlob } from '@/services/certificatePdfService'
import CertificateViewer from '@/components/certificates/CertificateViewer'

export default function TimeInOut({ student, eventId, event, onChanged }) {
	const [pendingAction, setPendingAction] = useState(null)
	const isTimedIn = Boolean(student.time_in)
	const isTimedOut = Boolean(student.time_out)
	const isBusy = pendingAction !== null

	const buildCertificateAttachment = async () => {
		const templateResult = await getCertificateTemplate()
		const template = { ...defaultCertificateTemplate, ...(templateResult.data || {}) }
		const fullName = [student?.first_name, student?.middle_initial, student?.last_name].filter(Boolean).join(' ').replace(/\s+/g, ' ').trim() || student?.student_code || 'Student'
		const eventInfo = event || {}
		const certificateValues = {
			student_name: fullName,
			event_name: eventInfo?.title || 'Club Event',
			event_date: eventInfo?.event_date ? new Intl.DateTimeFormat('en-PH', { timeZone: 'Asia/Manila', dateStyle: 'long' }).format(new Date(`${eventInfo.event_date}T12:00:00`)) : '',
			venue: eventInfo?.location || eventInfo?.venue || '',
			course: student?.course || '',
			student_id: student?.student_code || student?.student_id || '',
			organizers: eventInfo?.organizers || '',
		}

		const container = document.createElement('div')
		container.style.position = 'fixed'
		container.style.left = '-10000px'
		container.style.top = '0'
		container.style.width = '2000px'
		container.style.zIndex = '-1'
		document.body.appendChild(container)
		const root = createRoot(container)

		try {
			flushSync(() => {
				root.render(<CertificateViewer template={template} studentName={fullName} values={certificateValues} />)
			})
			await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
			const element = container.firstElementChild
			const blob = await generateCertificatePdfBlob(element)
			const safeName = fullName.replace(/[^\p{L}\p{N}-]+/gu, '-').replace(/^-|-$/g, '') || 'student'
			const fileName = `certificate-${safeName}.pdf`
			return { blob, fileName }
		} finally {
			root.unmount()
			document.body.removeChild(container)
		}
	}

	const sendTimeoutEmail = async () => {
		const loaded = await loadEmailConfig()
		const config = loaded.data || getCachedEmailConfig()
		if (loaded.error) console.warn('EmailJS config load failed, using cached config:', loaded.error)
		if (!config.enabled || !config.serviceId || !config.templateId || !config.publicKey) {
			return { sent: false, reason: 'not-configured' }
		}

		const studentEmail = buildStudentEmail(student)
		if (!studentEmail) {
			console.warn('Timeout email skipped: no student email could be derived for', student)
			return { sent: false, reason: 'no-email' }
		}

		try {
			const eventDetails = event || {
				title: 'Club Event',
				location: 'Club Venue',
				event_date: new Date().toISOString(),
				starts_at: new Date().toISOString(),
			}
			let certificate
			try {
				certificate = await buildCertificateAttachment()
			} catch (error) {
				console.error('Certificate generation for timeout email failed:', error)
				certificate = null
			}

			let certificateUrl = ''
			if (certificate?.blob) {
				const path = `certificates/${eventDetails.id || eventId || 'event'}/${student.student_id || student.student_code || 'student'}-${Date.now()}.pdf`
				const { error: uploadError } = await supabase.storage.from('certificates').upload(path, certificate.blob, {
					contentType: 'application/pdf',
					upsert: true,
				})
				if (uploadError) {
					console.error('Certificate upload failed:', uploadError)
				} else {
					const { data } = supabase.storage.from('certificates').getPublicUrl(path)
					certificateUrl = data?.publicUrl || ''
					console.info('Certificate uploaded for timeout email:', certificateUrl)
				}
			}

			const payload = buildCertificateEmailPayload(student, eventDetails, certificateUrl, certificate?.fileName, config)
			payload.to_email = studentEmail
			console.info('Sending timeout email payload keys:', Object.keys(payload), 'certificate_url:', payload.certificate_url)
			await emailjs.send(config.serviceId, config.templateId, payload, { publicKey: config.publicKey })
			return { sent: true, hasCertificate: Boolean(certificateUrl) }
		} catch (error) {
			console.error('EmailJS timeout email failed:', error)
			return { sent: false, reason: 'send-failed' }
		}
	}

	const updateAttendance = async (action) => {
		if (isBusy) return
		setPendingAction(action)
		try {
			const result = action === 'in'
				? await timeInStudent(student.student_id, eventId)
				: await timeOutStudent(student.student_id, eventId)
			if (result.error) {
				toast.error(result.error)
				return
			}
			if (action === 'out') {
				const emailResult = await sendTimeoutEmail()
				if (emailResult.sent) {
					toast.success(emailResult.hasCertificate ? 'Student timed out and certificate email sent.' : 'Student timed out and email sent (certificate link unavailable).')
				} else {
					if (emailResult.reason === 'not-configured') {
						toast('Student timed out. EmailJS is not configured, so no email was sent.', { icon: '⚠️' })
					} else if (emailResult.reason === 'no-email') {
						toast('Student timed out, but no student email address was available.', { icon: '⚠️' })
					} else {
						toast.error('Student timed out, but the email could not be sent.')
					}
				}
				onChanged()
				return
			}
			toast.success('Student timed in')
			onChanged()
		} finally {
			setPendingAction(null)
		}
	}

	return (
		<div className="flex items-center gap-2">
			<button type="button" disabled={isTimedIn || isBusy} onClick={() => updateAttendance('in')} title="Time in student" className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400">
				{pendingAction === 'in' ? <LoaderCircle size={14} className="animate-spin" /> : <LogIn size={14} />} {pendingAction === 'in' ? 'Timing in...' : 'Time in'}
			</button>
			<button type="button" disabled={!isTimedIn || isTimedOut || isBusy} onClick={() => updateAttendance('out')} title="Time out student" className="inline-flex items-center gap-1 rounded-md bg-amber-600 px-2.5 py-1.5 text-xs font-semibold text-white disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400">
				{pendingAction === 'out' ? <LoaderCircle size={14} className="animate-spin" /> : <LogOut size={14} />} {pendingAction === 'out' ? 'Timing out...' : 'Time out'}
			</button>
			<Clock3 size={15} className="text-slate-400" aria-label="Server timestamp" />
		</div>
	)
}
