import { supabase } from '@/lib/supabase'

export const defaultCertificateTemplate = {
	organization: '',
	subtitle: '',
	title: 'CERTIFICATE',
	subtitleLine: 'OF APPRECIATION',
	intro: 'This certificate is given to:',
	body: 'In recognition of your active participation and valuable contribution to the activity.',
	footer: 'Given on {event_date} at {venue}.',
	signatoryName: '',
	signatoryTitle: '',
	accentColor: '#174779',
	leftLogo: '/computer-society-logo.png',
	rightLogo: '/sti-alabang-logo.png',
}

function sessionToken() {
	return localStorage.getItem('attendance_session_token')
}

export async function getCertificateTemplate() {
	const token = sessionToken()
	if (!token) return { data: null, error: 'No active session. Please log in again.' }

	try {
		const { data, error } = await supabase.rpc('get_certificate_template', {
			p_session_token: token,
		})
		if (error) {
			console.error('get_certificate_template RPC error:', error)
			return { data: null, error: error.message || 'Failed to load the certificate design' }
		}
		return { data: data || null, error: null }
	} catch (error) {
		console.error('get_certificate_template exception:', error)
		return { data: null, error: error?.message || 'Failed to load the certificate design' }
	}
}

export async function saveCertificateTemplate(template) {
	const token = sessionToken()
	if (!token) return { error: 'No active session. Please log in again.' }

	try {
		const { error } = await supabase.rpc('save_certificate_template', {
			p_session_token: token,
			p_config: template,
		})
		if (error) {
			console.error('save_certificate_template RPC error:', error)
			return { error: error.message || 'Failed to save the certificate design' }
		}
		return { error: null }
	} catch (error) {
		console.error('save_certificate_template exception:', error)
		return { error: error?.message || 'Failed to save the certificate design' }
	}
}
