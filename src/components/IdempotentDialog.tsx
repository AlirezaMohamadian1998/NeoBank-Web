import React, { useCallback, useEffect, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogDismissDisabledContext,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';

interface IdempotentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** True while the idempotent submission request is in flight. */
  pending: boolean;
  /** True when an idempotent submission failed with an uncertain outcome. */
  locked: boolean;
  children: React.ReactNode;
}

/**
 * Wraps a Radix Dialog for forms that use an Idempotency-Key.
 * - While `pending` is true, blocks all user-initiated dismissal (Cancel,
 *   Escape, X button, outside click) and disables the X close button so the
 *   in-flight Idempotency-Key cannot be discarded.
 * - When `locked` is true (after an uncertain failure such as a network drop or
 *   5xx response), intercepts Cancel (via DialogClose), Escape, X, and clicking
 *   outside to confirm before discarding the locked Idempotency-Key.
 * - When neither `pending` nor `locked`, closes immediately with no confirmation.
 */
export function IdempotentDialog({
  open,
  onOpenChange,
  pending,
  locked,
  children,
}: IdempotentDialogProps) {
  const [confirmOpen, setConfirmOpen] = useState(false);

  useEffect(() => {
    if (!open || !locked || pending) {
      setConfirmOpen(false);
    }
  }, [open, locked, pending]);

  const handleOpenChange = useCallback(
    (nextOpen: boolean) => {
      if (!nextOpen && pending) {
        return;
      }
      if (!nextOpen && locked) {
        setConfirmOpen(true);
        return;
      }
      setConfirmOpen(false);
      onOpenChange(nextOpen);
    },
    [pending, locked, onOpenChange],
  );

  const handleCloseAnyway = useCallback(() => {
    setConfirmOpen(false);
    onOpenChange(false);
  }, [onOpenChange]);

  return (
    <>
      <DialogDismissDisabledContext.Provider value={pending}>
        <Dialog open={open} onOpenChange={handleOpenChange}>
          {children}
        </Dialog>
      </DialogDismissDisabledContext.Provider>

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent
          className="max-w-md z-[60]"
          overlayClassName="z-[60]"
          hideCloseButton
        >
          <DialogHeader className="pr-0">
            <div className="mb-1 flex h-10 w-10 items-center justify-center rounded-full border border-[#FBBF24]/25 bg-[#FBBF24]/10 text-[#FBBF24]">
              <AlertTriangle className="h-5 w-5" aria-hidden="true" />
            </div>
            <DialogTitle>Close without confirming?</DialogTitle>
            <DialogDescription>
              This payment may have gone through. Check Transactions before you
              send it again.
            </DialogDescription>
          </DialogHeader>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={handleCloseAnyway}
            >
              Close anyway
            </Button>
            <Button type="button" onClick={() => setConfirmOpen(false)}>
              Keep form open
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
