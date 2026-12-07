import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { brandify } from "../brand.ts";
import { formatLogo } from "../data/mediaCatalog.ts";
import { offerings } from "../data/offerings.ts";
import { ChevronIcon, FilterIcon } from "./Icons.tsx";

export function useDismiss(open: boolean, onClose: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onPointer = (event: MouseEvent) => {
      if (!ref.current?.contains(event.target as Node)) onClose();
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);
  return ref;
}

export function Dropdown({
  label,
  children,
  align = "left",
}: {
  label: ReactNode;
  children: ReactNode;
  align?: "left" | "right";
}) {
  const [open, setOpen] = useState(false);
  const ref = useDismiss(open, () => setOpen(false));
  const menuId = useId();
  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        className="inline-flex items-center gap-1"
        aria-expanded={open}
        aria-controls={menuId}
        aria-haspopup="menu"
        onClick={() => setOpen((value) => !value)}
      >
        {label}
        <ChevronIcon className="h-4 w-4" />
      </button>
      {open && (
        <div
          id={menuId}
          role="menu"
          className={`absolute z-40 mt-2 min-w-56 bg-[#15181b] py-2 text-sm shadow-xl ${align === "right" ? "right-0" : "left-0"}`}
          onClick={() => setOpen(false)}
        >
          {children}
        </div>
      )}
    </div>
  );
}

export function MenuLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link role="menuitem" to={to} className="block px-4 py-2 text-left hover:bg-white/10">
      {children}
    </Link>
  );
}

export function PremiumFilter({
  value,
  onChange,
}: {
  value: string | null;
  onChange: (id: string | null) => void;
}) {
  const current = offerings.find((item) => item.id === value);
  const label = current ? brandify(current.label) : "Premium Offerings";
  return (
    <div className="flex items-center gap-3 text-sm">
      <Dropdown
        label={
          <span className="inline-flex items-center gap-2">
            <span className="text-[11px] tracking-wide text-[var(--c-muted)]">FILTER BY</span>
            <FilterIcon className="h-4 w-4" />
            <span className="font-semibold">{label}</span>
          </span>
        }
      >
        {offerings.map((item) => {
          const text = brandify(item.label);
          const selected = value === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="menuitem"
              className="block w-full px-4 py-2 text-left hover:bg-white/10"
              aria-checked={selected}
              onClick={() => onChange(selected ? null : item.id)}
            >
              <span className="flex items-center gap-2">
                {formatLogo(item.id) ? (
                  <img src={formatLogo(item.id)} alt="" className="h-5 w-auto max-w-[88px] bg-white px-1 object-contain" />
                ) : null}
                <span>{text}</span>
              </span>
            </button>
          );
        })}
      </Dropdown>
      {value && (
        <button type="button" className="text-xs text-[var(--c-link)]" onClick={() => onChange(null)}>
          Clear filter
        </button>
      )}
    </div>
  );
}
