export const EMAILJS_STORAGE_KEY = 'attendance_emailjs_config_v1'

export const defaultEmailConfig = {
  id: '',
  label: 'Primary account',
  serviceId: '',
  templateId: '',
  publicKey: '',
  departmentName: 'STI Attendance',
  senderName: 'STI Attendance',
  enabled: true,
  profiles: [],
  activeProfileId: '',
}

function getSessionToken() {
  return localStorage.getItem('attendance_session_token')
}

function normalizeProfile(config = {}, fallbackLabel = 'Primary account') {
  const profileId = config.id || config.activeProfileId || `${Date.now()}-${Math.random().toString(16).slice(2)}`
  const label = config.label || config.departmentName || config.senderName || fallbackLabel

  return {
    id: profileId,
    label,
    serviceId: config.serviceId || '',
    templateId: config.templateId || '',
    publicKey: config.publicKey || '',
    departmentName: config.departmentName || config.senderName || 'STI Attendance',
    senderName: config.senderName || config.departmentName || 'STI Attendance',
    enabled: Boolean(config.enabled),
  }
}

function normalizeEmailConfig(parsed) {
  if (Array.isArray(parsed?.profiles)) {
    const profiles = parsed.profiles.map((profile) => normalizeProfile(profile, 'Primary account'))
    const activeProfileId = parsed.activeProfileId || profiles[0]?.id || ''
    const activeProfile = profiles.find((profile) => profile.id === activeProfileId) || profiles[0] || { ...defaultEmailConfig }
    return {
      ...defaultEmailConfig,
      ...activeProfile,
      profiles,
      activeProfileId: activeProfile.id || '',
    }
  }

  if (parsed && typeof parsed === 'object' && (parsed.serviceId || parsed.templateId || parsed.publicKey || parsed.id || parsed.label)) {
    const singleProfile = normalizeProfile(parsed, 'Primary account')
    return {
      ...defaultEmailConfig,
      ...singleProfile,
      profiles: [singleProfile],
      activeProfileId: singleProfile.id,
    }
  }

  return { ...defaultEmailConfig }
}

function cacheEmailConfig(config) {
  const normalized = normalizeEmailConfig(config)
  localStorage.setItem(EMAILJS_STORAGE_KEY, JSON.stringify({
    activeProfileId: normalized.activeProfileId,
    profiles: normalized.profiles,
  }))
  return normalized
}

export function getCachedEmailConfig() {
  try {
    const raw = localStorage.getItem(EMAILJS_STORAGE_KEY)
    if (!raw) return { ...defaultEmailConfig }
    return normalizeEmailConfig(JSON.parse(raw))
  } catch {
    return { ...defaultEmailConfig }
  }
}

// Backward-compatible sync read from local cache.
export function readEmailConfig() {
  return getCachedEmailConfig()
}

export async function loadEmailConfig() {
  const cached = getCachedEmailConfig()
  const sessionToken = getSessionToken()
  if (!sessionToken) return { data: cached, error: null, source: 'cache' }

  const { supabase } = await import('@/lib/supabase')
  const { data, error } = await supabase.rpc('get_emailjs_config', { p_session_token: sessionToken })
  if (error) {
    return { data: cached, error: error.message, source: 'cache' }
  }

  if (data && typeof data === 'object' && (Array.isArray(data.profiles) || data.serviceId || data.templateId || data.publicKey)) {
    return { data: cacheEmailConfig(data), error: null, source: 'remote' }
  }

  return { data: cached, error: null, source: 'cache' }
}

async function persistEmailConfig(payload) {
  const sessionToken = getSessionToken()
  if (!sessionToken) return { error: 'Active session required' }

  const { supabase } = await import('@/lib/supabase')
  const { error } = await supabase.rpc('save_emailjs_config', {
    p_session_token: sessionToken,
    p_config: payload,
  })
  return { error: error?.message || null }
}

export async function saveEmailConfig(config) {
  const current = getCachedEmailConfig()
  const existingProfiles = Array.isArray(current.profiles) && current.profiles.length ? current.profiles : [normalizeProfile(current, 'Primary account')]

  const nextProfile = normalizeProfile({
    ...config,
    id: config?.id || config?.activeProfileId || current.activeProfileId || existingProfiles[0]?.id || `${Date.now()}-${Math.random().toString(16).slice(2)}`,
    label: config?.label || config?.departmentName || config?.senderName || 'Primary account',
  })

  const nextProfiles = existingProfiles.some((profile) => profile.id === nextProfile.id)
    ? existingProfiles.map((profile) => (profile.id === nextProfile.id ? nextProfile : profile))
    : [...existingProfiles, nextProfile]

  const activeProfileId = config?.activeProfileId || nextProfile.id
  const payload = {
    activeProfileId,
    profiles: nextProfiles.map((profile) => ({
      ...profile,
      enabled: profile.id === activeProfileId,
    })),
  }

  const { error } = await persistEmailConfig(payload)
  if (error) return { data: getCachedEmailConfig(), error }

  const normalized = cacheEmailConfig(payload)
  return { data: normalized, error: null }
}

