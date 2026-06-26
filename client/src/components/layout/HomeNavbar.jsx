import { NavLink, useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import "../../styles/Navbar.css";

export default function HomeNavbar({ theme, setTheme }) {
  const navigate = useNavigate();

  const [navbarItems, setNavbarItems] = useState([]);
  const [search, setSearch] = useState("");
  const [currentUser, setCurrentUser] = useState(null);
  const [suggestions, setSuggestions] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(false);

  const [branding, setBranding] = useState({
    brand_name: "BookMind AI",
    logo_type: "text",
    logo_text: "BM",
    logo_image_url: "",
  });

  useEffect(() => {
    const fetchNavbar = async () => {
      try {
        const response = await fetch("http://localhost:5000/layout/navbar");
        const data = await response.json();
        setNavbarItems(Array.isArray(data) ? data : data.items || []);
      } catch (error) {
        console.error("Navbar fetch error:", error);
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
          localStorage.removeItem("role");
          localStorage.removeItem("bookmindUser");
          setCurrentUser(null);
          return;
        }

        const data = await response.json();

        if (!response.ok) {
          localStorage.removeItem("role");
          localStorage.removeItem("bookmindUser");
          setCurrentUser(null);
          return;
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

    fetchNavbar();
    fetchBranding();
    restoreSession();
  }, []);

  useEffect(() => {
    const fetchSuggestions = async () => {
      const trimmed = search.trim();

      if (!trimmed) {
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
  }, [search]);

  const handleSearch = (e) => {
    e.preventDefault();
    const trimmedSearch = search.trim();
    if (!trimmedSearch) return;

    setShowSuggestions(false);
    navigate(`/books?search=${encodeURIComponent(trimmedSearch)}`);
  };

  const handleSuggestionClick = (bookId) => {
    setSearch("");
    setSuggestions([]);
    setShowSuggestions(false);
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
      navigate("/login");
    }
  };

  const toggleTheme = () => {
    setTheme(theme === "dark" ? "light" : "dark");
  };

  const goToPath = (path) => {
    navigate(path.startsWith("/") ? path : `/${path}`);
  };

  const linkItems = navbarItems.filter(
    (item) => item.item_type === "link" && item.is_active !== false,
  );

  const buttonItems = navbarItems.filter(
    (item) => item.item_type === "button" && item.is_active !== false,
  );

  return (
    <header className="heroNavbar">
      <button
        className="heroNavbar__brand"
        type="button"
        onClick={() => navigate("/")}
      >
        {branding.logo_type === "image" && branding.logo_image_url ? (
          <img
            src={branding.logo_image_url}
            alt="BookMind logo"
            className="heroNavbar__logoImage"
          />
        ) : (
          <span className="heroNavbar__logoMark">
            {branding.logo_text || "BM"}
          </span>
        )}

        <span className="heroNavbar__brandText">
          {branding.brand_name || "BookMind AI"}
        </span>
      </button>

      <form className="heroNavbar__search" onSubmit={handleSearch}>
        <div className="searchBox">
          <input
            className="heroNavbar__searchInput"
            type="text"
            placeholder="Search books, authors..."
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

      <nav className="heroNavbar__nav">
        {linkItems.map((item) => (
          <NavLink
            key={item.id}
            to={item.path.startsWith("/") ? item.path : `/${item.path}`}
            className="heroNavbar__link"
          >
            {item.label}
          </NavLink>
        ))}

        {currentUser?.role === "admin" && (
          <NavLink to="/admin/about" className="heroNavbar__link">
            Admin
          </NavLink>
        )}

        {currentUser?.role === "user" && (
          <NavLink to="/my-library" className="heroNavbar__link">
            My Library
          </NavLink>
        )}
      </nav>

      <div className="heroNavbar__actions">
        <button
          className="themeToggle"
          type="button"
          onClick={toggleTheme}
          aria-label="Toggle theme"
          title={
            theme === "dark" ? "Switch to light mode" : "Switch to dark mode"
          }
        >
          {theme === "dark" ? "☀" : "🌙"}
        </button>

        {currentUser ? (
          <>
            <span className="heroNavbar__welcome">Hi, {currentUser.name}</span>

            <button
              className="heroNavbar__login"
              type="button"
              onClick={handleLogout}
              aria-label="Logout"
              title="Logout"
            >
              ↩
            </button>

            <button
              className="heroNavbar__cta"
              type="button"
              onClick={() => navigate("/upload")}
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
                  className="heroNavbar__login"
                  type="button"
                  onClick={() => goToPath(item.path)}
                  aria-label="Login"
                >
                  {item.icon || "👤"}
                </button>
              );
            }

            return (
              <button
                key={item.id}
                className="heroNavbar__cta"
                type="button"
                onClick={() => goToPath(item.path)}
              >
                {item.label}
              </button>
            );
          })
        )}
      </div>
    </header>
  );
}