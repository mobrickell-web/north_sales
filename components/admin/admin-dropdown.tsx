"use client";

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { createPortal } from "react-dom";
import { ChevronDown, LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

const noopSubscribe = () => () => {};

export interface DropdownOption<T extends string = string> {
  value: T;
  label: string;
  disabled?: boolean;
}

export interface AdminDropdownProps<T extends string = string> {
  value: T;
  onChange: (value: T) => void;
  options: readonly (DropdownOption<T> | T)[];
  placeholder?: string;
  icon?: LucideIcon;
  className?: string;
  buttonClassName?: string;
  menuClassName?: string;
  optionHoverClassName?: string;
  disabled?: boolean;
  align?: "left" | "right";
  ariaLabel?: string;
  size?: "default" | "sm";
}

export function AdminDropdown<T extends string = string>({
  value,
  onChange,
  options,
  placeholder = "Select an option",
  icon: Icon,
  className,
  buttonClassName,
  menuClassName,
  optionHoverClassName,
  disabled = false,
  align = "left",
  ariaLabel,
  size = "default",
}: AdminDropdownProps<T>) {
  const [isOpen, setIsOpen] = useState(false);
  // Client-only portal gate without a setState-in-effect render cascade.
  const mounted = useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
  const [coords, setCoords] = useState<{
    top?: number;
    bottom?: number;
    left: number;
    width: number;
    placement: "bottom" | "top";
  } | null>(null);

  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const dropdownId = useId();

  const normalizedOptions: DropdownOption<T>[] = options.map((opt) =>
    typeof opt === "string" ? { value: opt, label: opt } : opt,
  );

  const selectedOption = normalizedOptions.find(
    (opt) => opt.value === value && !opt.disabled,
  );
  const displayLabel = selectedOption ? selectedOption.label : placeholder;

  const updatePosition = useCallback(() => {
    if (!buttonRef.current) return;
    const rect = buttonRef.current.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const estimatedHeight = Math.min(normalizedOptions.length * 38 + 16, 260);

    const placement: "bottom" | "top" =
      spaceBelow < estimatedHeight && rect.top > spaceBelow ? "top" : "bottom";

    const top = placement === "bottom" ? rect.bottom + 6 : undefined;
    const bottom =
      placement === "top" ? window.innerHeight - rect.top + 6 : undefined;

    let left = align === "right" ? rect.right - rect.width : rect.left;

    // Ensure it doesn't overflow viewport horizontally
    const minWidth = Math.max(rect.width, 150);
    if (left + minWidth > window.innerWidth - 12) {
      left = Math.max(12, window.innerWidth - minWidth - 12);
    }
    if (left < 12) {
      left = 12;
    }

    setCoords({
      top,
      bottom,
      left,
      width: rect.width,
      placement,
    });
  }, [align, normalizedOptions.length]);

  const toggleOpen = () => {
    if (disabled) return;
    if (!isOpen) {
      updatePosition();
      setIsOpen(true);
    } else {
      setIsOpen(false);
    }
  };

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsOpen(false);
        buttonRef.current?.focus();
      }
    };

    const handleClickOutside = (event: MouseEvent | TouchEvent) => {
      const target = event.target as Node;
      if (
        buttonRef.current?.contains(target) ||
        menuRef.current?.contains(target)
      ) {
        return;
      }
      setIsOpen(false);
    };

    const handleScrollOrResize = () => {
      updatePosition();
    };

    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("mousedown", handleClickOutside);
    window.addEventListener("scroll", handleScrollOrResize, true);
    window.addEventListener("resize", handleScrollOrResize);

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("mousedown", handleClickOutside);
      window.removeEventListener("scroll", handleScrollOrResize, true);
      window.removeEventListener("resize", handleScrollOrResize);
    };
  }, [isOpen, updatePosition]);

  const menu =
    isOpen && mounted && coords
      ? createPortal(
          <div
            ref={menuRef}
            id={dropdownId}
            role="listbox"
            aria-label={ariaLabel || placeholder}
            style={{
              position: "fixed",
              ...(coords.top !== undefined ? { top: `${coords.top}px` } : {}),
              ...(coords.bottom !== undefined
                ? { bottom: `${coords.bottom}px` }
                : {}),
              left: `${coords.left}px`,
              minWidth: `${Math.max(coords.width, 150)}px`,
              maxWidth: "calc(100vw - 24px)",
            }}
            className={cn(
              "z-[9999] overflow-hidden rounded-[14px] border border-[#E2E8F0] bg-white p-1.5",
              "shadow-[0_12px_32px_rgba(0,21,40,0.12),0_2px_6px_rgba(0,0,0,0.04)]",
              "animate-in fade-in-0 zoom-in-95 duration-100",
              menuClassName,
            )}
          >
            <div className="max-h-60 overflow-y-auto space-y-1">
              {normalizedOptions.map((option) => {
                const isSelected = option.value === value;
                return (
                  <button
                    key={String(option.value)}
                    type="button"
                    disabled={option.disabled}
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => {
                      if (option.disabled) return;
                      onChange(option.value);
                      setIsOpen(false);
                      buttonRef.current?.focus();
                    }}
                    className={cn(
                      "flex w-full items-center justify-between rounded-[8px] px-3.5 py-2 text-left text-[13px] transition-colors duration-150 cursor-pointer",
                      isSelected
                        ? "bg-[#1E293B] font-medium text-white"
                        : option.disabled
                          ? "cursor-not-allowed text-[#64748B]"
                          : cn(
                              "text-[#334155] font-normal hover:bg-[#F1F5F9] hover:text-[#0F172A]",
                              optionHoverClassName,
                            ),
                    )}
                  >
                    <span className="truncate">{option.label}</span>
                  </button>
                );
              })}
            </div>
          </div>,
          document.body,
        )
      : null;

  return (
    <div className={cn("relative inline-block w-full", className)}>
      <button
        ref={buttonRef}
        type="button"
        disabled={disabled}
        onClick={toggleOpen}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-controls={dropdownId}
        aria-label={ariaLabel || placeholder}
        className={cn(
          "flex w-full items-center justify-between gap-2.5 rounded-lg border border-[#E8E4DC] bg-white text-left text-admin-text outline-none transition-colors cursor-pointer",
          "hover:border-[#C5C0B5] focus:border-admin-info focus:ring-2 focus:ring-admin-info/15",
          size === "sm"
            ? "h-9 px-2.5 text-[12px]"
            : "h-10 px-3.5 text-[13px] font-medium",
          disabled && "cursor-not-allowed opacity-60",
          buttonClassName,
        )}
      >
        <span className="flex min-w-0 items-center gap-2 truncate">
          {Icon ? <Icon className="size-4 shrink-0 text-[#64748B]" /> : null}
          <span
            className={cn(
              "truncate",
              !selectedOption && placeholder && "text-admin-muted",
            )}
          >
            {displayLabel}
          </span>
        </span>
        <ChevronDown
          className={cn(
            "size-4 shrink-0 text-[#64748B] transition-transform duration-200",
            isOpen && "rotate-180",
          )}
        />
      </button>
      {menu}
    </div>
  );
}
