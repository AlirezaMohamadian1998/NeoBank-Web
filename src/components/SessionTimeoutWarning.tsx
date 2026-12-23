import { useCallback, useEffect, useRef, useState } from 'react';
import { Clock } from 'lucide-react';
import { toast } from 'sonner';
import { authApi } from '@/api/auth';
import { adminApi } from '@/api/admin';
import { isApiError, onApiActivity } from '@/api/client';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';

const WARNING_THRESHOLD_MS = 14 * 60 * 1000; // 14 minutes
const SESSION_TIMEOUT_MS = 15 * 60 * 1000; // 15 minutes

function formatCountdown(totalSeconds: number): string {
  const clamped = Math.max(0, totalSeconds);
  const minutes = Math.floor(clamped / 60);
  const seconds = clamped % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

interface SessionTimeoutWarningProps {
  role: 'customer' | 'admin';
  onSignOut: () => Promise<void>;
}

export function SessionTimeoutWarning({
  role,
  onSignOut,
}: SessionTimeoutWarningProps) {
  const lastActivityAtRef = useRef<number>(Date.now());
  const warningTimerRef = useRef<number | null>(null);
  const countdownIntervalRef = useRef<number | null>(null);
  const hasExpiredRef = useRef(false);

  const [warningOpen, setWarningOpen] = useState(false);
  const [remainingSeconds, setRemainingSeconds] = useState(60);
  const [isExtending, setIsExtending] = useState(false);

  const clearTimers = useCallback(() => {
    if (warningTimerRef.current !== null) {
      window.clearTimeout(warningTimerRef.current);
      warningTimerRef.current = null;
    }
    if (countdownIntervalRef.current !== null) {
      window.clearInterval(countdownIntervalRef.current);
      countdownIntervalRef.current = null;
    }
  }, []);

  const triggerExpiry = useCallback(() => {
    if (hasExpiredRef.current) return;
    hasExpiredRef.current = true;
    clearTimers();
    setWarningOpen(false);
    toast.info('You were signed out due to inactivity.');
    void onSignOut();
  }, [clearTimers, onSignOut]);

  const syncTimeoutState = useCallback(() => {
    if (hasExpiredRef.current) return;

    const elapsed = Date.now() - lastActivityAtRef.current;

    if (elapsed >= SESSION_TIMEOUT_MS) {
      triggerExpiry();
      return;
    }

    if (elapsed >= WARNING_THRESHOLD_MS) {
      if (warningTimerRef.current !== null) {
        window.clearTimeout(warningTimerRef.current);
        warningTimerRef.current = null;
      }

      const secsLeft = Math.max(
        0,
        Math.ceil((SESSION_TIMEOUT_MS - elapsed) / 1000),
      );
      if (secsLeft <= 0) {
        triggerExpiry();
        return;
      }

      setRemainingSeconds(secsLeft);
      setWarningOpen(true);

      if (countdownIntervalRef.current === null) {
        countdownIntervalRef.current = window.setInterval(() => {
          const currentElapsed = Date.now() - lastActivityAtRef.current;
          if (currentElapsed >= SESSION_TIMEOUT_MS) {
            triggerExpiry();
            return;
          }
          const nextSecs = Math.max(
            0,
            Math.ceil((SESSION_TIMEOUT_MS - currentElapsed) / 1000),
          );
          setRemainingSeconds(nextSecs);
        }, 500);
      }
      return;
    }

    // Still within the active 14-minute window — schedule a single timeout (no polling)
    if (countdownIntervalRef.current !== null) {
      window.clearInterval(countdownIntervalRef.current);
      countdownIntervalRef.current = null;
    }
    setWarningOpen(false);

    if (warningTimerRef.current !== null) {
      window.clearTimeout(warningTimerRef.current);
    }
    warningTimerRef.current = window.setTimeout(() => {
      warningTimerRef.current = null;
      syncTimeoutState();
    }, WARNING_THRESHOLD_MS - elapsed);
  }, [triggerExpiry]);

  useEffect(() => {
    lastActivityAtRef.current = Date.now();
    hasExpiredRef.current = false;
    syncTimeoutState();

    const unsubscribe = onApiActivity(() => {
      if (hasExpiredRef.current) return;
      lastActivityAtRef.current = Date.now();
      syncTimeoutState();
    });

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        syncTimeoutState();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      unsubscribe();
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      clearTimers();
    };
  }, [syncTimeoutState, clearTimers]);

  const handleStaySignedIn = async () => {
    setIsExtending(true);
    try {
      if (role === 'admin') {
        // /api/admin/outbox is intentionally not audit-logged
        await adminApi.getOutbox({ skipUnauthorizedHandler: true });
      } else {
        await authApi.getMe();
      }
      lastActivityAtRef.current = Date.now();
      hasExpiredRef.current = false;
      syncTimeoutState();
    } catch (err) {
      if (isApiError(err) && err.status === 401) {
        triggerExpiry();
      } else {
        toast.error(
          isApiError(err)
            ? err.detail
            : 'Could not refresh your session. Please try again.',
        );
      }
    } finally {
      setIsExtending(false);
    }
  };

  const handleSignOutClick = () => {
    clearTimers();
    hasExpiredRef.current = true;
    setWarningOpen(false);
    void onSignOut();
  };

  return (
    <Dialog open={warningOpen}>
      <DialogContent
        hideCloseButton
        onEscapeKeyDown={(e) => e.preventDefault()}
        onPointerDownOutside={(e) => e.preventDefault()}
        onInteractOutside={(e) => e.preventDefault()}
      >
        <DialogHeader className="pr-0">
          <div className="mb-1 flex h-10 w-10 items-center justify-center rounded-full border border-[#FBBF24]/25 bg-[#FBBF24]/10 text-[#FBBF24]">
            <Clock className="h-5 w-5" aria-hidden="true" />
          </div>
          <DialogTitle>Still there?</DialogTitle>
          <DialogDescription>
            For your security, you&apos;ll be signed out in{' '}
            <span className="font-semibold text-[#F8FAFC] tabular-nums">
              {formatCountdown(remainingSeconds)}
            </span>{' '}
            due to inactivity.
          </DialogDescription>
        </DialogHeader>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={handleSignOutClick}
            disabled={isExtending}
          >
            Sign out
          </Button>
          <Button
            type="button"
            onClick={handleStaySignedIn}
            disabled={isExtending}
          >
            {isExtending ? 'Extending session...' : 'Stay signed in'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
