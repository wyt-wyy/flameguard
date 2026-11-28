"use client";

import { useEffect, useId, useState } from "react";

type Props = {
  active?: "home" | "score" | "science" | "wetlab";
};

export function TopNav({ active = "home" }: Props) {
  const [open, setOpen] = useState(false);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  useEffect(() => {
    function onResize() {
      if (window.matchMedia("(min-width: 768px)").matches) setOpen(false);
    }
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  function close() {
    setOpen(false);
  }

  return (
    <nav className={`topnav${open ? " is-open" : ""}`}>
      <a href="/" className="nav-brand" onClick={close}>
        FlameGuard
      </a>
      <button
        type="button"
        className="nav-toggle"
        aria-expanded={open}
        aria-controls={menuId}
        aria-label={open ? "Close menu" : "Open menu"}
        onClick={() => setOpen((v) => !v)}
      >
        <span className="nav-toggle-bars" aria-hidden />
      </button>
      <div id={menuId} className="nav-links">
        <a
          href="/#workspace"
          className={active === "home" ? "nav-cta is-active" : "nav-cta"}
          onClick={close}
        >
          Workspace
        </a>
        <a
          href="/score"
          className={active === "score" ? "nav-cta is-active" : "nav-cta"}
          onClick={close}
        >
          Score mechanism
        </a>
        <a
          href={active === "home" ? "#science" : "/#science"}
          className={active === "science" ? "nav-cta is-active" : "nav-cta"}
          onClick={close}
        >
          Science
        </a>
        <a
          href={active === "home" ? "#wetlab" : "/#wetlab"}
          className={active === "wetlab" ? "nav-cta is-active" : "nav-cta"}
          onClick={close}
        >
          Wet-lab
        </a>
      </div>
    </nav>
  );
}
