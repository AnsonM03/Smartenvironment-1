import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { createPortal } from "react-dom";

export function Badge({ type = "good", children }) { return <span className={`status status-${type}`}>{children}</span>; }
export function PageIntro({ title, badge = "", backLabel = "Dashboard", onBack }) {
  return <>{onBack
    ? <button className="back" type="button" onClick={onBack}>← <span>{backLabel}</span></button>
    : <Link className="back" to="/">← <span>{backLabel}</span></Link>}<div className="d-flex justify-content-between align-items-center gap-3 flex-wrap mb-4"><h1>{title}</h1>{badge && <span className="page-badge">{badge}</span>}</div></>;
}
export function SelectionBar({ count, noun, onSelectAll, onClear, children, checkbox, checked = false, indeterminate = false, onToggle }) {
  const ref = useRef(null);
  useEffect(() => { if (ref.current) ref.current.indeterminate = indeterminate; }, [indeterminate]);
  return <div className="selection-bar"><div className="d-flex gap-2 align-items-center">{checkbox && <input ref={ref} type="checkbox" aria-label="Selecteer alles in filter" className="form-check-input row-check" checked={checked} onChange={event => onToggle?.(event.target.checked)} />}<span aria-live="polite">{count} {noun} geselecteerd</span></div><div className="selection-actions"><button className="btn btn-choice btn-sm" type="button" onClick={onSelectAll}>Alles selecteren</button><button className="btn btn-choice btn-sm" type="button" onClick={onClear}>Wissen</button>{children}</div></div>;
}
export function Modal({ title, subtitle, onClose, children, wide = false }) {
  const dialog = useRef(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  useEffect(() => {
    const previous = document.activeElement;
    // Do not scroll the page behind a dialog. Every popup uses the same modal shell.
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const key = e => {
      if (e.key === "Escape") { e.preventDefault(); onCloseRef.current(); }
      if (e.key !== "Tab") return;
      const all = [...(dialog.current?.querySelectorAll('button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href]') || [])].filter(el => el.getClientRects().length);
      if (!all.length) return;
      const first = all[0], last = all[all.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener("keydown", key);
    dialog.current?.querySelector("input:not([disabled]), button")?.focus();
    return () => { document.removeEventListener("keydown", key); document.body.style.overflow = previousOverflow; previous?.focus?.(); };
  }, []);
  return <div className="modal fade show react-modal-layer" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
    <div ref={dialog} className={`modal-dialog modal-dialog-scrollable ${wide ? "modal-xl" : ""}`} role="dialog" aria-modal="true" aria-label={title}>
      <div className="modal-content">
        <div className="modal-header">
          <div><h2 className="modal-title">{title}</h2>{subtitle && <div className="wizard-progress">{subtitle}</div>}</div>
          <button className="btn-close" aria-label="Sluiten" type="button" onClick={onClose}/>
        </div>
        {children}
      </div>
    </div>
  </div>;
}
export function ActionsMenu({ label, actions }) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState({ left: 0, top: 0 });
  const trigger = useRef(null);
  const menu = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    function reposition() {
      const rect = trigger.current?.getBoundingClientRect();
      if (!rect) return;
      const width = 180, height = actions.length * 40 + 10;
      const left = Math.max(8, Math.min(rect.right - width, window.innerWidth - width - 8));
      const top = rect.bottom + 6 + height > window.innerHeight ? Math.max(8, rect.top - height - 6) : rect.bottom + 6;
      setPos({ left, top });
    }
    function dismiss(event) {
      if (!trigger.current?.contains(event.target) && !menu.current?.contains(event.target)) setOpen(false);
    }
    function key(event) { if (event.key === "Escape") setOpen(false); }
    reposition();
    window.addEventListener("resize", reposition);
    window.addEventListener("scroll", reposition, true);
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("resize", reposition);
      window.removeEventListener("scroll", reposition, true);
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("keydown", key);
    };
  }, [open, actions.length]);
  return <div className="react-actions-wrap">
    <button ref={trigger} className="sensor-actions-trigger" type="button" aria-label={label} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(v => !v)}>⋮</button>
    {open && createPortal(<div ref={menu} className="react-actions-menu" role="menu" aria-label={label} style={{ position: "fixed", left: pos.left, top: pos.top, zIndex: 1300 }}>
      {actions.map(action => <button key={action.label} role="menuitem" className={`sensor-actions-item ${action.danger ? "text-danger" : ""}`} onClick={() => { setOpen(false); action.onClick(); }} type="button">{action.label}</button>)}
    </div>, document.body)}
  </div>;
}
