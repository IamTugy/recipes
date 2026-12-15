// One credited source: a link when it has one, plain text when it doesn't (a course, a book, a site that's gone).
export default function SourceLink({ source }: { source: { title: string; url?: string } }) {
  if (!source.url) return <span className="text-ink/80">{source.title}</span>
  return (
    <a href={source.url} target="_blank" rel="noopener noreferrer" className="text-wine underline hover:text-wine/80">
      {source.title}
    </a>
  )
}
