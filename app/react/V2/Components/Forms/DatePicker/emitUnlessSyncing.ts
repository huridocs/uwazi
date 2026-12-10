import type { MutableRefObject } from 'react';

const emitUnlessSyncing = (
  syncingRef: MutableRefObject<boolean>,
  handler: ((timestamp: number | null) => void) | undefined,
  timestamp: number | null
) => {
  if (syncingRef.current) {
    return;
  }
  handler?.(timestamp);
};

export { emitUnlessSyncing };
