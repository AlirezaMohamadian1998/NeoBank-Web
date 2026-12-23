import { useEffect } from 'react';
import { matchPath, useLocation } from 'react-router-dom';

const STATIC_TITLES: Record<string, string> = {
  '/': 'NeoBank — Core Banking Portfolio',
  '/login': 'Sign in — NeoBank',
  '/signup': 'Open an account — NeoBank',
  '/signup/complete': 'Complete signup — NeoBank',
  '/forgot-password': 'Forgot password — NeoBank',
  '/reset-password': 'Reset password — NeoBank',
  '/dashboard': 'Overview — NeoBank',
  '/accounts': 'Accounts — NeoBank',
  '/cards': 'Cards — NeoBank',
  '/cards/all': 'All Cards — NeoBank',
  '/loans': 'Loans — NeoBank',
  '/applications': 'Applications — NeoBank',
  '/inbox': 'Inbox — NeoBank',
  '/merchant': 'Merchant — NeoBank',
  '/security': 'Security & Sessions — NeoBank',
  '/admin/login': 'Admin · Sign in — NeoBank',
  '/admin/applications': 'Admin · Applications — NeoBank',
  '/admin/customers': 'Admin · Customers — NeoBank',
  '/admin/finance': 'Admin · Finance — NeoBank',
  '/admin/audit-log': 'Admin · Audit Log — NeoBank',
  '/admin/operations': 'Admin · Operations — NeoBank',
};

function resolveDocumentTitle(pathname: string, search: string): string {
  if (pathname === '/transactions') {
    const params = new URLSearchParams(search);
    const tab = params.get('tab');
    if (tab === 'holds' || tab === 'authorizations') {
      return 'Card Authorizations — NeoBank';
    }
    return 'Transactions — NeoBank';
  }

  if (STATIC_TITLES[pathname]) {
    return STATIC_TITLES[pathname];
  }

  if (matchPath('/credit-accounts/:accountNumber', pathname)) {
    return 'Credit Account — NeoBank';
  }
  if (matchPath('/loans/:loanReference', pathname)) {
    return 'Loan Details — NeoBank';
  }
  if (matchPath('/admin/applications/:applicationReference', pathname)) {
    return 'Admin · Application Review — NeoBank';
  }
  if (matchPath('/admin/customers/:customerReference', pathname)) {
    return 'Admin · Customer Inspector — NeoBank';
  }
  if (pathname.startsWith('/admin')) {
    return 'Admin Console — NeoBank';
  }

  return 'NeoBank — Digital Banking';
}

export function DocumentTitle() {
  const { pathname, search } = useLocation();

  useEffect(() => {
    document.title = resolveDocumentTitle(pathname, search);
  }, [pathname, search]);

  return null;
}
