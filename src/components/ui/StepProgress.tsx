export function StepProgress({ step, total, name }: { step: number; total: number; name: string }) {
  const pct = Math.round((step / total) * 100)
  return (
    <div>
      <div
        role="progressbar"
        aria-label={`Step ${step} of ${total}: ${name}`}
        aria-valuenow={step}
        aria-valuemin={1}
        aria-valuemax={total}
        className="h-2 w-full overflow-hidden rounded-full bg-soft"
      >
        <div className="h-full rounded-full bg-blue" style={{ width: `${pct}%` }} />
      </div>
      <p className="mt-2 text-sm text-muted">
        <span className="font-bold text-ink">
          Step {step} of {total}
        </span>
        {' · '}
        {name}
      </p>
    </div>
  )
}
