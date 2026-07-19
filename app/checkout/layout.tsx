import { Suspense } from 'react';
import CheckoutPage from './checkout-page-client';

export default function CheckoutLayout({ children }: { children: React.ReactNode }) {
  return <Suspense>{children}</Suspense>;
}
