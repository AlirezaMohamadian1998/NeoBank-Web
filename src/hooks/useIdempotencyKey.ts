import { useCallback, useMemo, useRef, useState } from 'react';
import { generateIdempotencyKey, isApiError } from '@/api/client';

/**
 * Manages a 32-char lowercase hex Idempotency-Key across retries.
 * - Reuses the exact same key on network errors or 503 retries.
 * - Locks the key after an uncertain failure (network drop / 503) and flags
 *   `hasUncertainFailure` so the UI advises checking Transactions before starting
 *   a different payment.
 * - Only rotates to a fresh key after a confirmed response (2xx or definitive 4xx)
 *   or when the user explicitly starts a brand-new action.
 */
export function useIdempotencyKey() {
  const keyRef = useRef<string>(generateIdempotencyKey());
  const [hasUncertainFailure, setHasUncertainFailure] = useState(false);

  const getKey = useCallback(() => keyRef.current, []);

  const handleSuccess = useCallback(() => {
    keyRef.current = generateIdempotencyKey();
    setHasUncertainFailure(false);
  }, []);

  const handleError = useCallback((error: unknown) => {
    if (isApiError(error)) {
      if (error.isDefinitiveClientError) {
        // Definitive 4xx (excluding 429): safe to rotate key for the corrected submission
        keyRef.current = generateIdempotencyKey();
        setHasUncertainFailure(false);
      } else if (error.isNetworkError || error.isUncertain) {
        // Uncertain outcome: keep exact same key locked
        setHasUncertainFailure(true);
      }
      // On 429, keep the same key as well (not uncertain, just rate limited)
    } else {
      setHasUncertainFailure(true);
    }
  }, []);

  const reset = useCallback(() => {
    keyRef.current = generateIdempotencyKey();
    setHasUncertainFailure(false);
  }, []);

  return useMemo(
    () => ({
      getKey,
      hasUncertainFailure,
      handleSuccess,
      handleError,
      reset,
    }),
    [getKey, hasUncertainFailure, handleSuccess, handleError, reset],
  );
}
