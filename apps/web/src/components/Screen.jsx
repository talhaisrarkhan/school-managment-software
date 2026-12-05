'use client';

import { ViewTransition } from 'react';
import { useAuth } from '@/lib/auth';
import { ROUTES } from '@/lib/routes';
import { Card, Empty, PageHeader } from './ui';

function NoAccess() {
  return (
    <>
      <PageHeader title="Not available" />
      <Card><Empty icon="lock" title="This page is not part of your portal">Use the menu to find the screens available to your role.</Empty></Card>
    </>
  );
}

/**
 * Wraps every portal page: checks the role table in lib/routes.js and animates the page
 * in and out on navigation. The API enforces the same rules; this only decides what to show.
 */
export default function Screen({ path, children }) {
  const { user } = useAuth();
  const rule = ROUTES[path];
  const allowed = !rule || (user && rule.roles.includes(user.role));
  return (
    <ViewTransition enter="page-in" exit="page-out" default="none">
      <div className="screen">{allowed ? children : <NoAccess />}</div>
    </ViewTransition>
  );
}
