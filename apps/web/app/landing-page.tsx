import Link from 'next/link'
import {
  ArrowRight,
  ArrowUpRight,
  Braces,
  ChevronDown,
  Code2,
  File,
  FileText,
  FolderOpen,
  GitCompareArrows,
  HardDrive,
  KeyRound,
} from 'lucide-react'
import Navbar from '@/components/navbar'
import HeroSection from '@/components/hero-section'
import Footer from '@/components/footer'
import ProductivitySection from '@/components/productivity-section'
import { isProjectsEnabled } from '@/lib/feature-flags'

const tools = [
  {
    name: 'JSON Editor',
    href: '/editor?view=formatter',
    description: 'Format, validate, and explore JSON in Graph or Tree view.',
    icon: Braces,
  },
  {
    name: 'Diff Checker',
    href: '/diff',
    description: 'Compare text, JSON structure, or CSV cells.',
    icon: GitCompareArrows,
  },
  {
    name: 'Text Editor',
    href: '/editor/text',
    description: 'Write notes and edit rich text.',
    icon: File,
  },
  {
    name: 'Markdown Editor',
    href: '/editor/markdown',
    description: 'Write documentation with a live preview.',
    icon: FileText,
  },
  {
    name: 'HTML Viewer',
    href: '/editor/html',
    description: 'Edit HTML and preview the rendered page.',
    icon: Code2,
  },
  {
    name: 'MCP tokens',
    href: '/mcp',
    description: 'Manage access for your MCP tools.',
    icon: KeyRound,
  },
]

const sectionWidth = 'mx-auto max-w-[1240px] px-5 sm:px-8 lg:px-10'

const questions = [
  {
    question: 'Do I need an account to use the editors?',
    answer:
      'You can edit JSON, Text, Markdown, and HTML and use Diff Checker without signing in. Sign in when you want to save files online.',
  },
  {
    question: 'Where do I find my local files?',
    answer:
      'Open Files in an editor and choose This device. Local drafts are stored in the browser you used to create them, so open the same browser profile to find them again.',
  },
  {
    question: 'Can I come back to a comparison later?',
    answer:
      'Choose Save on device in Diff Checker. Use Load to reopen that comparison in the same browser.',
  },
  ...(isProjectsEnabled
    ? [
        {
          question: 'Can I give a teammate read-only project access?',
          answer:
            'Yes. A project owner can invite a teammate as a Viewer. Choose Editor if they need to create or edit project files.',
        },
      ]
    : []),
]

export default function LandingPage() {
  return (
    <div className='min-h-screen bg-[#fbfcfa] text-[#142b2f]'>
      <Navbar />
      <main>
        <HeroSection showWorkspace={isProjectsEnabled} />

        <section
          id='features'
          aria-labelledby='tools-title'
          className={`${sectionWidth} scroll-mt-20 py-14 sm:py-20`}
        >
          <h2
            id='tools-title'
            className='m-0 font-space-grotesk text-3xl font-bold tracking-[-0.045em] sm:text-5xl'
          >
            Tools for every file
          </h2>
          <div className='mt-7 grid gap-3 sm:grid-cols-2 lg:grid-cols-3'>
            {tools.map(({ name, href, description, icon: Icon }) => (
              <Link
                key={name}
                href={href}
                className='group flex min-w-0 items-start gap-3 rounded-xl border border-[#dce8e4] bg-white p-4 text-[#142b2f] no-underline transition-colors hover:border-[#86b7ad] hover:bg-[#f4faf7] sm:p-5'
              >
                <span className='grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-[#e3f3ed] text-[#116b62]'>
                  <Icon size={19} aria-hidden='true' />
                </span>
                <div className='min-w-0 flex-1'>
                  <h3 className='m-0 text-base font-semibold'>{name}</h3>
                  <p className='mt-1 mb-0 text-sm leading-relaxed text-[#52676a]'>
                    {description}
                  </p>
                </div>
                <ArrowUpRight
                  size={16}
                  className='shrink-0 text-[#356b65]'
                  aria-hidden='true'
                />
              </Link>
            ))}
          </div>
        </section>

        <ProductivitySection />

        {isProjectsEnabled && (
          <section
            id='showcase'
            aria-labelledby='workspace-title'
            className='scroll-mt-20 bg-[#eaf4ee] py-14 sm:py-20'
          >
            <div
              className={`${sectionWidth} grid items-start gap-8 md:grid-cols-2 lg:gap-20`}
            >
              <div>
                <h2
                  id='workspace-title'
                  className='m-0 max-w-[16ch] font-space-grotesk text-3xl font-bold tracking-[-0.045em] sm:text-5xl'
                >
                  Pick up where you left off.
                </h2>
                <Link
                  href='/workspace'
                  className='mt-5 inline-flex items-center gap-2 font-semibold text-[#086f67] underline-offset-4 hover:underline'
                >
                  Open Workspace <ArrowRight size={16} aria-hidden='true' />
                </Link>
              </div>
              <div className='divide-y divide-[#cbddd5] rounded-xl border border-[#cbddd5] bg-white'>
                <div className='flex items-start gap-3 p-5'>
                  <HardDrive
                    size={21}
                    className='mt-1 shrink-0 text-[#087e76]'
                    aria-hidden='true'
                  />
                  <div>
                    <h3 className='m-0 text-base font-semibold'>This device</h3>
                    <p className='mt-1 mb-0 text-sm leading-relaxed text-[#52676a]'>
                      Find local drafts saved in this browser and reopen them in
                      the editor.
                    </p>
                  </div>
                </div>
                <div className='flex items-start gap-3 p-5'>
                  <FolderOpen
                    size={21}
                    className='mt-1 shrink-0 text-[#087e76]'
                    aria-hidden='true'
                  />
                  <div>
                    <h3 className='m-0 text-base font-semibold'>Workspace</h3>
                    <p className='mt-1 mb-0 text-sm leading-relaxed text-[#52676a]'>
                      Sign in to access your online files, organize them into
                      projects, and invite teammates.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </section>
        )}

        <section
          aria-labelledby='landing-faq-title'
          className={`${sectionWidth} grid items-start gap-6 py-14 sm:py-20 lg:grid-cols-[1fr_1.5fr] lg:gap-16`}
        >
          <h2
            id='landing-faq-title'
            className='m-0 max-w-[16ch] font-space-grotesk text-3xl font-bold tracking-[-0.045em] sm:text-5xl'
          >
            Frequently asked questions
          </h2>
          <div className='divide-y divide-[#dce8e4] rounded-2xl border border-[#dce8e4] bg-white'>
            {questions.map(({ question, answer }) => (
              <details key={question} className='group px-4 sm:px-5'>
                <summary className='flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-3.5 text-sm font-semibold text-[#142b2f] focus-visible:rounded focus-visible:outline-2 focus-visible:outline-[#087e76] sm:text-base [&::-webkit-details-marker]:hidden'>
                  {question}
                  <ChevronDown
                    size={17}
                    aria-hidden='true'
                    className='shrink-0 text-[#087e76] group-open:rotate-180 motion-safe:transition-transform'
                  />
                </summary>
                <p className='m-0 max-w-prose pb-4 text-sm leading-relaxed text-[#52676a]'>
                  {answer}
                </p>
              </details>
            ))}
          </div>
        </section>
      </main>
      <Footer />
    </div>
  )
}
