import SignIn from '@/components/SignIn'

export const metadata = { title: 'Sign in · AyWait admin' }

export default function LoginPage() {
  return (
    <main className="mx-auto w-full max-w-[420px] space-y-4 px-4 py-10">
      <h1 className="text-2xl font-bold">AyWait admin</h1>
      <p className="text-slate-600">Moderators only. Sign in to continue.</p>
      <SignIn next="/" />
    </main>
  )
}
