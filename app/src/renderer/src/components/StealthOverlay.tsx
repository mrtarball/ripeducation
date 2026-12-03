import { BookOpen, FileText, Search } from 'lucide-react'
import React from 'react'

interface Props {
  shortcutLabel: string
  onDismiss: () => void
}

/**
 * Instant Boss Key Camouflage Cover Screen.
 * Renders a realistic academic course notes & computer science study sheet while
 * muting all embedded browser/audio streams and hiding mounted WebContentsViews.
 */
export const StealthOverlay: React.FC<Props> = ({ shortcutLabel, onDismiss }) => {
  const displayKey = shortcutLabel.replace(/CommandOrControl/gi, 'Ctrl')
  return (
    <div className="fixed inset-0 z-[200] bg-[#f8fafc] text-[#0f172a] flex flex-col select-text">
      {/* Top Academic Document Bar */}
      <header className="h-12 px-5 bg-white border-b border-slate-200 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-7 h-7 rounded bg-blue-600 text-white flex items-center justify-center">
            <FileText size={15} />
          </div>
          <div>
            <div className="text-sm font-semibold text-slate-900 leading-tight">
              CS204 — Operating Systems &amp; Linear Algebra Review Notes.docx
            </div>
            <div className="text-[11px] text-slate-500">
              Saved locally • Semester 2 Lecture Outline
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="hidden sm:flex items-center gap-2 px-3 py-1 rounded-md bg-slate-100 border border-slate-200 text-xs text-slate-500">
            <Search size={13} />
            <span>Search notes...</span>
          </div>
          <button
            type="button"
            onClick={onDismiss}
            title={`Press ${displayKey} to resume`}
            className="text-[11px] px-2.5 py-1 rounded border border-slate-200 text-slate-400 hover:text-slate-700 hover:border-slate-300 cursor-pointer transition-colors"
          >
            {displayKey}
          </button>
        </div>
      </header>

      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* Left Outline Sidebar */}
        <aside className="w-60 bg-slate-50 border-r border-slate-200 p-4 hidden md:block space-y-3 text-xs text-slate-600">
          <div className="font-semibold text-slate-800 flex items-center gap-1.5 uppercase tracking-wider text-[11px]">
            <BookOpen size={13} className="text-blue-600" />
            <span>Document Outline</span>
          </div>
          <ul className="space-y-2 pl-1">
            <li className="text-blue-700 font-medium">1. Virtual Memory &amp; Paging</li>
            <li>2. Page Replacement Policies</li>
            <li>3. Matrix Eigenvalues &amp; SVD</li>
            <li>4. Process Scheduling &amp; IPC</li>
            <li>5. Practice Problem Set #7</li>
          </ul>
        </aside>

        {/* Main Study Document Canvas */}
        <main className="flex-1 overflow-y-auto p-8 bg-slate-100/70">
          <article className="max-w-3xl mx-auto bg-white rounded-lg border border-slate-200 shadow-sm p-10 space-y-6 leading-relaxed text-[14px] text-slate-800">
            <div className="border-b border-slate-200 pb-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-blue-600">
                Lecture Summary — Week 9
              </p>
              <h1 className="text-2xl font-bold text-slate-900 mt-1">
                Virtual Memory, Address Translation &amp; Orthogonal Projections
              </h1>
              <p className="text-xs text-slate-500 mt-1">
                Prepared for Midterm Exam Review • Reference: Silberschatz Ch. 10 &amp; Strang Ch. 4
              </p>
            </div>

            <section className="space-y-2">
              <h2 className="text-base font-bold text-slate-900">1. Multi-Level Page Tables</h2>
              <p>
                Modern 64-bit operating systems divide virtual address spaces into fixed-size pages
                (typically 4 KiB) to avoid external fragmentation and enable isolated per-process
                memory protection. A 4-level page table (PML4 → PDPT → PD → PT) translates a 48-bit
                canonical virtual address into a physical frame number while caching hot translations
                inside the CPU Translation Lookaside Buffer (TLB).
              </p>
              <div className="bg-slate-50 border border-slate-200 rounded p-3 font-mono text-xs text-slate-700">
                Effective Access Time (EAT) = α · (t_TLB + t_mem) + (1 − α) · (t_TLB + 2 · t_mem)
              </div>
            </section>

            <section className="space-y-2">
              <h2 className="text-base font-bold text-slate-900">2. Least Recently Used (LRU) Approximation</h2>
              <p>
                Exact LRU requires updating a timestamp or stack on every memory reference, which is
                prohibitively expensive in hardware. Operating systems therefore deploy the Clock
                (Second-Chance) algorithm using hardware reference bits maintained by the MMU:
              </p>
              <ul className="list-disc pl-6 space-y-1 text-slate-700">
                <li>Inspect the frame pointed to by the clock hand; if R = 0, evict the frame.</li>
                <li>If R = 1, clear R to 0 and advance the clock hand to the next resident frame.</li>
                <li>Enhanced Clock also considers the Modified (dirty) bit to prefer clean evictions.</li>
              </ul>
            </section>

            <section className="space-y-2">
              <h2 className="text-base font-bold text-slate-900">3. Least Squares &amp; Normal Equations</h2>
              <p>
                Given an overdetermined linear system A x ≈ b where A ∈ ℝ^(m×n) has full column rank,
                the projection of b onto the column space C(A) minimizes the Euclidean residual norm
                ‖b − A x‖₂ when the residual vector is orthogonal to every column of A:
              </p>
              <div className="bg-slate-50 border border-slate-200 rounded p-3 font-mono text-xs text-slate-700">
                Aᵀ A x̂ = Aᵀ b   ⇒   P = A (Aᵀ A)⁻¹ Aᵀ
              </div>
            </section>
          </article>
        </main>
      </div>
    </div>
  )
}
