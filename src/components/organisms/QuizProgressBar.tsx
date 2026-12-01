interface QuizProgressBarProps {
  current: number
  total: number
}

export function QuizProgressBar({
  current,
  total,
  text,
}: QuizProgressBarProps) {
  const progress = Math.min(Math.max((current / total) * 100, 0), 100)

  return (
    <div
      className="relative bg-black/10 h-2.5 rounded-full overflow-hidden"
      role="progressbar"
      aria-valuenow={current}
      aria-valuemin={0}
      aria-valuemax={total}
    >
      <div
        className="absolute left-0.5 top-0.5 h-1.5 bg-blue rounded-full transition-all duration-300 ease-in-out"
        style={{ width: `calc(${progress}% - 4px)` }}
      />
    </div>
  )
}
