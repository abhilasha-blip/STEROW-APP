import { useEffect, useMemo, useReducer, useRef } from 'react';
import type { BookingEstimation } from '@/types/bookingDetail';
import { estimateDraftReducer, estimateTotals, initialEstimateDraft, type EstimateDraft, type EstimateTotals } from '@/utils/booking/estimateDraft';

export type EstimateDraftApi = {
  draft: EstimateDraft;
  totals: EstimateTotals;
  save: (id: string) => void;
  remove: (id: string) => void;
  restore: (id: string) => void;
};

/**
 * The customer's local edits to the estimate (Save for later / Remove / Add back), held by the Booking
 * Details screen so they survive collapsing the Estimations section and reset when the screen is opened
 * again (or another estimate arrives). Until something changes, the totals are the estimate's own
 * (backend) values; after an edit they are recomputed from the table at the estimate's tax rate.
 */
export function useEstimateDraft(estimation: BookingEstimation | null): EstimateDraftApi {
  const [draft, dispatch] = useReducer(estimateDraftReducer, estimation, initialEstimateDraft);
  const id = estimation?.id ?? null;
  const shownId = useRef(id);
  useEffect(() => {
    if (shownId.current !== id) {
      shownId.current = id;
      dispatch({ type: 'reset', estimation });
    }
  }, [id, estimation]);

  const totals = useMemo<EstimateTotals>(
    () =>
      !estimation
        ? { subtotal: 0, taxAmount: 0, totalAmount: 0 }
        : draft.edited
          ? estimateTotals(draft.lines, estimation.taxRatePercent)
          : { subtotal: estimation.subtotal, taxAmount: estimation.taxAmount, totalAmount: estimation.totalAmount },
    [draft, estimation],
  );

  return useMemo(
    () => ({
      draft,
      totals,
      save: (lineId: string) => dispatch({ type: 'save', id: lineId }),
      remove: (lineId: string) => dispatch({ type: 'remove', id: lineId }),
      restore: (lineId: string) => dispatch({ type: 'restore', id: lineId }),
    }),
    [draft, totals],
  );
}
