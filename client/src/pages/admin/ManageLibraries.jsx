import { useEffect, useMemo, useState, useCallback } from "react";

export default function ManageLibraries({ setNotification }) {
  const [libraries, setLibraries] = useState([]);
  const [loading, setLoading] = useState(true);

  const [searchInput, setSearchInput] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [languageFilter, setLanguageFilter] = useState("");

  const [newLibrary, setNewLibrary] = useState({
    name: "",
    language: "",
    description: "",
  });

  const notify = useCallback(
    (message, type = "success") => {
      if (typeof setNotification === "function") {
        setNotification({ message, type });
      }
    },
    [setNotification],
  );

  const parseResponse = async (response, fallbackMessage) => {
    const contentType = response.headers.get("content-type") || "";

    if (contentType.includes("application/json")) {
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || data.message || fallbackMessage);
      }
      return data;
    }

    const text = await response.text();
    if (!response.ok) {
      throw new Error(text || fallbackMessage);
    }

    return text;
  };

  const fetchLibraries = useCallback(async () => {
    try {
      const response = await fetch("http://localhost:5000/libraries", {
        credentials: "include",
      });
      const data = await parseResponse(response, "Failed to fetch libraries");
      setLibraries(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error("Error fetching libraries:", error);
      notify(error.message, "error");
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    fetchLibraries();
  }, [fetchLibraries]);

  const handleLibraryChange = (id, field, value) => {
    setLibraries((prev) =>
      prev.map((library) =>
        library.id === id ? { ...library, [field]: value } : library,
      ),
    );
  };

  const handleSave = async (library) => {
    try {
      const response = await fetch(
        `http://localhost:5000/libraries/${library.id}`,
        {
          method: "PUT",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: library.name,
            language: library.language,
            description: library.description,
          }),
        },
      );

      await parseResponse(response, "Failed to update library");
      notify("Library updated successfully", "success");
      fetchLibraries();
    } catch (error) {
      console.error(error);
      notify(error.message, "error");
    }
  };

  const handleDelete = async (id) => {
    try {
      const response = await fetch(`http://localhost:5000/libraries/${id}`, {
        method: "DELETE",
        credentials: "include",
      });

      await parseResponse(response, "Failed to delete library");
      notify("Library deleted successfully", "success");
      fetchLibraries();
    } catch (error) {
      console.error(error);
      notify(error.message, "error");
    }
  };

  const handleAdd = async (e) => {
    e.preventDefault();

    try {
      const response = await fetch("http://localhost:5000/libraries", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newLibrary),
      });

      await parseResponse(response, "Failed to add library");
      notify("Library added successfully", "success");

      setNewLibrary({
        name: "",
        language: "",
        description: "",
      });

      fetchLibraries();
    } catch (error) {
      console.error(error);
      notify(error.message, "error");
    }
  };

  const normalizeLanguage = (value) =>
    String(value || "")
      .trim()
      .toLowerCase();

  const stats = useMemo(() => {
    const totalLibraries = libraries.length;
    const englishLibraries = libraries.filter(
      (library) => normalizeLanguage(library.language) === "english",
    ).length;
    const arabicLibraries = libraries.filter(
      (library) => normalizeLanguage(library.language) === "arabic",
    ).length;

    return { totalLibraries, englishLibraries, arabicLibraries };
  }, [libraries]);

  const filteredLibraries = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();

    return libraries.filter((library) => {
      const matchesSearch =
        !term ||
        String(library.name || "")
          .toLowerCase()
          .includes(term) ||
        String(library.language || "")
          .toLowerCase()
          .includes(term) ||
        String(library.description || "")
          .toLowerCase()
          .includes(term);

      const matchesLanguage =
        !languageFilter ||
        normalizeLanguage(library.language) ===
          normalizeLanguage(languageFilter);

      return matchesSearch && matchesLanguage;
    });
  }, [libraries, searchTerm, languageFilter]);

  const handleSearch = () => {
    setSearchTerm(searchInput);
  };

  const handleSearchKeyDown = (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      handleSearch();
    }
  };

  if (loading) {
    return <h1>Loading Libraries...</h1>;
  }

  return (
    <div>
      <h1 className="adminPageTitle" style={{ marginBottom: "20px" }}>
        Manage Libraries
      </h1>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
          gap: "16px",
          marginBottom: "24px",
        }}
      >
        <div className="adminCard" style={{ padding: "20px" }}>
          <p style={{ margin: 0, color: "#667085", fontWeight: 600 }}>
            Total Libraries
          </p>
          <h2 style={{ margin: "10px 0 0", color: "#0f1f2e" }}>
            {stats.totalLibraries}
          </h2>
        </div>

        <div className="adminCard" style={{ padding: "20px" }}>
          <p style={{ margin: 0, color: "#667085", fontWeight: 600 }}>
            English Libraries
          </p>
          <h2 style={{ margin: "10px 0 0", color: "#0f1f2e" }}>
            {stats.englishLibraries}
          </h2>
        </div>

        <div className="adminCard" style={{ padding: "20px" }}>
          <p style={{ margin: 0, color: "#667085", fontWeight: 600 }}>
            Arabic Libraries
          </p>
          <h2 style={{ margin: "10px 0 0", color: "#0f1f2e" }}>
            {stats.arabicLibraries}
          </h2>
        </div>
      </div>

      <div className="adminCard" style={{ marginBottom: "24px" }}>
        <h2 style={{ marginTop: 0, color: "#0f1f2e" }}>Search Libraries</h2>

        <div
          className="adminFilters"
          style={{ display: "flex", gap: "12px", flexWrap: "wrap" }}
        >
          <input
            type="text"
            placeholder="Search by name, language, or description..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            onKeyDown={handleSearchKeyDown}
            className="adminInput"
          />

          <select
            value={languageFilter}
            onChange={(e) => setLanguageFilter(e.target.value)}
            className="adminSelect"
          >
            <option value="">All Languages</option>
            <option value="English">English</option>
            <option value="Arabic">Arabic</option>
          </select>

          <button type="button" className="pageBtn" onClick={handleSearch}>
            Search
          </button>
        </div>

        <p className="resultsText" style={{ marginTop: "16px" }}>
          {filteredLibraries.length} librar
          {filteredLibraries.length !== 1 ? "ies" : "y"} found
        </p>
      </div>

      <form
        onSubmit={handleAdd}
        className="adminCard"
        style={{ marginBottom: "30px" }}
      >
        <h2 style={{ marginTop: 0 }}>Add New Library</h2>

        <input
          type="text"
          placeholder="Library Name"
          value={newLibrary.name}
          onChange={(e) =>
            setNewLibrary({ ...newLibrary, name: e.target.value })
          }
          className="adminInput"
          style={{
            display: "block",
            marginBottom: "10px",
            width: "100%",
          }}
        />

        <input
          type="text"
          placeholder="Language"
          value={newLibrary.language}
          onChange={(e) =>
            setNewLibrary({ ...newLibrary, language: e.target.value })
          }
          className="adminInput"
          style={{
            display: "block",
            marginBottom: "10px",
            width: "100%",
          }}
        />

        <textarea
          placeholder="Description"
          value={newLibrary.description}
          onChange={(e) =>
            setNewLibrary({ ...newLibrary, description: e.target.value })
          }
          className="adminInput"
          style={{
            display: "block",
            marginBottom: "16px",
            width: "100%",
            minHeight: "120px",
            resize: "vertical",
          }}
        />

        <button type="submit" className="pageBtn">
          Add Library
        </button>
      </form>

      <div className="adminCard">
        <h2 style={{ marginTop: 0, marginBottom: "20px" }}>Libraries List</h2>

        {filteredLibraries.length === 0 ? (
          <div className="emptyState">
            <h3>No libraries found</h3>
            <p>Try changing the search text or language filter.</p>
          </div>
        ) : (
          filteredLibraries.map((library) => (
            <div
              key={library.id}
              style={{
                marginBottom: "24px",
                padding: "20px",
                background: "#f8fafc",
                borderRadius: "16px",
                border: "1px solid #e9eef3",
              }}
            >
              <div style={{ marginBottom: "12px" }}>
                <h3 style={{ margin: 0, color: "#0f1f2e" }}>
                  {library.name || "Untitled Library"}
                </h3>
                <p style={{ margin: "6px 0 0", color: "#667085" }}>
                  {library.language || "No Language"}
                </p>
              </div>

              <input
                type="text"
                value={library.name || ""}
                onChange={(e) =>
                  handleLibraryChange(library.id, "name", e.target.value)
                }
                className="adminInput"
                style={{
                  display: "block",
                  marginBottom: "10px",
                  width: "100%",
                }}
              />

              <input
                type="text"
                value={library.language || ""}
                onChange={(e) =>
                  handleLibraryChange(library.id, "language", e.target.value)
                }
                className="adminInput"
                style={{
                  display: "block",
                  marginBottom: "10px",
                  width: "100%",
                }}
              />

              <textarea
                value={library.description || ""}
                onChange={(e) =>
                  handleLibraryChange(library.id, "description", e.target.value)
                }
                className="adminInput"
                style={{
                  display: "block",
                  marginBottom: "16px",
                  width: "100%",
                  minHeight: "120px",
                  resize: "vertical",
                }}
              />

              <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
                <button
                  type="button"
                  className="pageBtn"
                  onClick={() => handleSave(library)}
                >
                  Save
                </button>
                <button
                  type="button"
                  className="pageBtn"
                  onClick={() => handleDelete(library.id)}
                  style={{ background: "#b42318" }}
                >
                  Delete
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
