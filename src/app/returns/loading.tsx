import { SkeletonPolicyPage } from "@/components/skeleton";
import { SkeletonGate } from "@/components/skeleton-gate";

export default function Loading() {
  return <SkeletonGate><SkeletonPolicyPage cards={2} /></SkeletonGate>;
}
