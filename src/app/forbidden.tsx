import { Button } from '@/components/ui'

export default function Forbidden() {
  return (
    <div className="space-y-2">
      <h1 className="text-2xl font-black">No access</h1>
      <p className="text-muted">This account is not a moderator.</p>
      <form action="/auth/signout" method="post">
        <Button type="submit" variant="primary">
          Sign out
        </Button>
      </form>
    </div>
  )
}
