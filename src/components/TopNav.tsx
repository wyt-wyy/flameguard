type Props = {
  active?: "home" | "score" | "science" | "wetlab";
};

export function TopNav({ active = "home" }: Props) {
  return (
    <nav className="topnav">
      <a href="/" className="nav-brand">
        FlameGuard
      </a>
      <div className="nav-links">
        <a
          href="/#workspace"
          className={active === "home" ? "nav-cta is-active" : "nav-cta"}
        >
          Workspace
        </a>
        <a
          href="/score"
          className={active === "score" ? "nav-cta is-active" : "nav-cta"}
        >
          Score mechanism
        </a>
        <a
          href={active === "home" ? "#science" : "/#science"}
          className={active === "science" ? "nav-cta is-active" : "nav-cta"}
        >
          Science
        </a>
        <a
          href={active === "home" ? "#wetlab" : "/#wetlab"}
          className={active === "wetlab" ? "nav-cta is-active" : "nav-cta"}
        >
          Wet-lab
        </a>
      </div>
    </nav>
  );
}