export async function setActiveEmailProfile(profileId) {
  const current = getCachedEmailConfig()
  const profiles = (current.profiles || []).map((profile) => ({
    ...profile,
    enabled: profile.id === profileId,
  }))

  const payload = {
    activeProfileId: profileId,
    profiles,
  }

  const { error } = await persistEmailConfig(payload)
  if (error) return { data: getCachedEmailConfig(), error }

  return { data: cacheEmailConfig(payload), error: null }
}

export async function deleteEmailConfig(profileId) {
  const current = getCachedEmailConfig()
  const profiles = (current.profiles || []).filter((profile) => profile.id !== profileId)
  const activeProfile = profiles[0] || { ...defaultEmailConfig }
  const payload = {
    activeProfileId: activeProfile.id || '',
    profiles,
  }

  const { error } = await persistEmailConfig(payload)
  if (error) return { data: getCachedEmailConfig(), error }

  return { data: cacheEmailConfig(payload), error: null }
}

export async function resetEmailConfig() {
  const payload = { activeProfileId: '', profiles: [] }
  const { error } = await persistEmailConfig(payload)
  if (error) return { data: getCachedEmailConfig(), error }

  localStorage.removeItem(EMAILJS_STORAGE_KEY)
  return { data: { ...defaultEmailConfig }, error: null }
}

export function buildStudentEmail(student) {
  const directEmail = student?.email?.trim()
  if (directEmail) return directEmail

  const lastName = (student?.last_name || '').trim().replace(/\s+/g, '').toLowerCase()
  const rawStudentId = String(student?.student_code || student?.student_id || '').trim()
  const studentCode = rawStudentId.toLowerCase()

  const looksLikeUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(rawStudentId)

  if (!lastName || !studentCode || looksLikeUuid) return ''
  return `${lastName}.${studentCode}@alabang.sti.edu.ph`
}

export function buildTimeoutEmailPayload(student, event, config = getCachedEmailConfig()) {
  const fullName = [student?.first_name, student?.middle_initial, student?.last_name].filter(Boolean).join(' ').replace(/\s+/g, ' ').trim()
  const eventInfo = event || {}
  const eventDate = eventInfo?.starts_at || eventInfo?.event_date || new Date().toISOString()
  const eventVenue = eventInfo?.location || eventInfo?.venue || 'Club venue'

  return {
    to_name: fullName || student?.student_code || 'Student',
    to_email: buildStudentEmail(student),
    event_name: eventInfo?.title || 'Club Event',
    event_date: new Intl.DateTimeFormat('en-PH', {
      timeZone: 'Asia/Manila',
      dateStyle: 'medium',
    }).format(new Date(eventDate)),
    event_venue: eventVenue,
    course: student?.course || '',
    year_level: student?.year_level || '',
    section: student?.section || '',
    department_name: config.departmentName || config.senderName || 'STI Attendance',
    sender_name: config.senderName || config.departmentName || 'STI Attendance',
  }
}

export function buildCertificateEmailPayload(student, event, certificateUrl, certificateFileName, config = getCachedEmailConfig()) {
  const payload = buildTimeoutEmailPayload(student, event, config)
  const safeUrl = certificateUrl || ''
  const safeName = certificateFileName || 'certificate.pdf'
  const linkHtml = safeUrl
    ? `<a href="${safeUrl}" target="_blank" rel="noopener noreferrer" style="color:#2563eb;text-decoration:underline;font-weight:600;">Download Certificate (${safeName})</a>`
    : ''

  return {
    ...payload,
    certificate_url: safeUrl,
    certificate_link: safeUrl,
    certificate_name: safeName,
    certificate_link_html: linkHtml,
    certificate_button_html: safeUrl
      ? `<a href="${safeUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:10px 16px;background:#2563eb;color:#ffffff;text-decoration:none;border-radius:6px;font-weight:600;">Download Certificate</a>`
      : '',
  }
}
