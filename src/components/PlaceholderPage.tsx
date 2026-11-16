type Props = {
  title: string
  description: string
}

export default function PlaceholderPage({ title, description }: Props) {
  return (
    <section>
      <h1 className="text-2xl font-semibold">{title}</h1>
      <p className="mt-2 text-slate-600">{description}</p>
    </section>
  )
}
