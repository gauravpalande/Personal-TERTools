import type { FC, MouseEventHandler } from 'react'
import { TrashIcon } from '@heroicons/react/24/outline'

type Props = {
  onClick: MouseEventHandler<HTMLButtonElement>
  ariaLabel?: string
  disabled?: boolean
}

export const DeleteIconButton: FC<Props> = ({
  onClick,
  ariaLabel = 'Delete',
  disabled = false,
}) => {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={ariaLabel}
      disabled={disabled}
      className={`
        inline-flex items-center justify-center
        h-8 w-8 rounded-full
        border border-red-200
        bg-red-50 text-red-600
        hover:bg-red-100 hover:text-red-700
        focus:outline-none focus:ring-2 focus:ring-offset-1 focus:ring-red-400
        disabled:opacity-50 disabled:cursor-not-allowed
        transition
      `}
    >
      <TrashIcon className="h-4 w-4" />
    </button>
  )
}
