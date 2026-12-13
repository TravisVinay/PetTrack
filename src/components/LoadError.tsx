type Props = {
  message: string
  onRetry: () => void
}

export default function LoadError({ message, onRetry }: Props) {
  return (
    <div className="rounded-lg bg-red-50 p-4">
      <p role="alert" className="text-sm text-red-800">
        Couldn't load this. {message}
      </p>
      <button
        type="button"
        onClick={onRetry}
        className="mt-3 min-h-11 rounded-lg border border-red-300 bg-surface px-4 font-medium text-red-800"
      >
        Try again
      </button>
    </div>
  )
}
