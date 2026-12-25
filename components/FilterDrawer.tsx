"use client";
import { useRef } from "react";

/** The search filters, in a panel that slides in from the side. */
export function FilterDrawer({ count, children }: { count: number; children: React.ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const close = () => dialog.current?.close();
  return (
    <>
      <button type="button" className="btn ghost filter-button" aria-haspopup="dialog" onClick={() => dialog.current?.showModal()}>
        Filter and sort{count > 0 && <span className="count">{count}</span>}
      </button>
      {/* A click on the dimmed page lands on the dialog itself, because its contents fill it. */}
      <dialog ref={dialog} className="drawer" aria-labelledby="filter-title" onClick={(e) => { if (e.target === dialog.current) close(); }}>
        <div className="drawer-inner">
          <div className="drawer-head">
            <h2 id="filter-title">Filter and sort</h2>
            <button type="button" className="btn ghost" onClick={close}>Close</button>
          </div>
          <div className="drawer-body" onSubmit={close} onClick={(e) => { if ((e.target as HTMLElement).closest("a")) close(); }}>{children}</div>
        </div>
      </dialog>
    </>
  );
}
