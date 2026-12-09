import React, {
  useRef,
  useState,
  useCallback,
  useEffect,
  ReactNode,
  type KeyboardEvent,
} from 'react';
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

type FocusEnd = 'first' | 'last';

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
  openWithFocus: (end: FocusEnd) => void;
}) => {
  if (!isOpen) {
    openWithFocus(key === 'ArrowUp' ? 'last' : 'first');
    return;
  }
  const stops = menuItems(root);
  const active = document.activeElement;
  const at = active instanceof HTMLElement ? stops.indexOf(active) : -1;
  const next = key === 'ArrowDown' ? at + 1 : at - 1;
  if (next < 0) triggerButton(root)?.focus();
  else stops[Math.min(next, stops.length - 1)]?.focus();
};

const panelClassName = (isOpen: boolean, align: 'left' | 'right') =>
  isOpen
    ? `header-bar-panel absolute top-full z-50 mt-1.5 min-w-max rounded-lg ${
        align === 'right' ? 'right-0' : 'left-0'
      }`
    : 'absolute left-[-9999px] top-0 h-0 w-0 overflow-hidden';

const withTriggerToggle = (
  trigger: ReactNode,
  isOpen: boolean,
  setOpen: (next: boolean) => void
): ReactNode => {
  if (!React.isValidElement<{ onClick?: (event: React.MouseEvent) => void }>(trigger)) {
    return trigger;
  }
  return React.cloneElement(trigger, {
    onClick: (event: React.MouseEvent): void => {
      trigger.props.onClick?.(event);
      if (!event.defaultPrevented) setOpen(!isOpen);
    },
  });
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
  const focusEnd = useRef<FocusEnd | null>(null);
  const isOpen = controlledIsOpen !== undefined ? controlledIsOpen : internalIsOpen;

  const setOpen = useCallback(
    (next: boolean, end: FocusEnd | null = null) => {
      focusEnd.current = end;
      if (controlledIsOpen === undefined) setInternalIsOpen(next);
      onToggle?.(next);
    },
    [controlledIsOpen, onToggle]
  );

  const onClickOutside = useCallback(() => setOpen(false), [setOpen]);
  useOnClickOutsideElement<HTMLDivElement>(dropdownRef, onClickOutside);

  useEffect(() => {
    if (!isOpen || !focusEnd.current) return;
    const stops = menuItems(dropdownRef.current);
    const end = focusEnd.current;
    focusEnd.current = null;
    (end === 'last' ? stops[stops.length - 1] : stops[0])?.focus();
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
      openWithFocus: end => setOpen(true, end),
    });
  };

  return (
    <div className={`relative ${className}`} ref={dropdownRef} onKeyDown={onKeyDown}>
      {withTriggerToggle(trigger, isOpen, setOpen)}
      <ul
        className={`${dropdownClassName} ${panelClassName(isOpen, align)}`}
        aria-hidden={!isOpen}
        role="menu"
      >
        {children}
      </ul>
    </div>
  );
};

export type { BaseDropdownProps };
export { BaseDropdown };
