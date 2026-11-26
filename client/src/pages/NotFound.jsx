import { Link } from "react-router-dom";
import Icon from "../components/ui/Icon";
import { ThemeToggle } from "../components/ui";

export default function NotFound() {
  return (
    <div style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24, position: "relative" }}>
      <div style={{ position: "absolute", top: 16, right: 16 }}>
        <ThemeToggle />
      </div>
      <div className="empty">
        <span className="empty-ic" style={{ width: 84, height: 84 }}>
          <Icon name="search" size={36} />
        </span>
        <h1 style={{ fontFamily: "var(--font-display)", fontSize: 44 }}>404</h1>
        <h3>This page could not be found</h3>
        <p>The link may be broken or the page may have moved.</p>
        <Link to="/" className="btn btn-primary">
          <Icon name="home" size={17} /> Back to home
        </Link>
      </div>
    </div>
  );
}
