type Props = {
  url: string | null
  name: string
  /** Size and shape, e.g. "h-16 w-16 rounded-full". */
  className: string
}

/** A pet's photo, or a paw placeholder when there isn't one. */
export default function PetPhoto({ url, name, className }: Props) {
  if (url) {
    return (
      <img
        src={url}
        alt={`Photo of ${name}`}
        className={`bg-slate-100 object-cover ${className}`}
      />
    )
  }
  return (
    <div
      role="img"
      aria-label={`No photo of ${name} yet`}
      className={`flex items-center justify-center bg-teal-50 text-teal-600 dark:text-teal-300 ${className}`}
    >
      <svg viewBox="0 0 64 64" className="h-3/5 w-3/5" fill="currentColor">
        <ellipse cx="20" cy="27" rx="5" ry="6.5" />
        <ellipse cx="32" cy="21" rx="5" ry="6.5" />
        <ellipse cx="44" cy="27" rx="5" ry="6.5" />
        <path d="M32 32c-8 0-13 6-13 11 0 4 3 6 7 6 2.500 0 4-1 6-1s3.500 1 6 1c4 0 7-2 7-6 0-5-5-11-13-11z" />
      </svg>
    </div>
  )
}
