import { X } from 'lucide-react';

interface ConceptGuideModalProps {
  open: boolean;
  onClose: () => void;
}

const CONCEPT_ITEMS = [
  {
    title: '1. Initial Bounds',
    formula: 'low = 0, high = length - 1 (8)',
    description:
      'The 9 star-signals [3, 8, 12, 17, 23, 31, 38, 42, 56] are sorted ascending at indices 0 to 8.',
  },
  {
    title: '2. Midpoint Formula',
    formula: 'mid = floor((low + high) / 2)',
    description:
      'Always round down when dividing (low + high) by 2 to pick the middle star.',
  },
  {
    title: '3. Compare & Narrow',
    formula: 'arr[mid] < 31 → low = mid + 1 · arr[mid] > 31 → high = mid - 1',
    description:
      'Discard whichever half cannot contain Target 31, repeating while low <= high.',
  },
  {
    title: '4. Complete Explanation',
    formula: 'arr[mid] == 31 → found at mid',
    description:
      'Include initial bounds, all 3 iterations with updates, and how many middle elements were inspected.',
  },
];

export function ConceptGuideModal({ open, onClose }: ConceptGuideModalProps) {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Binary Search Concept Guide"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#040711]/80 p-4 backdrop-blur-sm"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg border-2 border-[#F4D89A]/60 bg-[#0D132B] p-5 text-[#F5EFE0] shadow-[0_0_36px_rgba(244,216,154,0.2)]"
      >
        <div className="flex items-center justify-between border-b border-[#F4D89A]/25 pb-3">
          <h2 className="font-cinzel text-sm font-bold tracking-wider text-[#F4D89A]">
            📖 CONCEPT GUIDE — BINARY SEARCH FORMULAS
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Concept Guide"
            className="border border-[#F4D89A]/40 p-1 text-[#F4D89A] hover:bg-[#182544]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-2.5">
          {CONCEPT_ITEMS.map((item) => (
            <div
              key={item.title}
              className="border-l-2 border-[#F4D89A]/70 bg-[#121A3A] px-3.5 py-2.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-cinzel text-xs font-bold text-[#F4D89A]">
                  {item.title}
                </span>
                <code className="font-mono text-[11px] font-bold text-[#38BDF8]">
                  {item.formula}
                </code>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-[#D2D6EE]">
                {item.description}
              </p>
            </div>
          ))}
        </div>

        <div className="mt-4 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="border border-[#F4D89A] bg-[#2D2412] px-4 py-1.5 font-cinzel text-xs font-bold text-[#F4D89A] hover:bg-[#3E3119]"
          >
            Back to Console
          </button>
        </div>
      </div>
    </div>
  );
}
