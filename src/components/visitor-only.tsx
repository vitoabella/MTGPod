import type { ReactNode } from "react";

import { useSession } from "@/lib/auth-client";

/**
 * Draws its children only for a visitor who is not signed in: the parts of the
 * site that belong to its front door, such as the demo pod and the link to the
 * Pods board. Nothing is drawn until the answer arrives, so a visitor's control
 * never flashes in front of an account and then leaves.
 *
 * The demo pages make no session request and so do not use this: there, what a
 * visitor sees is simply drawn.
 */
export function VisitorOnly({ children }: { children: ReactNode }) {
  const { data: session, isPending } = useSession();
  if (isPending || session?.user) return null;
  return <>{children}</>;
}
