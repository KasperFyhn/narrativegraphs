import React, { useEffect, useState } from 'react';
import {
  Stack,
  Text,
  ActionIcon,
  Group,
  Button,
  TextInput,
  Box,
} from '@mantine/core';
import { Minus, Plus, Trash2 } from 'lucide-react';
import { useGraphQuery } from '../../../hooks/useGraphQuery';
import { useServiceContext } from '../../../contexts/ServiceContext';
import { Identifiable } from '../../../types/graph';
import { SubmittedTextInput } from '../../common/userinput/SubmittedTextInput';
import { ClipLoader } from 'react-spinners';
import { FocusEntitiesInfo } from '../../inspector/info/FocusEntitiesInfo';
import { EntityLabelList } from '../../common/entity/EntityLabelList';
import {
  FocusGroup,
  useSelectionContext,
} from '../../../contexts/SelectionContext';
import { SubPanel } from '../../common/Panel';

const FocusGroupSection: React.FC<{ group: FocusGroup }> = ({ group }) => {
  const { removeFocusEntityId } = useGraphQuery();
  const {
    groups,
    activeGroupId,
    groupMembers,
    getGroupColor,
    setActiveGroup,
    renameGroup,
    deleteGroup,
  } = useSelectionContext();
  const isActive = group.id === activeGroupId;
  const members = groupMembers[group.id] ?? [];

  return (
    <Box onClick={() => setActiveGroup(group.id)}>
      <SubPanel
        style={{
          cursor: 'pointer',
          borderColor: isActive ? getGroupColor(group) : undefined,
          borderWidth: isActive ? 2 : undefined,
        }}
      >
        <Group gap="xs" wrap="nowrap" mb={members.length > 0 ? 'xs' : 0}>
          <Box
            w={14}
            h={14}
            style={{
              flexShrink: 0,
              borderRadius: 3,
              backgroundColor: getGroupColor(group),
            }}
          />
          <TextInput
            size="xs"
            variant="unstyled"
            value={group.name}
            placeholder="Unnamed group"
            onChange={(e) => renameGroup(group.id, e.currentTarget.value)}
            style={{ flexGrow: 1 }}
            fw={isActive ? 600 : 400}
          />
          <Text size="xs" c="dimmed">
            {members.length}
          </Text>
          <ActionIcon
            size="xs"
            variant="subtle"
            color="red"
            disabled={groups.length <= 1}
            title="Delete group and remove its entities from focus"
            onClick={(e) => {
              e.stopPropagation();
              deleteGroup(group.id);
            }}
          >
            <Trash2 size={12} />
          </ActionIcon>
        </Group>
        {members.length > 0 && (
          <EntityLabelList
            ids={members}
            maxVisible={10}
            modalTitle={group.name}
            getAction={(entity) => (
              <ActionIcon
                size="xs"
                variant="filled"
                color="red"
                style={{ border: '1px solid rgba(255,255,255,0.5)' }}
                onClick={(e) => {
                  e.stopPropagation();
                  removeFocusEntityId(String(entity.id));
                }}
              >
                <Minus size={10} />
              </ActionIcon>
            )}
          />
        )}
      </SubPanel>
    </Box>
  );
};

export const FocusPanel: React.FC = () => {
  const { entityService } = useServiceContext();
  const { query, removeFocusEntityId } = useGraphQuery();
  const {
    hasSelection,
    groups,
    activeGroupId,
    addFocusEntity,
    createGroup,
    resetFocus,
  } = useSelectionContext();
  const [labelSearch, setLabelSearch] = useState<string>('');
  const [results, setResults] = useState<Identifiable[] | null>([]);

  const hasFocusEntities =
    query.focusEntities && query.focusEntities.length > 0;
  const showContextsPane = hasFocusEntities && !hasSelection;
  const activeGroup = groups.find((g) => g.id === activeGroupId);

  useEffect(() => {
    if (labelSearch && labelSearch.length > 0) {
      setResults(null);
      entityService.search(labelSearch).then(setResults);
    } else {
      setResults([]);
    }
  }, [entityService, labelSearch]);

  return (
    <Stack gap="sm">
      <Text size="sm">
        <b>Double-click</b> a node in the graph to add or remove focus entities.
        New focus entities are added to the selected group.
      </Text>
      {showContextsPane && <FocusEntitiesInfo />}
      <hr />

      <Stack gap={0}>
        {groups.map((g) => (
          <FocusGroupSection key={g.id} group={g} />
        ))}
      </Stack>
      <Group gap="xs" mb="sm">
        <Button size="xs" variant="light" onClick={() => createGroup()}>
          New group
        </Button>
        {(hasFocusEntities || groups.length > 1 || groups[0]?.name) && (
          <Button size="xs" variant="subtle" color="red" onClick={resetFocus}>
            Reset
          </Button>
        )}
      </Group>

      <Text size="sm">
        Search (results are added to{' '}
        <b>{activeGroup?.name || 'the selected group'}</b>):
      </Text>
      <SubmittedTextInput onSubmit={setLabelSearch} />

      {results == null && <ClipLoader loading={true} />}

      {results != null && results.length > 0 && (
        <EntityLabelList
          entities={results}
          maxVisible={Infinity}
          getAction={(entity) => {
            const isFocused = query.focusEntities?.includes(
              entity.id.toString(),
            );
            return (
              <ActionIcon
                size="xs"
                variant="filled"
                color={isFocused ? 'red' : 'green'}
                style={{ border: '1px solid rgba(255,255,255,0.5)' }}
                onClick={() =>
                  isFocused
                    ? removeFocusEntityId(entity.id.toString())
                    : addFocusEntity(entity.id.toString())
                }
              >
                {isFocused ? <Minus size={10} /> : <Plus size={10} />}
              </ActionIcon>
            );
          }}
        />
      )}

      {results != null && results.length === 0 && labelSearch !== '' && (
        <Text size="sm" c="dimmed">
          No results
        </Text>
      )}
      {results != null && results.length === 0 && labelSearch === '' && (
        <Text size="sm" c="dimmed">
          Type your search string and hit Enter
        </Text>
      )}
    </Stack>
  );
};
