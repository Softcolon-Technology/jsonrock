import Link from 'next/link'
import { ArrowRight, Braces, FileText, GitCompareArrows } from 'lucide-react'

const workflows = [
  {
    title: 'Trace a nested payload',
    description:
      'Open a JSON response in Graph view, then use Tree view to find the field you need.',
    href: '/editor?view=visualize',
    action: 'Open Graph view',
    icon: Braces,
    filename: 'schedule.json',
    preview: (
      <pre className='m-0 text-xs leading-6 whitespace-pre-wrap text-[#a4e5db] md:max-lg:text-[11px]'>
        <code>
          {
            '{\n  "station": "Midnight Radio",\n  "lineup": [\n    { "time": "22:00" }\n  ]\n}'
          }
        </code>
      </pre>
    ),
    previewClass: 'bg-[#142b36] text-[#dbedef]',
  },
  {
    title: 'Review a last-minute change',
    description:
      'Compare two versions of a schedule or config side by side and see exactly what changed.',
    href: '/diff',
    action: 'Open Diff Checker',
    icon: GitCompareArrows,
    filename: 'lineup-v1 → lineup-v2',
    preview: (
      <pre className='m-0 text-xs leading-7 whitespace-pre-wrap md:max-lg:text-[11px]'>
        <code>
          <span className='block px-2 text-[#405d56]'> 22:00 Lunar Loops</span>
          <span className='block rounded bg-[#f8dedd] px-2 text-[#8f3236]'>
            − 23:00 Signals After Dark
          </span>
          <span className='block rounded bg-[#d2f0de] px-2 text-[#1a6142]'>
            + 22:45 Listener Voicemails
          </span>
          <span className='block rounded bg-[#d2f0de] px-2 text-[#1a6142]'>
            + 23:15 Signals After Dark
          </span>
        </code>
      </pre>
    ),
    previewClass: 'bg-[#eaf4ee] text-[#31594f]',
  },
  {
    title: 'Write a runbook people can scan',
    description:
      'Turn rough notes into headings, tables, and checklists while the Markdown preview updates.',
    href: '/editor/markdown',
    action: 'Open Markdown Editor',
    icon: FileText,
    filename: 'crew-runbook.md',
    preview: (
      <div className='rounded-lg border border-[#d9dff4] bg-white p-3'>
        <div className='text-base font-bold leading-tight text-[#252e4f]'>
          Before we go live
        </div>
        <ul className='mt-2 mb-0 list-disc space-y-1 pl-4 text-xs leading-relaxed text-[#4d5874]'>
          <li>Cue the backup tape.</li>
          <li>Open the voicemail line.</li>
        </ul>
      </div>
    ),
    previewClass: 'bg-[#eef0fa] text-[#434f70]',
  },
]

export default function ProductivitySection() {
  return (
    <section
      id='utility'
      aria-labelledby='workflows-title'
      className='scroll-mt-20 border-t border-[#dce8e4] bg-[#f3f8f7] py-14 sm:py-20'
    >
      <div className='mx-auto max-w-[1240px] px-5 sm:px-8 lg:px-10'>
        <h2
          id='workflows-title'
          className='m-0 font-space-grotesk text-3xl font-bold tracking-[-0.045em] sm:text-5xl'
        >
          Put the tools to work
        </h2>
        <p className='mt-3 mb-0 max-w-xl text-base leading-relaxed text-[#52676a]'>
          Follow a Midnight Radio broadcast from its JSON schedule to the crew’s
          runbook and a revised lineup.
        </p>
        <div className='mt-7 grid gap-4 md:grid-cols-3'>
          {workflows.map(
            ({
              title,
              description,
              href,
              action,
              icon: Icon,
              filename,
              preview,
              previewClass,
            }) => (
              <article
                key={title}
                className='flex min-w-0 flex-col overflow-hidden rounded-2xl border border-[#dce8e4] bg-white'
              >
                <div
                  className={`flex min-h-52 flex-col gap-3 px-3 py-4 min-[360px]:px-4 sm:px-5 md:max-lg:px-3 ${previewClass}`}
                >
                  <div className='flex items-center gap-2 font-mono text-xs'>
                    <Icon size={15} aria-hidden='true' />
                    {filename}
                  </div>
                  {preview}
                </div>
                <div className='flex flex-1 flex-col items-start p-5'>
                  <h3 className='m-0 text-lg leading-snug font-bold'>
                    {title}
                  </h3>
                  <p className='mt-2 mb-4 text-sm leading-relaxed text-[#52676a]'>
                    {description}
                  </p>
                  <Link
                    href={href}
                    className='mt-auto inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-[#086f67] underline-offset-4 hover:underline'
                  >
                    {action}{' '}
                    <ArrowRight
                      size={15}
                      className='shrink-0'
                      aria-hidden='true'
                    />
                  </Link>
                </div>
              </article>
            )
          )}
        </div>
      </div>
    </section>
  )
}
