import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Activity,
  ChevronLeft,
  ChevronRight,
  KeyRound,
  Laptop,
  LogOut,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import { toast } from 'sonner';
import { authApi, type SessionResponse } from '@/api/auth';
import {
  auditApi,
  parseAuditDetails,
  type AuditEventResponse,
} from '@/api/audit';
import { isApiError } from '@/api/client';
import { useAuth } from '@/auth/AuthContext';
import { formatTimestamp } from '@/lib/format';
import {
  getAuditEventTypeLabel,
  getAuditTargetTypeLabel,
} from '@/lib/enums';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { PasswordInput } from '@/components/ui/password-input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Skeleton } from '@/components/ui/skeleton';
import { FieldError } from '@/components/FieldError';
import { RetryCountdownAlert } from '@/components/RetryCountdownAlert';
import { EmptyState } from '@/components/EmptyState';

const AUDIT_PAGE_SIZE = 15;

function describeUserAgent(ua: string | null | undefined): {
  label: string;
  isMobile: boolean;
} {
  if (!ua) return { label: 'Unknown browser or device', isMobile: false };
  const isMobile = /Mobile|Android|iPhone|iPad/i.test(ua);

  let browser = 'Browser';
  if (/Edg\//i.test(ua)) browser = 'Microsoft Edge';
  else if (/Chrome\//i.test(ua) && !/Chromium/i.test(ua)) browser = 'Google Chrome';
  else if (/Firefox\//i.test(ua)) browser = 'Mozilla Firefox';
  else if (/Safari\//i.test(ua) && !/Chrome/i.test(ua)) browser = 'Safari';
  else if (/curl/i.test(ua)) browser = 'curl';

  let os = '';
  if (/Windows/i.test(ua)) os = 'Windows';
  else if (/Mac OS X|Macintosh/i.test(ua)) os = 'macOS';
  else if (/iPhone|iPad/i.test(ua)) os = 'iOS';
  else if (/Android/i.test(ua)) os = 'Android';
  else if (/Linux/i.test(ua)) os = 'Linux';

  return {
    label: os ? `${browser} on ${os}` : browser,
    isMobile,
  };
}

export function SecurityPage() {
  const { customer } = useAuth();
  const queryClient = useQueryClient();

  const [activeTab, setActiveTab] = useState<'sessions' | 'audit'>('sessions');
  const [auditPage, setAuditPage] = useState(0);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const sessionsQuery = useQuery({
    queryKey: ['auth', 'sessions'],
    queryFn: authApi.listSessions,
  });

  const auditQuery = useQuery({
    queryKey: ['audit', 'me', auditPage],
    queryFn: () =>
      auditApi.listMyEvents({ page: auditPage, size: AUDIT_PAGE_SIZE }),
    enabled: activeTab === 'audit',
  });

  const revokeOneMutation = useMutation({
    mutationFn: (id: string) => authApi.revokeSession(id),
    onSuccess: () => {
      toast.success('Session signed out.');
      queryClient.invalidateQueries({ queryKey: ['auth', 'sessions'] });
    },
    onError: (err) => {
      if (isApiError(err)) toast.error(err.detail);
    },
  });

  const revokeOthersMutation = useMutation({
    mutationFn: () => authApi.revokeOtherSessions(),
    onSuccess: () => {
      toast.success('All other sessions have been signed out.');
      queryClient.invalidateQueries({ queryKey: ['auth', 'sessions'] });
    },
    onError: (err) => {
      if (isApiError(err)) toast.error(err.detail);
    },
  });

  const changePasswordMutation = useMutation({
    mutationFn: () =>
      authApi.changePassword({
        currentPassword,
        newPassword,
      }),
    onSuccess: () => {
      toast.success('Password updated. Other sessions have been signed out.');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setLocalError(null);
      queryClient.invalidateQueries({ queryKey: ['auth', 'sessions'] });
    },
  });

  const pwFieldErrors = isApiError(changePasswordMutation.error)
    ? changePasswordMutation.error.errors
    : {};

  const handlePasswordSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setShowCurrentPassword(false);
    setShowNewPassword(false);
    setLocalError(null);
    if (newPassword.length < 12) {
      setLocalError('New password must be at least 12 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setLocalError('New passwords do not match.');
      return;
    }
    changePasswordMutation.mutate();
  };

  const sessions = sessionsQuery.data ?? [];
  const otherSessionCount = sessions.filter((s) => !s.current).length;

  const auditEvents = auditQuery.data?.content ?? [];
  const auditPageInfo = auditQuery.data?.page;
  const auditTotalPages = auditPageInfo?.totalPages ?? 1;
  const auditTotalElements = auditPageInfo?.totalElements ?? 0;

  useEffect(() => {
    if (
      auditPageInfo?.totalPages !== undefined &&
      auditPageInfo.totalPages > 0 &&
      auditPage >= auditPageInfo.totalPages
    ) {
      setAuditPage(auditPageInfo.totalPages - 1);
    }
  }, [auditPage, auditPageInfo?.totalPages]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-[#F8FAFC]">
          Security &amp; Sessions
        </h1>
        <p className="mt-1 text-sm text-[#94A3B8]">
          Manage your password, active signed-in devices, and security activity
          for <span className="font-medium text-[#F8FAFC]">{customer?.email}</span>.
        </p>
      </div>

      <Tabs
        value={activeTab}
        onValueChange={(next) =>
          setActiveTab(next === 'audit' ? 'audit' : 'sessions')
        }
      >
        <TabsList>
          <TabsTrigger value="sessions">Sessions &amp; Password</TabsTrigger>
          <TabsTrigger value="audit">Activity &amp; Audit Log</TabsTrigger>
        </TabsList>

        <TabsContent value="sessions" className="space-y-6">
          {/* Active Sessions */}
          <Card>
            <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <ShieldCheck
                    className="h-4 w-4 text-[#94A3B8]"
                    aria-hidden="true"
                  />
                  Active sessions
                </CardTitle>
                <CardDescription className="mt-1">
                  Devices currently signed in to your NeoBank account.
                </CardDescription>
              </div>
              {otherSessionCount > 0 && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => revokeOthersMutation.mutate()}
                  disabled={revokeOthersMutation.isPending}
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  {revokeOthersMutation.isPending
                    ? 'Signing out...'
                    : `Sign out ${otherSessionCount} other ${otherSessionCount === 1 ? 'session' : 'sessions'}`}
                </Button>
              )}
            </CardHeader>
            <CardContent>
              {sessionsQuery.isLoading ? (
                <div className="space-y-3">
                  <Skeleton className="h-16 w-full rounded-lg" />
                  <Skeleton className="h-16 w-full rounded-lg" />
                </div>
              ) : sessionsQuery.isError ? (
                <RetryCountdownAlert
                  error={sessionsQuery.error}
                  onRetry={() => void sessionsQuery.refetch()}
                  isRetrying={sessionsQuery.isFetching}
                />
              ) : sessions.length === 0 ? (
                <EmptyState
                  icon={<Laptop className="h-5 w-5" />}
                  title="No active sessions found"
                  description="Active signed-in devices will appear here."
                />
              ) : (
                <div className="divide-y divide-white/[0.08] rounded-lg border border-white/[0.08]">
                  {sessions.map((session: SessionResponse) => {
                    const { label, isMobile } = describeUserAgent(
                      session.userAgent,
                    );
                    const isRevoking =
                      revokeOneMutation.isPending &&
                      revokeOneMutation.variables === session.id;
                    return (
                      <div
                        key={session.id}
                        className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="flex items-start gap-3 min-w-0">
                          <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#161F31] text-[#94A3B8]">
                            {isMobile ? (
                              <Smartphone className="h-4 w-4" aria-hidden="true" />
                            ) : (
                              <Laptop className="h-4 w-4" aria-hidden="true" />
                            )}
                          </div>
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-sm font-medium text-[#F8FAFC]">
                                {label}
                              </span>
                              {session.current && (
                                <Badge variant="emerald">Current session</Badge>
                              )}
                            </div>
                            <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#94A3B8] tabular-nums">
                              <span>
                                Signed in {formatTimestamp(session.signedInAt)}
                              </span>
                              <span>
                                Last active {formatTimestamp(session.lastActiveAt)}
                              </span>
                            </div>
                            {session.userAgent && (
                              <p
                                className="truncate text-xs text-[#94A3B8]/80 max-w-xl"
                                title={session.userAgent}
                              >
                                {session.userAgent}
                              </p>
                            )}
                          </div>
                        </div>

                        {!session.current && session.id && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => revokeOneMutation.mutate(session.id!)}
                            disabled={isRevoking}
                            className="shrink-0 self-start sm:self-center"
                          >
                            {isRevoking ? 'Revoking...' : 'Revoke'}
                          </Button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Change Password */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <KeyRound
                  className="h-4 w-4 text-[#94A3B8]"
                  aria-hidden="true"
                />
                Change password
              </CardTitle>
              <CardDescription>
                Updating your password keeps this session signed in and signs out
                all other devices.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form
                onSubmit={handlePasswordSubmit}
                className="max-w-md space-y-4"
                noValidate
              >
                <RetryCountdownAlert error={changePasswordMutation.error} />

                <div className="space-y-1.5">
                  <Label htmlFor="current-password">Current password</Label>
                  <PasswordInput
                    id="current-password"
                    autoComplete="current-password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    visible={showCurrentPassword}
                    onVisibleChange={setShowCurrentPassword}
                    aria-invalid={Boolean(pwFieldErrors.currentPassword)}
                    required
                  />
                  <FieldError message={pwFieldErrors.currentPassword} />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="new-password">New password</Label>
                  <PasswordInput
                    id="new-password"
                    autoComplete="new-password"
                    placeholder="At least 12 characters"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    visible={showNewPassword}
                    onVisibleChange={setShowNewPassword}
                    aria-invalid={Boolean(pwFieldErrors.newPassword || localError)}
                    required
                  />
                  <p className="text-xs text-[#94A3B8]">
                    Must be at least 12 characters and differ from your current
                    password.
                  </p>
                  <FieldError message={pwFieldErrors.newPassword} />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="confirm-new-password">
                    Confirm new password
                  </Label>
                  <PasswordInput
                    id="confirm-new-password"
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    visible={showNewPassword}
                    showToggle={false}
                    aria-invalid={Boolean(localError)}
                    required
                  />
                  <FieldError message={localError ?? undefined} />
                </div>

                <Button
                  type="submit"
                  disabled={changePasswordMutation.isPending}
                >
                  {changePasswordMutation.isPending
                    ? 'Updating...'
                    : 'Update password'}
                </Button>
              </form>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Activity & Audit Log Tab */}
        <TabsContent value="audit" className="space-y-4">
          <Card className="overflow-hidden">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Activity
                  className="h-4 w-4 text-[#94A3B8]"
                  aria-hidden="true"
                />
                Security &amp; account audit log
              </CardTitle>
              <CardDescription>
                An immutable record of sign-ins, security changes, and account
                lifecycle actions.
              </CardDescription>
            </CardHeader>

            <CardContent className="p-0">
              {auditQuery.isLoading ? (
                <div className="p-6 space-y-3">
                  <Skeleton className="h-16 w-full rounded-lg" />
                  <Skeleton className="h-16 w-full rounded-lg" />
                  <Skeleton className="h-16 w-full rounded-lg" />
                </div>
              ) : auditQuery.isError ? (
                <div className="p-6">
                  <RetryCountdownAlert
                    error={auditQuery.error}
                    onRetry={() => void auditQuery.refetch()}
                    isRetrying={auditQuery.isFetching}
                  />
                </div>
              ) : auditEvents.length === 0 ? (
                <div className="p-6">
                  <EmptyState
                    className="border-0 py-8"
                    icon={<Activity className="h-5 w-5" />}
                    title="No audit events yet"
                    description="Sign-ins, password updates, card status changes, and account updates will be recorded here."
                  />
                </div>
              ) : (
                <>
                  <div className="divide-y divide-white/[0.08] border-t border-white/[0.08]">
                    {auditEvents.map((ev: AuditEventResponse, idx) => {
                      const detailEntries = parseAuditDetails(ev.details);
                      const uaSummary = ev.userAgent
                        ? describeUserAgent(ev.userAgent).label
                        : null;
                      return (
                        <div
                          key={`${ev.occurredAt}-${ev.eventType}-${idx}`}
                          className="p-4 space-y-2"
                        >
                          <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-sm font-medium text-[#F8FAFC]">
                                {getAuditEventTypeLabel(ev.eventType)}
                              </span>
                              {ev.targetType && (
                                <span className="rounded-full border border-white/10 bg-white/[0.04] px-2 py-0.5 text-xs text-[#94A3B8]">
                                  {getAuditTargetTypeLabel(ev.targetType)}
                                  {ev.targetReference
                                    ? ` · ${ev.targetReference.slice(0, 14)}`
                                    : ''}
                                </span>
                              )}
                            </div>
                            <span className="text-xs text-[#94A3B8] tabular-nums shrink-0">
                              {formatTimestamp(ev.occurredAt)}
                            </span>
                          </div>

                          {detailEntries.length > 0 && (
                            <div className="flex flex-wrap gap-2">
                              {detailEntries.map((entry) => (
                                <span
                                  key={entry.key}
                                  className="inline-flex items-center gap-1.5 rounded-md border border-white/[0.08] bg-[#161F31] px-2.5 py-1 text-xs tabular-nums"
                                >
                                  <span className="text-[#94A3B8]">
                                    {entry.label}:
                                  </span>
                                  {entry.from !== undefined ||
                                  entry.to !== undefined ? (
                                    <span className="font-medium text-[#F8FAFC]">
                                      {entry.from ?? '—'} → {entry.to ?? '—'}
                                    </span>
                                  ) : (
                                    <span className="font-medium text-[#F8FAFC]">
                                      {entry.value}
                                    </span>
                                  )}
                                </span>
                              ))}
                            </div>
                          )}

                          <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#94A3B8]/90 tabular-nums">
                            {ev.ip && <span>IP {ev.ip}</span>}
                            {uaSummary && (
                              <span title={ev.userAgent ?? undefined}>
                                {uaSummary}
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {auditTotalPages > 1 && (
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.08] px-4 py-3 text-xs text-[#94A3B8]">
                      <span className="tabular-nums">
                        Showing {auditEvents.length} of {auditTotalElements}{' '}
                        events · Page {auditPage + 1} of{' '}
                        {Math.max(1, auditTotalPages)}
                      </span>
                      <div className="flex items-center gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={auditPage === 0}
                          onClick={() =>
                            setAuditPage((p) => Math.max(0, p - 1))
                          }
                        >
                          <ChevronLeft
                            className="h-3.5 w-3.5"
                            aria-hidden="true"
                          />
                          Previous
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={auditPage + 1 >= auditTotalPages}
                          onClick={() => setAuditPage((p) => p + 1)}
                        >
                          Next
                          <ChevronRight
                            className="h-3.5 w-3.5"
                            aria-hidden="true"
                          />
                        </Button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
