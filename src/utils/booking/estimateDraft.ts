import type { BookingEstimation, EstimationLine } from '@/types/bookingDetail';

/**
 * The customer's local edits to an estimate that waits for them (design 10), before anything is sent:
 * lines in the table, lines set aside ("Saved for Later"), and whether anything changed yet.
 * UI phase only: nothing here reaches the backend; it resets when Booking Details is opened again.
 */
export type EstimateDraft = { lines: EstimationLine[]; saved: EstimationLine[]; edited: boolean };

export type EstimateDraftAction =
  | { type: 'save'; id: string } // table → Saved for Later
  | { type: 'remove'; id: string } // table → gone (no undo in this phase)
  | { type: 'restore'; id: string } // Saved for Later → table
  | { type: 'reset'; estimation: BookingEstimation | null };

export const initialEstimateDraft = (estimation: BookingEstimation | null): EstimateDraft => ({
  lines: estimation?.lines ?? [],
  saved: estimation?.savedForLater ?? [],
  edited: false,
});

/** A line coming back goes after the other services, above Labour and Spare Parts. */
function insertLine(lines: EstimationLine[], line: EstimationLine): EstimationLine[] {
  if (line.kind !== 'service') {
    return [...lines, line];
  }
  const firstExtra = lines.findIndex(l => l.kind !== 'service');
  return firstExtra < 0 ? [...lines, line] : [...lines.slice(0, firstExtra), line, ...lines.slice(firstExtra)];
}

export function estimateDraftReducer(state: EstimateDraft, action: EstimateDraftAction): EstimateDraft {
  switch (action.type) {
    case 'reset':
      return initialEstimateDraft(action.estimation);
    case 'save': {
      const line = state.lines.find(l => l.id === action.id);
      return line ? { lines: state.lines.filter(l => l !== line), saved: [...state.saved, line], edited: true } : state;
    }
    case 'remove': {
      const line = state.lines.find(l => l.id === action.id);
      return line ? { ...state, lines: state.lines.filter(l => l !== line), edited: true } : state;
    }
    case 'restore': {
      const line = state.saved.find(l => l.id === action.id);
      return line ? { lines: insertLine(state.lines, line), saved: state.saved.filter(l => l !== line), edited: true } : state;
    }
  }
}

export type EstimateTotals = { subtotal: number; taxAmount: number; totalAmount: number };

/** Subtotal of the table's lines, tax at `taxRatePercent` (rounded to the rupee) and the total. */
export function estimateTotals(lines: readonly EstimationLine[], taxRatePercent: number): EstimateTotals {
  const subtotal = lines.reduce((sum, l) => sum + l.amount, 0);
  const taxAmount = Math.round((subtotal * taxRatePercent) / 100);
  return { subtotal, taxAmount, totalAmount: subtotal + taxAmount };
}
