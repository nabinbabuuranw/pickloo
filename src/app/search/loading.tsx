import { SkeletonCollectionPage } from "@/components/skeleton";
import { SkeletonGate } from "@/components/skeleton-gate";

export default function Loading() {
  return <SkeletonGate><SkeletonCollectionPage /></SkeletonGate>;
}
