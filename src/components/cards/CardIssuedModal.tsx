import { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { cardsApi } from '@/api/cards';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { RetryCountdownAlert } from '@/components/RetryCountdownAlert';
import { VirtualCardVisual } from '@/components/cards/VirtualCardVisual';

export interface NewlyIssuedCard {
  kind: 'debit' | 'credit';
  cardReference: string;
  lastFourDigits?: string;
  expirationYearMonth?: string;
  currency?: string;
}

interface CardIssuedModalProps {
  card: NewlyIssuedCard | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function CardIssuedModal({
  card,
  open,
  onOpenChange,
}: CardIssuedModalProps) {
  const queryClient = useQueryClient();
  const [activated, setActivated] = useState(false);

  useEffect(() => {
    if (!open) {
      setActivated(false);
    }
  }, [open, card?.cardReference]);

  const activateMutation = useMutation({
    mutationFn: () => {
      if (!card?.cardReference) throw new Error('No card selected');
      return card.kind === 'debit'
        ? cardsApi.updateDebitCardStatus(card.cardReference, 'ACTIVE')
        : cardsApi.updateCreditCardStatus(card.cardReference, 'ACTIVE');
    },
    onSuccess: () => {
      setActivated(true);
      toast.success('Card activated and ready to spend.');
      queryClient.invalidateQueries({
        queryKey: [card?.kind === 'debit' ? 'debit-cards' : 'credit-cards'],
      });
      window.setTimeout(() => {
        onOpenChange(false);
      }, 900);
    },
  });

  const { reset: resetActivateMutation } = activateMutation;
  useEffect(() => {
    if (!open) {
      resetActivateMutation();
    }
  }, [open, resetActivateMutation]);

  if (!card) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>
            {activated ? 'Card activated' : 'Card issued — Activate now'}
          </DialogTitle>
          <DialogDescription>
            {activated
              ? `Your ${card.kind} card ending in ${card.lastFourDigits ?? ''} is now active.`
              : `Your new virtual ${card.kind} card is ready. Activate it now to start spending, or activate it later from Frozen / Inactive cards.`}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-1">
          <RetryCountdownAlert error={activateMutation.error} />

          <VirtualCardVisual
            kind={card.kind}
            lastFourDigits={card.lastFourDigits}
            expirationYearMonth={card.expirationYearMonth}
            currency={card.currency || 'USD'}
            status={activated ? 'ACTIVE' : 'INACTIVE'}
          />

          {activated && (
            <div className="flex items-center gap-2 rounded-lg border border-[#10B981]/25 bg-[rgba(16,185,129,0.12)] px-3.5 py-2.5 text-sm font-medium text-[#10B981]">
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Ready to use immediately.</span>
            </div>
          )}
        </div>

        <DialogFooter>
          {activated ? (
            <Button onClick={() => onOpenChange(false)}>Done</Button>
          ) : (
            <>
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={activateMutation.isPending}
              >
                Activate later
              </Button>
              <Button
                type="button"
                disabled={activateMutation.isPending}
                onClick={() => activateMutation.mutate()}
              >
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                {activateMutation.isPending ? 'Activating...' : 'Activate card'}
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
