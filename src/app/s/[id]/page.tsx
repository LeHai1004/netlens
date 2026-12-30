import { Suspense } from 'react';
import { SnapshotViewer } from '@/components/share/SnapshotViewer';

export default function SharedSnapshotPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-canvas px-6 py-10 text-sm text-zinc-400">
          Loading shared snapshot...
        </div>
      }
    >
      <SnapshotViewer />
    </Suspense>
  );
}
