import { NavLink, useNavigate, useLocation } from "react-router-dom";
import { useEffect, useState } from "react";
import "../../styles/Navbar.css";

export default function Navbar({ theme, setTheme }) {
  const navigate = useNavigate();
  const location = useLocation();

  const [search, setSearch] = useState("");
  const [navbarItems, setNavbarItems] = useState([]);
  const [currentUser, setCurrentUser] = useState(null);
  const [mobileOpen, setMobileOpen] = useState(false);

  const [suggestions, setSuggestions] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(false);

  const [branding, setBranding] = useState({
    brand_name: "BookMind AI",
    logo_type: "text",
    logo_text: "BM",
    logo_image_url: "",
  });

  const authRoutes = [
    "/login",
    "/register",
    "/forgot-password",
    "/reset-password",
    "/verify-email",
  ];

  const isAuthPage = authRoutes.includes(location.pathname);

  useEffect(() => {
    setMobileOpen(false);
    setShowSuggestions(false);
  }, [location.pathname]);

  useEffect(() => {
    const fetchNavbarItems = async () => {
      try {
        const response = await fetch("http://localhost:5000/layout/navbar");
        const data = await response.json();
        setNavbarItems(Array.isArray(data) ? data : data.items || []);
      } catch (error) {
        console.error("Error fetching navbar items:", error);
      }
    };

    const fetchBranding = async () => {
      try {
        const response = await fetch(
          "http://localhost:5000/layout/navbar-settings",
        );
        const data = await response.json();

        setBranding({
          brand_name: data.brand_name || "BookMind AI",
          logo_type: data.logo_type || "text",
          logo_text: data.logo_text || "BM",
          logo_image_url: data.logo_image_url || "",
        });
      } catch (error) {
        console.error("Branding fetch error:", error);
      }
    };

    const restoreSession = async () => {
      try {
        const response = await fetch("http://localhost:5000/api/auth/me", {
          credentials: "include",
        });

        if (response.status === 401) {
          setCurrentUser(null);
          return;
        }

        const data = await response.json();

        if (!response.ok) {
          throw new Error("Auth check failed");
        }

        const user = {
          id: data.user.userId,
          name: data.user.name,
          email: data.user.email,
          role: data.user.role,
        };

        localStorage.setItem("role", user.role);
        localStorage.setItem("bookmindUser", JSON.stringify(user));
        setCurrentUser(user);
      } catch (error) {
        console.error("Session restore error:", error);
        localStorage.removeItem("role");
        localStorage.removeItem("bookmindUser");
        setCurrentUser(null);
      }
    };

    fetchNavbarItems();
    fetchBranding();
    restoreSession();
  }, []);

  useEffect(() => {
    const fetchSuggestions = async () => {
      const trimmed = search.trim();

      if (!trimmed || isAuthPage) {
        setSuggestions([]);
        setShowSuggestions(false);
        return;
      }

      try {
        const response = await fetch(
          `http://localhost:5000/books/search?q=${encodeURIComponent(trimmed)}`,
        );

        const data = await response.json();
        setSuggestions(Array.isArray(data) ? data : []);
        setShowSuggestions(true);
      } catch (error) {
        console.error("Suggestion error:", error);
        setSuggestions([]);
        setShowSuggestions(false);
      }
    };

    const delay = setTimeout(fetchSuggestions, 300);
    return () => clearTimeout(delay);
  }, [search, isAuthPage]);

  const handleSearch = (e) => {
    e.preventDefault();
    const trimmedSearch = search.trim();
    if (!trimmedSearch) return;

    setMobileOpen(false);
    setShowSuggestions(false);
    navigate(`/books?search=${encodeURIComponent(trimmedSearch)}`);
  };

  const handleSuggestionClick = (bookId) => {
    setSearch("");
    setSuggestions([]);
    setShowSuggestions(false);
    setMobileOpen(false);
    navigate(`/book/${bookId}`);
  };

  const handleLogout = async () => {
    try {
      const response = await fetch("http://localhost:5000/api/auth/logout", {
        method: "POST",
        credentials: "include",
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Logout failed");
      }
    } catch (error) {
      console.error("Logout error:", error);
    } finally {
      localStorage.removeItem("role");
      localStorage.removeItem("bookmindUser");
      setCurrentUser(null);
      setMobileOpen(false);
      navigate("/login");
    }
  };

  const toggleTheme = () => {
    setTheme(theme === "dark" ? "light" : "dark");
  };

  const goToPath = (path) => {
    setMobileOpen(false);
    navigate(path.startsWith("/") ? path : `/${path}`);
  };

  const linkItems = navbarItems.filter((item) => item.item_type === "link");
  const buttonItems = navbarItems.filter((item) => item.item_type === "button");

  const renderNavLinks = (extraClass = "") => (
    <>
      {linkItems.map((item) => (
        <NavLink
          key={item.id}
          to={item.path.startsWith("/") ? item.path : `/${item.path}`}
          className={`innerPageNavbar__link ${extraClass}`}
          onClick={() => setMobileOpen(false)}
        >
          {item.label}
        </NavLink>
      ))}

      {currentUser?.role === "admin" && (
        <NavLink
          to="/admin/about"
          className={`innerPageNavbar__link ${extraClass}`}
          onClick={() => setMobileOpen(false)}
        >
          Admin
        </NavLink>
      )}

      {currentUser?.role === "user" && (
        <NavLink
          to="/my-library"
          className={`innerPageNavbar__link ${extraClass}`}
          onClick={() => setMobileOpen(false)}
        >
          My Books
        </NavLink>
      )}
    </>
  );

  return (
    <header className="innerPageNavbar">
      <div className="innerPageNavbar__inner">
        <button
          className="innerPageNavbar__brand"
          type="button"
          onClick={() => goToPath("/")}
        >
          {branding.logo_type === "image" && branding.logo_image_url ? (
            <img
              src={branding.logo_image_url}
              alt="BookMind logo"
              className="innerPageNavbar__logoImage"
            />
          ) : (
            <span className="innerPageNavbar__logo">
              {branding.logo_text || "BM"}
            </span>
          )}

          <span className="innerPageNavbar__brandText">
            {branding.brand_name || "BookMind AI"}
          </span>
        </button>

        {!isAuthPage && (
          <>
            <button
              className={`innerPageNavbar__menuButton ${
                mobileOpen ? "is-open" : ""
              }`}
              type="button"
              aria-label="Toggle navigation menu"
              aria-expanded={mobileOpen}
              onClick={() => setMobileOpen((prev) => !prev)}
            >
              <span></span>
              <span></span>
              <span></span>
            </button>

            <form className="innerPageNavbar__search" onSubmit={handleSearch}>
              <div className="searchBox">
                <input
                  className="innerPageNavbar__searchInput"
                  type="text"
                  placeholder="Search books..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  onFocus={() => {
                    if (suggestions.length > 0) setShowSuggestions(true);
                  }}
                />

                {showSuggestions && (
                  <div className="suggestions">
                    {suggestions.length > 0 ? (
                      suggestions.map((book) => (
                        <button
                          key={book.id}
                          type="button"
                          className="suggestionItem"
                          onClick={() => handleSuggestionClick(book.id)}
                        >
                          {book.title} — {book.author}
                        </button>
                      ))
                    ) : (
                      <div className="suggestionItem">No results found</div>
                    )}
                  </div>
                )}
              </div>
            </form>

            <nav className="innerPageNavbar__nav">{renderNavLinks()}</nav>

            <div className="innerPageNavbar__actions">
              <button
                className="themeToggle"
                type="button"
                onClick={toggleTheme}
                aria-label="Toggle theme"
                title={
                  theme === "dark"
                    ? "Switch to light mode"
                    : "Switch to dark mode"
                }
              >
                {theme === "dark" ? "☀" : "🌙"}
              </button>

              {currentUser ? (
                <>
                  <span className="innerPageNavbar__welcome">
                    Hi, {currentUser.name}
                  </span>

                  <button
                    className="innerPageNavbar__login"
                    type="button"
                    onClick={handleLogout}
                    aria-label="Logout"
                    title="Logout"
                  >
                    ↩
                  </button>

                  <button
                    className="innerPageNavbar__upload"
                    type="button"
                    onClick={() => goToPath("/upload")}
                  >
                    Upload
                  </button>
                </>
              ) : (
                buttonItems.map((item) => {
                  if (item.label.toLowerCase() === "login") {
                    return (
                      <button
                        key={item.id}
                        className="innerPageNavbar__login"
                        type="button"
                        onClick={() => goToPath(item.path)}
                        aria-label={item.label}
                      >
                        {item.icon || "👤"}
                      </button>
                    );
                  }

                  return (
                    <button
                      key={item.id}
                      className="innerPageNavbar__upload"
                      type="button"
                      onClick={() => goToPath(item.path)}
                    >
                      {item.label}
                    </button>
                  );
                })
              )}
            </div>

            <div
              className={`innerPageNavbar__mobilePanel ${
                mobileOpen ? "is-open" : ""
              }`}
            >
              <nav className="innerPageNavbar__mobileNav">
                {renderNavLinks("innerPageNavbar__mobileLink")}
              </nav>

              <div className="innerPageNavbar__mobileActions">
                {currentUser ? (
                  <>
                    <span className="innerPageNavbar__welcome">
                      Hi, {currentUser.name}
                    </span>

                    <button
                      className="innerPageNavbar__upload"
                      type="button"
                      onClick={() => goToPath("/upload")}
                    >
                      Upload
                    </button>

                    <button
                      className="innerPageNavbar__login"
                      type="button"
                      onClick={handleLogout}
                      aria-label="Logout"
                      title="Logout"
                    >
                      ↩
                    </button>
                  </>
                ) : (
                  buttonItems.map((item) => (
                    <button
                      key={`mobile-${item.id}`}
                      className={
                        item.label.toLowerCase() === "login"
                          ? "innerPageNavbar__login"
                          : "innerPageNavbar__upload"
                      }
                      type="button"
                      onClick={() => goToPath(item.path)}
                      aria-label={item.label}
                    >
                      {item.label.toLowerCase() === "login"
                        ? item.icon || "👤"
                        : item.label}
                    </button>
                  ))
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </header>
  );
}