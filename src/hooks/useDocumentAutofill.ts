import { useCallback, useEffect, useRef, useState } from 'react';
import { ocrService } from '@/api/services/ocr.service';
import type { LocalFile } from '@/api/services/storage.service';
import { mergeAutofill, type AutofillDocType, type AutofillField, type AutofillValues } from '@/utils/documentAutofill';

export type AutofillState =
  | { phase: 'idle' }
  /** "Reading your document..." (spinner on the card; Save disabled). */
  | { phase: 'reading' }
  /**
   * The review form, every field editable. `filled`: read into an empty field ("Auto-filled – please
   * check"). `scanned`: read values that differ from what the user typed ("Use scanned value").
   * `manual`: nothing could be read (or the type isn't confirmed): "We couldn't read this document.
   * Please enter the details." with the values as they were.
   */
  | { phase: 'review'; values: AutofillValues; filled: AutofillField[]; scanned: AutofillValues; manual: boolean };

/**
 * Autofill from an uploaded document: after a file is picked → reading → a review form pre-filled with
 * what was read (each field editable) → Confirm hands the values back. The OCR flag off → nothing
 * happens (`start` resolves false) and the user fills the form as before. A timeout, an unreadable
 * document, nothing read or an unconfirmed document type → the same form in manual mode.
 */
export function useDocumentAutofill(docType: AutofillDocType) {
  const [state, setState] = useState<AutofillState>({ phase: 'idle' });
  const abort = useRef<AbortController | null>(null);

  useEffect(() => () => abort.current?.abort(), []);

  /** Reads `file`; `current` = the form's values now (a typed value is never replaced on its own). */
  const start = useCallback(
    async (file: LocalFile, current: AutofillValues): Promise<boolean> => {
      if (!ocrService.isAvailable(docType)) {
        return false;
      }
      abort.current?.abort();
      const controller = new AbortController();
      abort.current = controller;
      setState({ phase: 'reading' });
      const result = await ocrService.read(docType, file, { signal: controller.signal });
      if (controller.signal.aborted) {
        return false;
      }
      if (result.status === 'ok') {
        setState({ phase: 'review', ...mergeAutofill(current, result.fields), manual: false });
        return true;
      }
      if (result.status === 'unavailable') {
        setState({ phase: 'idle' });
        return false;
      }
      setState({ phase: 'review', values: current, filled: [], scanned: {}, manual: true });
      return true;
    },
    [docType],
  );

  /** Closes the review form (Confirm or dismiss); a read in progress is dropped. */
  const close = useCallback(() => {
    abort.current?.abort();
    setState({ phase: 'idle' });
  }, []);

  return { state, start, close, reading: state.phase === 'reading' };
}

/** The review sheet's props from the hook's state (closed unless reviewing). */
export function autofillSheetProps(state: AutofillState) {
  return state.phase === 'review'
    ? { visible: true, values: state.values, filled: state.filled, scanned: state.scanned, manual: state.manual }
    : { visible: false, values: {}, filled: [], scanned: {}, manual: false };
}
