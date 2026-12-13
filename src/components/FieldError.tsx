/** A field's error message; link it with aria-describedby={id}. */
export default function FieldError({
  id,
  message,
}: {
  id: string
  message?: string
}) {
  if (!message) return null
  return (
    <p id={id} className="mt-1 text-sm text-red-700 dark:text-red-400">
      {message}
    </p>
  )
}
