import { ShareType } from '@/app/iterface'
import { Check, Loader2 } from 'lucide-react'

interface SaveStatusProps {
  isAutoSaving: boolean
  documentType: ShareType
  documentSlug: string | null
}

const SaveStatus = ({ isAutoSaving, documentSlug }: SaveStatusProps) => {
  if (!documentSlug) {
    return (
      <div
        className='flex items-center gap-1.5 px-1.5 text-xs font-medium text-amber-700 select-none dark:text-amber-400 sm:px-3'
        title='Local draft — not saved online and discarded when this tab closes'
      >
        <span className='hidden sm:inline'>Local draft</span>
      </div>
    )
  }

  return (
    <div
      className='flex items-center gap-1.5 px-1.5 sm:px-3 text-xs font-medium text-zinc-500 select-none dark:text-zinc-400'
      title={isAutoSaving ? 'Saving...' : 'Saved online'}
    >
      {isAutoSaving ? (
        <span className='flex items-center gap-1.5'>
          <Loader2 size={14} className='animate-spin text-zinc-400' />
          <span className='hidden sm:inline'>Saving...</span>
        </span>
      ) : (
        <span className='flex items-center gap-1.5'>
          <Check size={14} className='text-emerald-500' />
          <span className='hidden sm:inline'>Saved online</span>
        </span>
      )}
    </div>
  )
}

export default SaveStatus
