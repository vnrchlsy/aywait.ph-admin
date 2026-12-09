export default function Forbidden() {
  return (
    <div className="space-y-2">
      <h1 className="text-2xl font-bold">No access</h1>
      <p className="text-slate-600">This account is not a moderator.</p>
      <form action="/auth/signout" method="post">
        <button type="submit" className="rounded bg-slate-800 px-3 py-2 text-sm font-semibold text-white">
          Sign out
        </button>
      </form>
    </div>
  )
}
