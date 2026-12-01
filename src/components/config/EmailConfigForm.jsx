import { useEffect, useState } from 'react'
import { CheckCircle2, Info, Mail, RotateCcw, Save, Send, Trash2 } from 'lucide-react'
import emailjs from '@emailjs/browser'
import { defaultEmailConfig, deleteEmailConfig, getCachedEmailConfig, loadEmailConfig, resetEmailConfig, saveEmailConfig, setActiveEmailProfile } from '@/services/emailConfigService'

export default function EmailConfigForm() {
  const [form, setForm] = useState(defaultEmailConfig)
  const [profiles, setProfiles] = useState([])
  const [status, setStatus] = useState({ type: 'idle', message: '' })
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [isTesting, setIsTesting] = useState(false)

  const applyConfig = (config) => {
    const next = { ...defaultEmailConfig, ...config, label: config?.label || 'Primary account' }
    const nextProfiles = Array.isArray(config?.profiles) && config.profiles.length
      ? config.profiles
      : (next.serviceId || next.templateId || next.publicKey ? [{ ...next, id: next.activeProfileId || next.id || 'primary' }] : [])
    setForm(next)
    setProfiles(nextProfiles)
  }

  useEffect(() => {
    let mounted = true
    applyConfig(getCachedEmailConfig())
    loadEmailConfig().then((result) => {
      if (!mounted) return
      applyConfig(result.data)
      if (result.error) setStatus({ type: 'error', message: `Loaded cached EmailJS settings. ${result.error}` })
      setIsLoading(false)
    })
    return () => { mounted = false }
  }, [])

  const updateField = (field, value) => setForm((current) => ({ ...current, [field]: value }))

  const selectProfile = async (profileId) => {
    const selectedProfile = profiles.find((profile) => profile.id === profileId)
    if (!selectedProfile) return
    setStatus({ type: 'idle', message: '' })
    const result = await setActiveEmailProfile(profileId)
    if (result.error) {
      setStatus({ type: 'error', message: result.error })
      return
    }
    applyConfig(result.data)
    setStatus({ type: 'success', message: `${selectedProfile.label || 'Selected'} account is now active on all devices.` })
  }

  const saveConfigHandler = async (event) => {
    event.preventDefault()
    setIsSaving(true)
    setStatus({ type: 'idle', message: '' })

    const result = await saveEmailConfig({
      ...form,
      id: form.id || form.activeProfileId || '',
      label: form.label || form.departmentName || 'Primary account',
    })

    if (result.error) {
      setStatus({ type: 'error', message: result.error })
    } else {
      applyConfig(result.data)
      setStatus({ type: 'success', message: 'EmailJS account saved. It is now available on all devices.' })
    }
    setIsSaving(false)
  }

  const removeProfile = async () => {
    if (!form.id && !form.activeProfileId) return
    setIsSaving(true)
    const result = await deleteEmailConfig(form.id || form.activeProfileId)
    if (result.error) {
      setStatus({ type: 'error', message: result.error })
    } else {
      applyConfig(result.data)
      setStatus({ type: 'success', message: 'Selected EmailJS account was removed from all devices.' })
    }
    setIsSaving(false)
  }

  const resetConfigHandler = async () => {
    setIsSaving(true)
    const result = await resetEmailConfig()
    if (result.error) {
      setStatus({ type: 'error', message: result.error })
    } else {
      applyConfig(result.data)
      setProfiles([])
      setStatus({ type: 'success', message: 'EmailJS settings reset for all devices.' })
    }
    setIsSaving(false)
  }

  const sendTest = async () => {
    if (!form.serviceId || !form.templateId || !form.publicKey) {
      setStatus({ type: 'error', message: 'Add your service ID, template ID, and public key before testing.' })
      return
    }

    setIsTesting(true)
    setStatus({ type: 'idle', message: '' })

    try {
      await emailjs.send(
        form.serviceId,
        form.templateId,
        {
          to_name: 'Test Student',
          to_email: 'student@example.com',
          event_name: 'Attendance Test',
          event_date: new Intl.DateTimeFormat('en-PH', { timeZone: 'Asia/Manila', dateStyle: 'medium' }).format(new Date()),
          event_venue: 'Club Office',
          course: 'BSIT',
          year_level: '3',
          section: 'A',
          department_name: form.departmentName || form.senderName || 'STI Attendance',
          sender_name: form.senderName || form.departmentName || 'STI Attendance',
        },
        { publicKey: form.publicKey },
      )

      setStatus({ type: 'success', message: 'Test email sent successfully through EmailJS.' })
    } catch (error) {
      console.error('EmailJS test failed:', error)
      setStatus({
        type: 'error',
        message: error?.text || 'EmailJS rejected the request. Check that the Service ID, Template ID, Public Key, and template variables all match the active EmailJS account.',
      })
    } finally {
      setIsTesting(false)
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1.3fr)_360px]">
      <form onSubmit={saveConfigHandler} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-5 rounded-xl border border-blue-200 bg-blue-50 p-3 text-sm text-blue-900">
          <p className="font-semibold">Admin EmailJS Accounts</p>
          <p className="mt-1 leading-6">
            Save EmailJS accounts for the system. The active account is stored in Supabase so it is available on all devices.
          </p>
        </div>

        <div className="mb-5 space-y-2">
          <label className="block text-sm font-medium text-slate-700">Account name</label>
          <input
            value={form.label || ''}
            onChange={(event) => updateField('label', event.target.value)}
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            placeholder="Main STI EmailJS account"
          />
        </div>

        {profiles.length > 0 && (
          <div className="mb-5 rounded-xl border border-slate-200 bg-slate-50 p-3">
            <div className="mb-2 flex items-center justify-between gap-3">
              <span className="text-sm font-medium text-slate-700">Saved accounts</span>
              {isLoading && <span className="text-xs text-slate-500">Loading...</span>}
            </div>
            <div className="flex flex-wrap gap-2">
              {profiles.map((profile) => (
                <button
                  key={profile.id}
                  type="button"
                  onClick={() => selectProfile(profile.id)}
                  className={`rounded-full border px-3 py-1.5 text-xs font-medium ${form.activeProfileId === profile.id ? 'border-blue-600 bg-blue-50 text-blue-700' : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'}`}
                >
                  {profile.label || 'EmailJS account'}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="grid gap-5 md:grid-cols-2">
          <label className="space-y-2 md:col-span-1">
            <span className="block text-sm font-medium text-slate-700">Public Key *</span>
            <input
              value={form.publicKey}
              onChange={(event) => updateField('publicKey', event.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              placeholder="YOUR_PUBLIC_KEY"
            />
          </label>

          <label className="space-y-2 md:col-span-1">
            <span className="block text-sm font-medium text-slate-700">Service ID *</span>
            <input
              value={form.serviceId}
              onChange={(event) => updateField('serviceId', event.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              placeholder="service_xxxxxxxxx"
            />
          </label>

          <label className="space-y-2 md:col-span-2">
            <span className="block text-sm font-medium text-slate-700">Template ID *</span>
            <input
              value={form.templateId}
              onChange={(event) => updateField('templateId', event.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              placeholder="template_xxxxxxxxx"
            />
          </label>

          <label className="space-y-2 md:col-span-2">
            <span className="block text-sm font-medium text-slate-700">Department Name (optional)</span>
            <input
              value={form.departmentName}
              onChange={(event) => updateField('departmentName', event.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              placeholder="STI Attendance"
            />
          </label>
        </div>

        <label className="mt-6 flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700">
          <span className="inline-flex items-center gap-2"><Mail size={16} className="text-blue-600" />Enable this EmailJS account</span>
          <input
            type="checkbox"
            checked={form.enabled}
            onChange={(event) => updateField('enabled', event.target.checked)}
            className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
          />
        </label>

        <div className="mt-6 flex flex-wrap gap-3">
          <button type="submit" disabled={isSaving} className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60">
            <Save size={16} />{isSaving ? 'Saving...' : 'Save account'}
          </button>

          <button type="button" onClick={resetConfigHandler} disabled={isSaving} className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60">
            <RotateCcw size={16} />Reset
          </button>

          <button type="button" onClick={removeProfile} disabled={isSaving || (!form.id && !form.activeProfileId)} className="inline-flex items-center justify-center gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50">
            <Trash2 size={16} />Delete selected
          </button>

          <button type="button" onClick={sendTest} disabled={isTesting} className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60">
            <Send size={16} />{isTesting ? 'Sending...' : 'Send test email'}
          </button>
        </div>

        {status.message && (
          <div className={`mt-6 flex items-start gap-3 rounded-xl border px-3 py-3 text-sm ${status.type === 'success' ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-red-200 bg-red-50 text-red-800'}`}>
            {status.type === 'success' ? <CheckCircle2 size={18} className="mt-0.5" /> : <Info size={18} className="mt-0.5" />}
            <span>{status.message}</span>
          </div>
        )}
      </form>

      <aside className="rounded-2xl border border-slate-200 bg-slate-950 p-5 text-slate-200 shadow-sm">
        <h2 className="text-lg font-semibold text-white">Required Template Variables</h2>
        <div className="mt-4 space-y-4 text-sm text-slate-300">
          <p>Use the exact variable names below in your EmailJS template:</p>
          <ul className="space-y-2">
            <li>• <strong className="text-white">{'{{to_name}}'}</strong></li>
            <li>• <strong className="text-white">{'{{to_email}}'}</strong></li>
            <li>• <strong className="text-white">{'{{event_name}}'}</strong></li>
            <li>• <strong className="text-white">{'{{event_date}}'}</strong></li>
            <li>• <strong className="text-white">{'{{event_venue}}'}</strong></li>
            <li>• <strong className="text-white">{'{{course}}'}</strong></li>
            <li>• <strong className="text-white">{'{{year_level}}'}</strong></li>
            <li>• <strong className="text-white">{'{{section}}'}</strong></li>
            <li>• <strong className="text-white">{'{{department_name}}'}</strong></li>
            <li>• <strong className="text-white">{'{{certificate_url}}'}</strong> (timeout certificate link)</li>
            <li>• <strong className="text-white">{'{{certificate_link}}'}</strong> (alias)</li>
            <li>• <strong className="text-white">{'{{certificate_name}}'}</strong></li>
            <li>• <strong className="text-white">{'{{{certificate_link_html}}}'}</strong> (clickable link HTML)</li>
            <li>• <strong className="text-white">{'{{{certificate_button_html}}}'}</strong> (clickable button HTML)</li>
          </ul>

          <div className="rounded-xl border border-slate-700 bg-slate-900/50 p-3 text-xs text-slate-300">
            <p className="font-semibold text-white">Sample appreciation message</p>
            <div className="mt-2 space-y-1 leading-6">
              <p>Hello {'{{to_name}}'},</p>
              <p>Thank you for joining {'{{event_name}}'} at {'{{event_venue}}'} on {'{{event_date}}'}.</p>
              <p>Your participation in the event is truly appreciated. We hope you enjoyed the experience and look forward to seeing you again.</p>
              <p>Warm regards,<br />{'{{department_name}}'}</p>
            </div>
          </div>

          <p className="rounded-lg border border-blue-500/30 bg-blue-500/10 p-3 text-xs text-blue-100">
            For a clickable certificate link, use <strong className="text-white">{'{{{certificate_link_html}}}'}</strong> (triple braces) in your EmailJS template. Use <strong className="text-white">{'{{certificate_url}}'}</strong> only for plain text. The app uploads the PDF to Supabase Storage and emails the public link.
          </p>
        </div>
      </aside>
    </div>
  )
}
