import React, { useState, useCallback } from 'react';
import { useInvoiceBuilder } from '@/contexts/InvoiceBuilderContext';
import {
  Copy, Clipboard, Scissors, Trash2, ChevronsUp, ChevronsDown,
  Lock, Unlock, Group, Ungroup, Files,
} from 'lucide-react';

interface Position {
  x: number;
  y: number;
}

export function CanvasContextMenu({ children }: { children: React.ReactNode }) {
  const { state, dispatch, pushHistory } = useInvoiceBuilder();
  const { selectedIds, template } = state;
  const [visible, setVisible] = useState(false);
  const [position, setPosition] = useState<Position>({ x: 0, y: 0 });

  const selectedElements = template.elements.filter(el => selectedIds.includes(el.id));
  const hasSelection = selectedElements.length > 0;
  const hasClipboard = state.clipboard.length > 0;
  const firstSelected = selectedElements[0];
  const hasGroup = selectedElements.some(el => el.groupId);

  const handleContextMenu = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    setPosition({ x: e.clientX, y: e.clientY });
    setVisible(true);
  }, []);

  const close = useCallback(() => setVisible(false), []);

  const handleAction = useCallback((action: () => void) => {
    action();
    close();
  }, [close]);

  return (
    <div onContextMenu={handleContextMenu} className="flex flex-1 overflow-hidden">
      {children}

      {visible && (
        <>
          {/* Backdrop */}
          <div className="fixed inset-0 z-[300]" onClick={close} onContextMenu={(e) => { e.preventDefault(); close(); }} />

          {/* Menu */}
          <div
            className="fixed z-[301] bg-builder-surface border border-builder-border rounded-lg shadow-xl py-1 min-w-[180px]"
            style={{ left: position.x, top: position.y }}
          >
            {hasSelection && (
              <>
                <MenuItem
                  icon={<Copy size={13} />}
                  label="Copy"
                  shortcut="Ctrl+C"
                  onClick={() => handleAction(() => dispatch({ type: 'COPY_ELEMENTS' }))}
                />
                <MenuItem
                  icon={<Scissors size={13} />}
                  label="Cut"
                  shortcut="Ctrl+X"
                  onClick={() => handleAction(() => { pushHistory(); dispatch({ type: 'CUT_ELEMENTS' }); })}
                />
              </>
            )}

            <MenuItem
              icon={<Clipboard size={13} />}
              label="Paste"
              shortcut="Ctrl+V"
              disabled={!hasClipboard}
              onClick={() => handleAction(() => { pushHistory(); dispatch({ type: 'PASTE_ELEMENTS' }); })}
            />

            {hasSelection && (
              <>
                <MenuDivider />

                <MenuItem
                  icon={<Files size={13} />}
                  label="Duplicate"
                  shortcut="Ctrl+D"
                  onClick={() => handleAction(() => { pushHistory(); dispatch({ type: 'DUPLICATE_ELEMENTS', payload: selectedIds }); })}
                />
                <MenuItem
                  icon={<Trash2 size={13} />}
                  label="Delete"
                  shortcut="Del"
                  destructive
                  onClick={() => handleAction(() => { pushHistory(); dispatch({ type: 'DELETE_ELEMENTS', payload: selectedIds }); })}
                />

                <MenuDivider />

                <MenuItem
                  icon={<ChevronsUp size={13} />}
                  label="Bring to Front"
                  onClick={() => handleAction(() => {
                    selectedIds.forEach(id => dispatch({ type: 'REORDER_ELEMENT', payload: { id, direction: 'top' } }));
                  })}
                />
                <MenuItem
                  icon={<ChevronsDown size={13} />}
                  label="Send to Back"
                  onClick={() => handleAction(() => {
                    selectedIds.forEach(id => dispatch({ type: 'REORDER_ELEMENT', payload: { id, direction: 'bottom' } }));
                  })}
                />

                <MenuDivider />

                <MenuItem
                  icon={firstSelected?.locked ? <Unlock size={13} /> : <Lock size={13} />}
                  label={firstSelected?.locked ? 'Unlock' : 'Lock'}
                  onClick={() => handleAction(() => {
                    pushHistory();
                    selectedIds.forEach(id => {
                      const el = template.elements.find(e => e.id === id);
                      if (el) dispatch({ type: 'UPDATE_ELEMENT', payload: { id, changes: { locked: !el.locked } } });
                    });
                  })}
                />

                {selectedIds.length >= 2 && !hasGroup && (
                  <MenuItem
                    icon={<Group size={13} />}
                    label="Group"
                    shortcut="Ctrl+G"
                    onClick={() => handleAction(() => { pushHistory(); dispatch({ type: 'GROUP_ELEMENTS', payload: selectedIds }); })}
                  />
                )}

                {hasGroup && (
                  <MenuItem
                    icon={<Ungroup size={13} />}
                    label="Ungroup"
                    onClick={() => handleAction(() => {
                      pushHistory();
                      const groupIds = new Set(selectedElements.filter(el => el.groupId).map(el => el.groupId!));
                      groupIds.forEach(gid => dispatch({ type: 'UNGROUP_ELEMENTS', payload: gid }));
                    })}
                  />
                )}
              </>
            )}
          </div>
        </>
      )}
    </div>
  );
}

function MenuItem({
  icon, label, shortcut, onClick, disabled, destructive,
}: {
  icon: React.ReactNode;
  label: string;
  shortcut?: string;
  onClick: () => void;
  disabled?: boolean;
  destructive?: boolean;
}) {
  return (
    <button
      onClick={disabled ? undefined : onClick}
      disabled={disabled}
      className={`w-full flex items-center gap-2 px-3 py-1.5 text-xs transition-colors ${
        disabled
          ? 'text-muted-foreground/50 cursor-not-allowed'
          : destructive
            ? 'text-destructive hover:bg-destructive/10'
            : 'text-builder-surface-foreground hover:bg-builder-border'
      }`}
    >
      {icon}
      <span className="flex-1 text-left">{label}</span>
      {shortcut && <span className="text-[10px] text-muted-foreground">{shortcut}</span>}
    </button>
  );
}

function MenuDivider() {
  return <div className="h-px bg-builder-border my-1" />;
}
