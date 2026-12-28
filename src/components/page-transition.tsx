import { ViewTransition, type ReactNode } from "react";
export function PageTransition({ children }: { children: ReactNode }) {
  return <ViewTransition enter="page-fade" default="none">{children}</ViewTransition>;
}
