import MainLayout from '@/components/layout/MainLayout'
import EmailConfigForm from '@/components/config/EmailConfigForm'

export default function EmailConfigPage() {
  return (
    <MainLayout>
      <main className="mx-auto max-w-5xl px-5 py-8 lg:px-10 lg:py-10">
        <div className="mb-8">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-blue-600">Settings</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950">EmailJS configuration</h1>
          <p className="mt-2 text-sm text-slate-500">
            Manage shared EmailJS accounts used for timeout and certificate emails. The active account is stored in Supabase and available on all devices.
          </p>
        </div>

        <EmailConfigForm />
      </main>
    </MainLayout>
  )
}
