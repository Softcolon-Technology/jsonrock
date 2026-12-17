import { FolderPlus, RefreshCw } from 'lucide-react'
import { Button } from '../ui/button'
import { EmptyState } from './empty-state'
import { ProjectCard } from './project-card'
import type { Project } from '@/types/library'

export function ProjectsGrid({
  projects,
  onNewProject,
  onRefresh,
  refreshing = false,
}: {
  projects: Project[]
  onNewProject: () => void
  onRefresh: () => void
  refreshing?: boolean
}) {
  return (
    <section className='flex flex-col gap-3.5'>
      <div className='flex items-baseline justify-between gap-3'>
        <div className='flex items-center gap-2'>
          <h2 className='m-0 text-base font-semibold'>
            Projects{' '}
            <span className='font-medium text-[var(--jr-muted-2)]'>
              · {projects.length}
            </span>
          </h2>
          <button
            type='button'
            onClick={onRefresh}
            disabled={refreshing}
            aria-label='Refresh projects'
            title='Refresh projects'
            data-testid='projects-refresh'
            className='inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--jr-muted)] hover:bg-[var(--jr-hover)] hover:text-[var(--jr-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--jr-accent)] disabled:cursor-wait disabled:opacity-60'
          >
            <RefreshCw
              size={16}
              className={refreshing ? 'animate-spin' : undefined}
              aria-hidden='true'
            />
          </button>
        </div>
        <span className='text-[13px] text-[var(--jr-muted)]'>
          Shared spaces with people and roles
        </span>
      </div>
      {projects.length === 0 ? (
        <EmptyState
          testId='projects-empty-state'
          icon={<FolderPlus size={20} />}
          title='No projects yet'
          description='Projects group files and let you invite people as Owner, Editor or Viewer.'
          action={
            <Button variant='primary' onClick={onNewProject}>
              New project
            </Button>
          }
        />
      ) : (
        <div
          data-testid='projects-grid'
          className='grid grid-cols-3 gap-3.5 max-[900px]:grid-cols-2 max-sm:grid-cols-1'
        >
          {projects.map((p) => (
            <ProjectCard key={p.id} project={p} />
          ))}
        </div>
      )}
    </section>
  )
}
