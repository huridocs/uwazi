import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';

type NestedGroupsExpansion = {
  generation: number;
  open: boolean;
};

const NestedGroupsExpansionContext = createContext<NestedGroupsExpansion>({
  generation: 0,
  open: false,
});

const useNestedGroupsExpansionControls = () => {
  const [expansion, setExpansion] = useState<NestedGroupsExpansion>({
    generation: 0,
    open: false,
  });

  const expandAll = useCallback(() => {
    setExpansion(current => ({ generation: current.generation + 1, open: true }));
  }, []);

  const collapseAll = useCallback(() => {
    setExpansion(current => ({ generation: current.generation + 1, open: false }));
  }, []);

  return { expansion, expandAll, collapseAll };
};

const NestedGroupsExpansionProvider = ({
  value,
  children,
}: {
  value: NestedGroupsExpansion;
  children: ReactNode;
}) => (
  <NestedGroupsExpansionContext.Provider value={value}>
    {children}
  </NestedGroupsExpansionContext.Provider>
);

const sortedKey = (ids: string[]) => [...ids].sort().join('\0');

const idsFromKey = (key: string) => (key.length ? key.split('\0') : []);

const withOpened = (current: Record<string, boolean>, ids: string[], reopen: boolean) => {
  const next = { ...current };
  let changed = false;
  ids.forEach(id => {
    if (reopen ? !next[id] : !(id in next)) {
      next[id] = true;
      changed = true;
    }
  });
  return changed ? next : current;
};

const useNestedGroupExpansion = (
  groupIds: string[],
  initiallyExpandedIds: string[] = [],
  revealIds: string[] = []
) => {
  const { generation, open } = useContext(NestedGroupsExpansionContext);
  const [expanded, setExpanded] = useState<Record<string, boolean>>(() =>
    Object.fromEntries([...initiallyExpandedIds, ...revealIds].map(id => [id, true]))
  );
  const groupKey = sortedKey(groupIds);
  const revealKey = sortedKey(revealIds);
  const appliedGeneration = useRef(0);
  const seenReveal = useRef(revealKey);

  useEffect(() => {
    if (generation === 0) {
      return;
    }
    const ids = idsFromKey(groupKey);
    const reset = appliedGeneration.current !== generation;
    appliedGeneration.current = generation;
    setExpanded(current => {
      if (reset) {
        return open ? Object.fromEntries(ids.map(id => [id, true])) : {};
      }
      return open ? withOpened(current, ids, false) : current;
    });
  }, [generation, open, groupKey]);

  useEffect(() => {
    const previous = new Set(idsFromKey(seenReveal.current));
    const added = idsFromKey(revealKey).filter(id => !previous.has(id));
    seenReveal.current = revealKey;
    if (!added.length) {
      return;
    }
    setExpanded(current => withOpened(current, added, true));
  }, [revealKey]);

  const toggleExpanded = useCallback((id: string) => {
    setExpanded(current => ({ ...current, [id]: !current[id] }));
  }, []);

  return { expanded, toggleExpanded };
};

export { NestedGroupsExpansionProvider, useNestedGroupExpansion, useNestedGroupsExpansionControls };
export type { NestedGroupsExpansion };
