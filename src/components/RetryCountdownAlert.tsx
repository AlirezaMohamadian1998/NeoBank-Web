import { useEffect, useState } from 'react';
import { AlertTriangle, Clock, RefreshCw } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { isApiError } from '@/api/client';

interface RetryCountdownAlertProps {
  error: unknown;
  hasUncertainFailure?: boolean;
  onCountdownEnd?: () => void;
  /** Optional reload handler for read-only page/list/drawer queries (never pass on payment forms). */
  onRetry?: () => void;
  isRetrying?: boolean;
}

export function RetryCountdownAlert({
  error,
  hasUncertainFailure = false,
  onCountdownEnd,
  onRetry,
  isRetrying = false,
}: RetryCountdownAlertProps) {
  const apiError = isApiError(error) ? error : null;
  const initialSeconds =
    apiError?.status === 429 ? (apiError.retryAfterSeconds ?? 15) : 0;

  const [countdown, setCountdown] = useState(initialSeconds);

  useEffect(() => {
    if (apiError?.status !== 429) {
      setCountdown(0);
      return;
    }
    const start = apiError.retryAfterSeconds ?? 15;
    setCountdown(start);
    if (start <= 0) return;

    const timer = window.setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          onCountdownEnd?.();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [apiError, onCountdownEnd]);

  if (!error && !hasUncertainFailure) return null;

  const renderRetryButton = () => {
    if (!onRetry) return null;
    return (
      <div className="mt-2.5">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onRetry}
          disabled={isRetrying}
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${isRetrying ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          {isRetrying ? 'Trying again...' : 'Try again'}
        </Button>
      </div>
    );
  };

  if (apiError?.status === 429) {
    return (
      <Alert variant="warning">
        <Clock className="h-4 w-4" aria-hidden="true" />
        <AlertTitle>Too many attempts</AlertTitle>
        <AlertDescription>
          <p>
            {apiError.detail}{' '}
            {countdown > 0 ? (
              <span className="font-medium tabular-nums">
                Try again in {countdown}s.
              </span>
            ) : (
              <span className="font-medium">You can try again now.</span>
            )}
          </p>
          {countdown <= 0 && renderRetryButton()}
        </AlertDescription>
      </Alert>
    );
  }

  if (hasUncertainFailure) {
    return (
      <Alert variant="warning">
        <AlertTriangle className="h-4 w-4" aria-hidden="true" />
        <AlertTitle>
          {apiError && !apiError.isNetworkError
            ? 'Request could not be confirmed'
            : 'Connection interrupted'}
        </AlertTitle>
        <AlertDescription className="space-y-1">
          <p>
            {apiError?.detail ||
              'We could not confirm whether this request completed.'}
          </p>
          <p>
            You can safely retry the exact same submission, or check{' '}
            <Link
              to="/transactions"
              className="font-medium underline underline-offset-2"
            >
              Transactions
            </Link>{' '}
            before starting a different payment.
          </p>
        </AlertDescription>
      </Alert>
    );
  }

  if (apiError) {
    // Only show top-level alert if there is a detail message (or no field errors)
    const hasFieldErrors = Object.keys(apiError.errors).length > 0;
    if (!apiError.detail && hasFieldErrors) return null;

    return (
      <Alert variant="destructive">
        <AlertTriangle className="h-4 w-4" aria-hidden="true" />
        <AlertTitle>{apiError.title}</AlertTitle>
        <AlertDescription>
          <p>{apiError.detail}</p>
          {renderRetryButton()}
        </AlertDescription>
      </Alert>
    );
  }

  return (
    <Alert variant="destructive">
      <AlertTriangle className="h-4 w-4" aria-hidden="true" />
      <AlertTitle>Something went wrong</AlertTitle>
      <AlertDescription>
        <p>
          {error instanceof Error
            ? error.message
            : 'An unexpected error occurred.'}
        </p>
        {renderRetryButton()}
      </AlertDescription>
    </Alert>
  );
}
