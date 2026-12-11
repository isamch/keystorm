'use client'

import { useCallback, useEffect, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'

export const ADMIN_PAGE_SIZES = [10, 25, 50]

export function useAdminPagination(total: number, initialSize = 10) {
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(initialSize)
  const totalPages = Math.max(1, Math.ceil(total / pageSize))
  const currentPage = Math.min(page, totalPages)
  const reset = useCallback(() => setPage(1), [])

  useEffect(() => {
    setPage((value) => Math.min(value, totalPages))
  }, [totalPages])

  return {
    page: currentPage,
    setPage,
    pageSize,
    setPageSize,
    totalPages,
    offset: (currentPage - 1) * pageSize,
    reset,
  }
}

function pageWindow(page: number, totalPages: number) {
  if (totalPages <= 5) return Array.from({ length: totalPages }, (_, index) => index + 1)
  if (page <= 3) return [1, 2, 3, 4, totalPages]
  if (page >= totalPages - 2) return [1, totalPages - 3, totalPages - 2, totalPages - 1, totalPages]
  return [1, page - 1, page, page + 1, totalPages]
}

export function AdminPagination({
  page,
  pageSize,
  total,
  onPageChange,
  onPageSizeChange,
  label = 'items',
}: {
  page: number
  pageSize: number
  total: number
  onPageChange: (page: number) => void
  onPageSizeChange: (size: number) => void
  label?: string
}) {
  if (total === 0) return null

  const totalPages = Math.max(1, Math.ceil(total / pageSize))
  const start = (page - 1) * pageSize + 1
  const end = Math.min(total, page * pageSize)
  const pages = pageWindow(page, totalPages)

  return (
    <div className="flex flex-col gap-3 border-t border-line px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex flex-wrap items-center gap-2 text-xs text-mute">
        <span>
          Showing <span className="font-semibold text-dim">{start}–{end}</span> of{' '}
          <span className="font-semibold text-dim">{total}</span> {label}
        </span>
        <label className="inline-flex items-center gap-1.5">
          <span className="sr-only">Rows per page</span>
          <select
            value={pageSize}
            onChange={(event) => onPageSizeChange(Number(event.target.value))}
            className="h-7 rounded-md border border-line bg-ink px-1.5 text-xs text-dim outline-none focus:border-warm/50"
          >
            {ADMIN_PAGE_SIZES.map((size) => (
              <option key={size} value={size}>
                {size} / page
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => onPageChange(page - 1)}
          disabled={page <= 1}
          aria-label="Previous page"
          className="grid h-7 w-7 place-items-center rounded-md border border-line text-mute transition-colors hover:bg-raise hover:text-fg disabled:cursor-not-allowed disabled:opacity-35"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
        </button>
        {pages.map((item, index) => {
          const previous = pages[index - 1]
          return (
            <span key={item} className="contents">
              {previous && item - previous > 1 && <span className="px-0.5 text-[10px] text-faint">…</span>}
              <button
                type="button"
                onClick={() => onPageChange(item)}
                aria-current={item === page ? 'page' : undefined}
                className={`h-7 min-w-7 rounded-md border px-1.5 text-[11px] font-semibold transition-colors ${
                  item === page
                    ? 'border-warm/40 bg-warm/[0.12] text-warm'
                    : 'border-line text-mute hover:bg-raise hover:text-fg'
                }`}
              >
                {item}
              </button>
            </span>
          )
        })}
        <button
          type="button"
          onClick={() => onPageChange(page + 1)}
          disabled={page >= totalPages}
          aria-label="Next page"
          className="grid h-7 w-7 place-items-center rounded-md border border-line text-mute transition-colors hover:bg-raise hover:text-fg disabled:cursor-not-allowed disabled:opacity-35"
        >
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  )
}
