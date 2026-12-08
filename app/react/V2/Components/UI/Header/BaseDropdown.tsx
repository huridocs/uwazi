import React, { useRef, useState, useCallback, ReactNode, type KeyboardEvent } from 'react';
import { useOnClickOutsideElement } from '#app/utils/useOnClickOutsideElementHook.js';

type BaseDropdownProps = {
  trigger: ReactNode;
  children: ReactNode;
  className?: string;
  dropdownClassName?: string;
  onToggle?: (isOpen: boolean) => void;
  isOpen?: boolean;
  defaultOpen?: boolean;
  align?: 'left' | 'right';
};

const menuItems = (root: HTMLDivElement | null) => [
  ...(root?.querySelectorAll<HTMLElement>('[role="menu"] [role="menuitem"]') ?? []),
];

const triggerButton = (root: HTMLDivElement | null) => root?.querySelector<HTMLElement>('button');

const moveMenuFocus = ({
  root,
  key,
  isOpen,
  openWithFocus,
}: {
  root: HTMLDivElement | null;
  key: 'ArrowDown' | 'ArrowUp';
  isOpen: boolean;
  openWithFocus: () => void;
}) => {
  if (!isOpen) {
    openWithFocus();
    return;
  }
  const stops = menuItems(root);
  const active = document.activeElement;
  const at = active instanceof HTMLElement ? stops.indexOf(active) : -1;
  const next = key === 'ArrowDown' ? at + 1 : at - 1;
  if (next < 0) triggerButton(root)?.focus();
  else stops[Math.min(next, stops.length - 1)]?.focus();
};

const BaseDropdown = ({
  trigger,
  children,
  className = '',
  dropdownClassName = '',
  onToggle,
  isOpen: controlledIsOpen,
  defaultOpen = false,
  align = 'left',
}: BaseDropdownProps) => {
  const [internalIsOpen, setInternalIsOpen] = useState(defaultOpen);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const focusFirst = useRef(false);
  const isOpen = controlledIsOpen !== undefined ? controlledIsOpen : internalIsOpen;

  const setOpen = useCallback(
    (next: boolean, focusItem = false) => {
      focusFirst.current = focusItem;
      if (controlledIsOpen === undefined) setInternalIsOpen(next);
      onToggle?.(next);
    },
    [controlledIsOpen, onToggle]
  );

  useOnClickOutsideElement<HTMLDivElement>(dropdownRef, () => setOpen(false));

  React.useEffect(() => {
    if (!isOpen || !focusFirst.current) return;
    focusFirst.current = false;
    menuItems(dropdownRef.current)[0]?.focus();
  }, [isOpen]);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape' && isOpen) {
      event.preventDefault();
      event.stopPropagation();
      setOpen(false);
      triggerButton(dropdownRef.current)?.focus();
      return;
    }
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    event.preventDefault();
    moveMenuFocus({
      root: dropdownRef.current,
      key: event.key,
      isOpen,
      openWithFocus: () => setOpen(true, true),
    });
  };

  const panelClass = isOpen
    ? `header-bar-panel absolute top-full z-50 mt-1.5 min-w-max rounded-lg ${
        align === 'right' ? 'right-0' : 'left-0'
      }`
    : 'absolute left-[-9999px] top-0 h-0 w-0 overflow-hidden';

  return (
    <div className={`relative ${className}`} ref={dropdownRef} onKeyDown={onKeyDown}>
      {React.isValidElement<{ onClick?: (event: React.MouseEvent) => void }>(trigger)
        ? React.cloneElement(trigger, {
            onClick: (event: React.MouseEvent) => {
              trigger.props.onClick?.(event);
              if (!event.defaultPrevented) setOpen(!isOpen);
            },
          })
        : trigger}
      <ul className={`${dropdownClassName} ${panelClass}`} aria-hidden={!isOpen} role="menu">
        {children}
      </ul>
    </div>
  );
};

export type { BaseDropdownProps };
export { BaseDropdown };
