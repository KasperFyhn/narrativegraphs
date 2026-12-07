import React, {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useMemo,
  useState,
} from 'react';
import { useGraphQuery } from '../hooks/useGraphQuery';

export interface FocusGroup {
  id: string;
  name: string;
  colorIndex: number;
}

export interface SelectionContextType {
  hasSelection: boolean;
  setHasSelection: (value: boolean) => void;
  getEntityColor: (id: string | number, opacity?: number) => string;

  // Focus groups
  groups: FocusGroup[];
  activeGroupId: string;
  groupMembers: Record<string, string[]>;
  getGroupColor: (group: FocusGroup, opacity?: number) => string;
  addFocusEntity: (entityId: string) => void;
  toggleFocusEntity: (entityId: string) => void;
  createGroup: (name?: string) => void;
  renameGroup: (groupId: string, name: string) => void;
  setActiveGroup: (groupId: string) => void;
  deleteGroup: (groupId: string) => void;
  addFocusGroup: (name: string, entityIds: string[]) => void;
  replaceFocus: (name: string, entityIds: string[]) => void;
  resetFocus: () => void;
}

const SelectionContext = createContext<SelectionContextType | undefined>(
  undefined,
);

interface FocusGroupsState {
  groups: FocusGroup[];
  // entityId -> groupId; written when an entity is added to focus. Entries for
  // entities no longer in focus are stale and ignored by the derivation below.
  assignments: Record<string, string>;
  activeGroupId: string;
  nextColorIndex: number;
}

const newGroup = (colorIndex: number, name?: string): FocusGroup => ({
  id: `g${colorIndex}`,
  name: name ?? `Group ${colorIndex + 1}`,
  colorIndex,
});

const initialState = (): FocusGroupsState => {
  const group = newGroup(0, '');
  return {
    groups: [group],
    assignments: {},
    activeGroupId: group.id,
    nextColorIndex: 1,
  };
};

const getGroupColor = (group: FocusGroup, opacity = 1.0): string => {
  const hue = (group.colorIndex * 137.5) % 360;
  return `hsla(${hue}, 60%, 80%, ${opacity})`;
};

interface SelectionContextProviderProps {
  children: ReactNode;
}

export const SelectionContextProvider: React.FC<
  SelectionContextProviderProps
> = ({ children }) => {
  const [hasSelection, setHasSelection] = useState(false);
  const [state, setState] = useState<FocusGroupsState>(initialState);

  const {
    query,
    addFocusEntityId,
    removeFocusEntityId,
    setFocusEntities,
    clearFocusEntities,
  } = useGraphQuery();

  // Derived: which group each focused entity belongs to.
  const { entityGroup, groupMembers } = useMemo(() => {
    const groupsById = new Map(state.groups.map((g) => [g.id, g]));
    const groupOf = new Map<string, FocusGroup>();
    const members: Record<string, string[]> = Object.fromEntries(
      state.groups.map((g) => [g.id, []]),
    );
    for (const entityId of query.focusEntities ?? []) {
      const group =
        groupsById.get(state.assignments[entityId]) ?? state.groups[0];
      groupOf.set(entityId, group);
      members[group.id].push(entityId);
    }
    return { entityGroup: groupOf, groupMembers: members };
  }, [query.focusEntities, state.assignments, state.groups]);

  const getEntityColor = useCallback(
    (id: string | number, opacity = 1.0): string => {
      const group = entityGroup.get(String(id));
      return group
        ? getGroupColor(group, opacity)
        : `rgba(211, 211, 211, ${opacity})`; // lightgray
    },
    [entityGroup],
  );

  const addFocusEntity = useCallback(
    (entityId: string) => {
      setState((s) => ({
        ...s,
        assignments: { ...s.assignments, [entityId]: s.activeGroupId },
      }));
      addFocusEntityId(entityId);
    },
    [addFocusEntityId],
  );

  const toggleFocusEntity = useCallback(
    (entityId: string) => {
      if (query.focusEntities?.includes(entityId)) {
        removeFocusEntityId(entityId);
      } else {
        addFocusEntity(entityId);
      }
    },
    [addFocusEntity, query.focusEntities, removeFocusEntityId],
  );

  const createGroup = useCallback((name?: string) => {
    setState((s) => {
      const group = newGroup(s.nextColorIndex, name);
      return {
        ...s,
        groups: [...s.groups, group],
        activeGroupId: group.id,
        nextColorIndex: s.nextColorIndex + 1,
      };
    });
  }, []);

  const renameGroup = useCallback((groupId: string, name: string) => {
    setState((s) => ({
      ...s,
      groups: s.groups.map((g) => (g.id === groupId ? { ...g, name } : g)),
    }));
  }, []);

  const setActiveGroup = useCallback((groupId: string) => {
    setState((s) => ({ ...s, activeGroupId: groupId }));
  }, []);

  const deleteGroup = useCallback(
    (groupId: string) => {
      if (state.groups.length <= 1) return;
      const removed = new Set(groupMembers[groupId] ?? []);
      setState((s) => {
        const groups = s.groups.filter((g) => g.id !== groupId);
        return {
          ...s,
          groups,
          activeGroupId:
            s.activeGroupId === groupId ? groups[0].id : s.activeGroupId,
        };
      });
      if (removed.size > 0) {
        setFocusEntities(
          (query.focusEntities ?? []).filter((id) => !removed.has(id)),
        );
      }
    },
    [groupMembers, query.focusEntities, setFocusEntities, state.groups.length],
  );

  const addFocusGroup = useCallback(
    (name: string, entityIds: string[]) => {
      setState((s) => {
        const group = newGroup(s.nextColorIndex, name);
        const assignments = { ...s.assignments };
        entityIds.forEach((id) => (assignments[id] = group.id));
        return {
          groups: [...s.groups, group],
          assignments,
          activeGroupId: group.id,
          nextColorIndex: s.nextColorIndex + 1,
        };
      });
      const current = query.focusEntities ?? [];
      setFocusEntities([
        ...current,
        ...entityIds.filter((id) => !current.includes(id)),
      ]);
    },
    [query.focusEntities, setFocusEntities],
  );

  const replaceFocus = useCallback(
    (name: string, entityIds: string[]) => {
      const group = newGroup(0, name);
      setState({
        groups: [group],
        assignments: Object.fromEntries(entityIds.map((id) => [id, group.id])),
        activeGroupId: group.id,
        nextColorIndex: 1,
      });
      setFocusEntities(entityIds);
    },
    [setFocusEntities],
  );

  const resetFocus = useCallback(() => {
    setState(initialState());
    clearFocusEntities();
  }, [clearFocusEntities]);

  return (
    <SelectionContext.Provider
      value={{
        hasSelection,
        setHasSelection,
        getEntityColor,
        groups: state.groups,
        activeGroupId: state.activeGroupId,
        groupMembers,
        getGroupColor,
        addFocusEntity,
        toggleFocusEntity,
        createGroup,
        renameGroup,
        setActiveGroup,
        deleteGroup,
        addFocusGroup,
        replaceFocus,
        resetFocus,
      }}
    >
      {children}
    </SelectionContext.Provider>
  );
};

export const useSelectionContext = (): SelectionContextType => {
  const context = useContext(SelectionContext);
  if (!context) {
    throw new Error(
      'useSelectionContext must be used within a SelectionContextProvider',
    );
  }
  return context;
};
