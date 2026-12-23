import React, { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { accountsApi } from '@/api/accounts';
import { isApiError } from '@/api/client';
import { CURRENCIES, type CurrencyCode } from '@/lib/format';
import { CURRENCY_LABELS } from '@/lib/enums';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { FieldError } from '@/components/FieldError';
import { RetryCountdownAlert } from '@/components/RetryCountdownAlert';

interface OpenAccountModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function OpenAccountModal({ open, onOpenChange }: OpenAccountModalProps) {
  const queryClient = useQueryClient();
  const [accountType, setAccountType] = useState<'CURRENT' | 'SAVINGS'>('CURRENT');
  const [currency, setCurrency] = useState<CurrencyCode>('USD');
  const [name, setName] = useState('');

  const mutation = useMutation({
    mutationFn: () =>
      accountsApi.create({
        accountType,
        currency,
        name: name.trim() || undefined,
      }),
    onSuccess: (created) => {
      toast.success(
        `${created.accountType === 'SAVINGS' ? 'Savings' : 'Current'} account opened (${created.currency}).`,
      );
      queryClient.invalidateQueries({ queryKey: ['accounts'] });
      setName('');
      onOpenChange(false);
    },
  });

  const { reset: resetMutation } = mutation;
  useEffect(() => {
    if (!open) {
      resetMutation();
    }
  }, [open, resetMutation]);

  const fieldErrors = isApiError(mutation.error) ? mutation.error.errors : {};

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    mutation.mutate();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Open a deposit account</DialogTitle>
          <DialogDescription>
            Choose an account type and currency. The account currency cannot be changed
            after opening.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <RetryCountdownAlert error={mutation.error} />

          <div className="space-y-1.5">
            <Label htmlFor="open-account-type">Account type</Label>
            <Select
              value={accountType}
              onValueChange={(v) => setAccountType(v as 'CURRENT' | 'SAVINGS')}
            >
              <SelectTrigger id="open-account-type">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="CURRENT">Current account (everyday spending)</SelectItem>
                <SelectItem value="SAVINGS">Savings account (earns tiered interest)</SelectItem>
              </SelectContent>
            </Select>
            <FieldError message={fieldErrors.accountType} />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="open-account-currency">Currency</Label>
            <Select
              value={currency}
              onValueChange={(v) => setCurrency(v as CurrencyCode)}
            >
              <SelectTrigger id="open-account-currency">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {CURRENCIES.map((code) => (
                  <SelectItem key={code} value={code}>
                    {CURRENCY_LABELS[code]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <FieldError message={fieldErrors.currency} />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="open-account-name">Account name (optional)</Label>
            <Input
              id="open-account-name"
              placeholder={accountType === 'SAVINGS' ? 'e.g. Emergency fund' : 'e.g. Daily spending'}
              maxLength={80}
              value={name}
              onChange={(e) => setName(e.target.value)}
              aria-invalid={Boolean(fieldErrors.name)}
            />
            <FieldError message={fieldErrors.name} />
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={mutation.isPending}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending ? 'Opening...' : 'Open account'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
