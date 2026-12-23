import { useCallback, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowLeftRight,
  Bell,
  Calendar,
  CreditCard,
  FileText,
} from 'lucide-react';
import { toast } from 'sonner';
import { inboxApi, type NotificationResponse } from '@/api/inbox';
import { isApiError } from '@/api/client';
import { TransactionDetailDrawer } from '@/components/transactions/TransactionDetailDrawer';
import { AuthorizationDetailDrawer } from '@/components/cards/AuthorizationDetailDrawer';
import { StatementDetailDrawer } from '@/components/cards/StatementDetailDrawer';

export function getNotificationKindIcon(kind?: string) {
  switch (kind) {
    case 'TRANSACTION':
      return <ArrowLeftRight className="h-4 w-4" aria-hidden="true" />;
    case 'CARD_AUTHORIZATION':
    case 'CARD_AUTHORIZATION_REVERSED':
      return <CreditCard className="h-4 w-4" aria-hidden="true" />;
    case 'STATEMENT_ISSUED':
    case 'STATEMENT_DUE_SOON':
    case 'STATEMENT_DUE_TODAY':
      return <FileText className="h-4 w-4" aria-hidden="true" />;
    case 'INSTALLMENT_DUE_SOON':
      return <Calendar className="h-4 w-4" aria-hidden="true" />;
    case 'COLLECTION_FAILED':
      return (
        <AlertTriangle className="h-4 w-4 text-[#FB7185]" aria-hidden="true" />
      );
    default:
      return <Bell className="h-4 w-4" aria-hidden="true" />;
  }
}

export function NotificationUnreadDot() {
  return (
    <span
      className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full bg-[#38BDF8] ring-2 ring-[#111827]"
      aria-label="Unread"
    />
  );
}

export interface NotificationDetailDrawersProps {
  selectedTxRef: string | null;
  selectedAuthRef: string | null;
  selectedStatementRef: string | null;
  onSelectTxRef: (ref: string | null) => void;
  onSelectAuthRef: (ref: string | null) => void;
  onSelectStatementRef: (ref: string | null) => void;
}

export function NotificationDetailDrawers({
  selectedTxRef,
  selectedAuthRef,
  selectedStatementRef,
  onSelectTxRef,
  onSelectAuthRef,
  onSelectStatementRef,
}: NotificationDetailDrawersProps) {
  return (
    <>
      <TransactionDetailDrawer
        transactionReference={selectedTxRef}
        open={Boolean(selectedTxRef)}
        onOpenChange={(open) => {
          if (!open) onSelectTxRef(null);
        }}
        onSelectReference={(ref) => onSelectTxRef(ref)}
      />

      <AuthorizationDetailDrawer
        authorizationReference={selectedAuthRef}
        open={Boolean(selectedAuthRef)}
        onOpenChange={(open) => {
          if (!open) onSelectAuthRef(null);
        }}
        onSelectTransaction={(txRef) => {
          onSelectAuthRef(null);
          onSelectTxRef(txRef);
        }}
      />

      <StatementDetailDrawer
        statementReference={selectedStatementRef}
        open={Boolean(selectedStatementRef)}
        onOpenChange={(open) => {
          if (!open) onSelectStatementRef(null);
        }}
        onSelectTransaction={(txRef) => {
          onSelectStatementRef(null);
          onSelectTxRef(txRef);
        }}
      />
    </>
  );
}

export function useNotificationActions() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [selectedTxRef, setSelectedTxRef] = useState<string | null>(null);
  const [selectedAuthRef, setSelectedAuthRef] = useState<string | null>(null);
  const [selectedStatementRef, setSelectedStatementRef] = useState<
    string | null
  >(null);

  const markReadMutation = useMutation({
    mutationFn: (ref: string) => inboxApi.markRead(ref),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['inbox'] });
    },
    onError: (err) => {
      if (isApiError(err)) toast.error(err.detail);
    },
  });

  const markAllReadMutation = useMutation({
    mutationFn: inboxApi.markAllRead,
    onSuccess: () => {
      toast.success('All notifications marked as read.');
      queryClient.invalidateQueries({ queryKey: ['inbox'] });
    },
    onError: (err) => {
      if (isApiError(err)) toast.error(err.detail);
    },
  });

  const { mutate: markRead } = markReadMutation;

  const openNotification = useCallback(
    (item: NotificationResponse) => {
      if (!item.readAt && item.notificationReference) {
        markRead(item.notificationReference);
      }
      const target = item.targetReference;
      if (!target) return;

      switch (item.kind) {
        case 'TRANSACTION':
          setSelectedTxRef(target);
          break;
        case 'CARD_AUTHORIZATION':
        case 'CARD_AUTHORIZATION_REVERSED':
          setSelectedAuthRef(target);
          break;
        case 'STATEMENT_ISSUED':
        case 'STATEMENT_DUE_SOON':
        case 'STATEMENT_DUE_TODAY':
          setSelectedStatementRef(target);
          break;
        case 'INSTALLMENT_DUE_SOON':
        case 'COLLECTION_FAILED':
          navigate(`/loans/${encodeURIComponent(target)}`);
          break;
        default:
          break;
      }
    },
    [markRead, navigate],
  );

  const drawerProps: NotificationDetailDrawersProps = {
    selectedTxRef,
    selectedAuthRef,
    selectedStatementRef,
    onSelectTxRef: setSelectedTxRef,
    onSelectAuthRef: setSelectedAuthRef,
    onSelectStatementRef: setSelectedStatementRef,
  };

  return {
    markReadMutation,
    markAllReadMutation,
    openNotification,
    drawerProps,
  };
}
