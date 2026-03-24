import { ChevronLeft, ChevronRight } from 'lucide-react';

export default function Pagination({ page, totalPages, onPageChange }) {
  return (
    <div className="flex items-center justify-center gap-3 py-4">
      <button
        onClick={() => onPageChange(page - 1)}
        disabled={page <= 1}
        className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-surface2 text-sm text-text2 transition-colors hover:bg-surface3 hover:text-text disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:bg-surface2 disabled:hover:text-text2"
      >
        <ChevronLeft size={16} />
        Previous
      </button>

      <span className="text-sm text-text2 font-mono min-w-[120px] text-center">
        Page <span className="text-accent">{page}</span> of {totalPages}
      </span>

      <button
        onClick={() => onPageChange(page + 1)}
        disabled={page >= totalPages}
        className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-surface2 text-sm text-text2 transition-colors hover:bg-surface3 hover:text-text disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:bg-surface2 disabled:hover:text-text2"
      >
        Next
        <ChevronRight size={16} />
      </button>
    </div>
  );
}
