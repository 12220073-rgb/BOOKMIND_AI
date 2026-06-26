import { useEffect, useMemo, useState, useCallback } from "react";

export default function ManageBooks({ setNotification }) {
  const [books, setBooks] = useState([]);
  const [libraries, setLibraries] = useState([]);
  const [loading, setLoading] = useState(true);

  const [searchInput, setSearchInput] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [languageFilter, setLanguageFilter] = useState("");

  const [newBook, setNewBook] = useState({
    library_id: "",
    title: "",
    author: "",
    language: "",
    description: "",
    cover_url: "",
    genre: "",
    estimated_read_time: "",
    is_featured: false,
    is_active: true,
  });

  const [newBookCoverFile, setNewBookCoverFile] = useState(null);
  const [newBookCoverPreview, setNewBookCoverPreview] = useState("");

  const notify = useCallback(
    (message, type = "success") => {
      setNotification?.({ message, type });
    },
    [setNotification],
  );

  const parseResponse = useCallback(async (response, fallbackMessage) => {
    if (!response) throw new Error(fallbackMessage);

    const contentType = response.headers?.get("content-type") || "";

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
  }, []);

  const validateImageFile = useCallback(
    (file) => {
      if (!file) return false;

      if (!file.type?.startsWith("image/")) {
        notify("Only image files are allowed", "error");
        return false;
      }

      if (file.size > 2 * 1024 * 1024) {
        notify("Max image size is 2MB", "error");
        return false;
      }

      return true;
    },
    [notify],
  );

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);

      const [booksRes, librariesRes] = await Promise.all([
        fetch("http://localhost:5000/books", { credentials: "include" }),
        fetch("http://localhost:5000/libraries", { credentials: "include" }),
      ]);

      const booksData = await parseResponse(booksRes, "Failed to fetch books");
      const librariesData = await parseResponse(
        librariesRes,
        "Failed to fetch libraries",
      );

      setBooks(Array.isArray(booksData) ? booksData : []);
      setLibraries(Array.isArray(librariesData) ? librariesData : []);
    } catch (error) {
      console.error(error);
      notify(error.message || "Something went wrong", "error");
    } finally {
      setLoading(false);
    }
  }, [notify, parseResponse]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  useEffect(() => {
    return () => {
      if (newBookCoverPreview?.startsWith("blob:")) {
        URL.revokeObjectURL(newBookCoverPreview);
      }

      books.forEach((book) => {
        if (book.cover_url?.startsWith("blob:")) {
          URL.revokeObjectURL(book.cover_url);
        }
      });
    };
  }, [newBookCoverPreview, books]);

  const handleBookChange = useCallback((id, field, value) => {
    setBooks((prev) =>
      prev.map((book) => (book.id === id ? { ...book, [field]: value } : book)),
    );
  }, []);

  const handleExistingBookCoverChange = useCallback(
    (id, file) => {
      if (!file || !validateImageFile(file)) return;

      const previewUrl = URL.createObjectURL(file);

      setBooks((prev) =>
        prev.map((book) => {
          if (book.id !== id) return book;

          if (book.cover_url?.startsWith("blob:")) {
            URL.revokeObjectURL(book.cover_url);
          }

          return {
            ...book,
            cover_file: file,
            cover_url: previewUrl,
          };
        }),
      );
    },
    [validateImageFile],
  );

  const handleSave = useCallback(
    async (book) => {
      try {
        let response;

        if (book.cover_file) {
          const formData = new FormData();
          formData.append("library_id", book.library_id || "");
          formData.append("title", book.title || "");
          formData.append("author", book.author || "");
          formData.append("language", book.language || "");
          formData.append("description", book.description || "");
          formData.append("cover_url", book.cover_url || "");
          formData.append("genre", book.genre || "");
          formData.append(
            "estimated_read_time",
            book.estimated_read_time || "",
          );
          formData.append("is_featured", String(!!book.is_featured));
          formData.append("is_active", String(!!book.is_active));
          formData.append("cover", book.cover_file);

          response = await fetch(`http://localhost:5000/books/${book.id}`, {
            method: "PUT",
            credentials: "include",
            body: formData,
          });
        } else {
          const { cover_file: _coverFile, ...bookPayload } = book;

          response = await fetch(`http://localhost:5000/books/${book.id}`, {
            method: "PUT",
            credentials: "include",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(bookPayload),
          });
        }

        await parseResponse(response, "Failed to update book");
        notify("Book updated successfully", "success");
        await fetchData();
      } catch (error) {
        notify(error.message || "Failed to update book", "error");
      }
    },
    [fetchData, notify, parseResponse],
  );

  const handleDelete = useCallback(
    async (id) => {
      try {
        const response = await fetch(`http://localhost:5000/books/${id}`, {
          method: "DELETE",
          credentials: "include",
        });

        await parseResponse(response, "Failed to delete book");
        notify("Book deleted successfully", "success");
        await fetchData();
      } catch (error) {
        notify(error.message || "Failed to delete book", "error");
      }
    },
    [fetchData, notify, parseResponse],
  );

  const handleNewBookCoverChange = useCallback(
    (e) => {
      const file = e.target.files?.[0];
      if (!file || !validateImageFile(file)) return;

      if (newBookCoverPreview?.startsWith("blob:")) {
        URL.revokeObjectURL(newBookCoverPreview);
      }

      const previewUrl = URL.createObjectURL(file);

      setNewBookCoverFile(file);
      setNewBookCoverPreview(previewUrl);
      setNewBook((prev) => ({ ...prev, cover_url: "" }));
    },
    [newBookCoverPreview, validateImageFile],
  );

  const handleAdd = useCallback(
    async (e) => {
      e.preventDefault();

      try {
        let response;

        if (newBookCoverFile) {
          const formData = new FormData();
          Object.entries(newBook).forEach(([k, v]) => {
            formData.append(k, v ?? "");
          });
          formData.append("cover", newBookCoverFile);

          response = await fetch("http://localhost:5000/books", {
            method: "POST",
            credentials: "include",
            body: formData,
          });
        } else {
          response = await fetch("http://localhost:5000/books", {
            method: "POST",
            credentials: "include",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(newBook),
          });
        }

        await parseResponse(response, "Failed to add book");
        notify("Book added successfully", "success");

        if (newBookCoverPreview?.startsWith("blob:")) {
          URL.revokeObjectURL(newBookCoverPreview);
        }

        setNewBook({
          library_id: "",
          title: "",
          author: "",
          language: "",
          description: "",
          cover_url: "",
          genre: "",
          estimated_read_time: "",
          is_featured: false,
          is_active: true,
        });
        setNewBookCoverFile(null);
        setNewBookCoverPreview("");

        await fetchData();
      } catch (error) {
        notify(error.message || "Failed to add book", "error");
      }
    },
    [
      fetchData,
      newBook,
      newBookCoverFile,
      newBookCoverPreview,
      notify,
      parseResponse,
    ],
  );

  const normalizeLanguage = useCallback(
    (value) =>
      String(value || "")
        .trim()
        .toLowerCase(),
    [],
  );

  const handleSearch = useCallback(() => {
    setSearchTerm(searchInput);
  }, [searchInput]);

  const handleSearchKeyDown = useCallback(
    (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        setSearchTerm(searchInput);
      }
    },
    [searchInput],
  );

  const filteredBooks = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();

    return books.filter((book) => {
      return (
        (!term || Object.values(book).join(" ").toLowerCase().includes(term)) &&
        (!languageFilter ||
          normalizeLanguage(book.language) ===
            normalizeLanguage(languageFilter))
      );
    });
  }, [books, searchTerm, languageFilter, normalizeLanguage]);

  const stats = useMemo(() => {
    const totalBooks = books.length;

    const englishBooks = books.filter(
      (book) => normalizeLanguage(book.language) === "english",
    ).length;

    const arabicBooks = books.filter(
      (book) => normalizeLanguage(book.language) === "arabic",
    ).length;

    return {
      totalBooks,
      englishBooks,
      arabicBooks,
    };
  }, [books, normalizeLanguage]);

  const getLibraryName = useCallback(
    (libraryId) => {
      const library = libraries.find(
        (lib) => String(lib.id) === String(libraryId),
      );
      return library ? library.name : "Unknown Library";
    },
    [libraries],
  );

  if (loading) return <h1>Loading Books...</h1>;

  return (
    <div>
      <h1 className="adminPageTitle" style={{ marginBottom: "20px" }}>
        Manage Books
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
            Total Books
          </p>
          <h2 style={{ margin: "10px 0 0", color: "#0f1f2e" }}>
            {stats.totalBooks}
          </h2>
        </div>

        <div className="adminCard" style={{ padding: "20px" }}>
          <p style={{ margin: 0, color: "#667085", fontWeight: 600 }}>
            English Books
          </p>
          <h2 style={{ margin: "10px 0 0", color: "#0f1f2e" }}>
            {stats.englishBooks}
          </h2>
        </div>

        <div className="adminCard" style={{ padding: "20px" }}>
          <p style={{ margin: 0, color: "#667085", fontWeight: 600 }}>
            Arabic Books
          </p>
          <h2 style={{ margin: "10px 0 0", color: "#0f1f2e" }}>
            {stats.arabicBooks}
          </h2>
        </div>
      </div>

      <div className="adminCard" style={{ marginBottom: "24px" }}>
        <h2 style={{ marginTop: 0, color: "#0f1f2e" }}>Search Books</h2>

        <div
          className="adminFilters"
          style={{ display: "flex", gap: "12px", flexWrap: "wrap" }}
        >
          <input
            type="text"
            placeholder="Search by title, author, genre, language..."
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
          {filteredBooks.length} book{filteredBooks.length !== 1 ? "s" : ""}{" "}
          found
        </p>
      </div>

      <form
        onSubmit={handleAdd}
        className="adminCard"
        style={{ marginBottom: "30px" }}
      >
        <h2 style={{ marginTop: 0 }}>Add New Book</h2>

        <select
          value={newBook.library_id}
          onChange={(e) =>
            setNewBook((prev) => ({ ...prev, library_id: e.target.value }))
          }
          className="adminSelect"
          style={{ display: "block", marginBottom: "10px", width: "100%" }}
        >
          <option value="">Select Library</option>
          {libraries.map((lib) => (
            <option key={lib.id} value={lib.id}>
              {lib.name}
            </option>
          ))}
        </select>

        <input
          type="text"
          placeholder="Title"
          value={newBook.title}
          onChange={(e) =>
            setNewBook((prev) => ({ ...prev, title: e.target.value }))
          }
          className="adminInput"
          style={{ display: "block", marginBottom: "10px", width: "100%" }}
        />

        <input
          type="text"
          placeholder="Author"
          value={newBook.author}
          onChange={(e) =>
            setNewBook((prev) => ({ ...prev, author: e.target.value }))
          }
          className="adminInput"
          style={{ display: "block", marginBottom: "10px", width: "100%" }}
        />

        <input
          type="text"
          placeholder="Language"
          value={newBook.language}
          onChange={(e) =>
            setNewBook((prev) => ({ ...prev, language: e.target.value }))
          }
          className="adminInput"
          style={{ display: "block", marginBottom: "10px", width: "100%" }}
        />

        <input
          type="text"
          placeholder="Genre"
          value={newBook.genre}
          onChange={(e) =>
            setNewBook((prev) => ({ ...prev, genre: e.target.value }))
          }
          className="adminInput"
          style={{ display: "block", marginBottom: "10px", width: "100%" }}
        />

        <input
          type="text"
          placeholder="Estimated Read Time"
          value={newBook.estimated_read_time}
          onChange={(e) =>
            setNewBook((prev) => ({
              ...prev,
              estimated_read_time: e.target.value,
            }))
          }
          className="adminInput"
          style={{ display: "block", marginBottom: "10px", width: "100%" }}
        />

        <div
          style={{
            marginBottom: "12px",
            padding: "18px",
            border: "2px dashed #d0d5dd",
            borderRadius: "14px",
            textAlign: "center",
            background: "#f9fafb",
          }}
        >
          <input
            type="file"
            accept="image/*"
            onChange={handleNewBookCoverChange}
            style={{ marginBottom: "8px" }}
          />
          <p style={{ margin: 0, fontSize: "13px", color: "#667085" }}>
            Upload book cover (PNG, JPG, JPEG, WEBP - max 2MB)
          </p>
        </div>

        <input
          type="text"
          placeholder="Cover URL"
          value={newBook.cover_url}
          onChange={(e) => {
            if (newBookCoverPreview?.startsWith("blob:")) {
              URL.revokeObjectURL(newBookCoverPreview);
            }

            setNewBookCoverFile(null);
            setNewBookCoverPreview("");
            setNewBook((prev) => ({ ...prev, cover_url: e.target.value }));
          }}
          className="adminInput"
          style={{ display: "block", marginBottom: "10px", width: "100%" }}
        />

        {(newBookCoverPreview || newBook.cover_url) && (
          <div
            style={{
              marginBottom: "16px",
              padding: "14px",
              border: "1px solid #e9eef3",
              borderRadius: "14px",
              background: "#f8fafc",
              display: "inline-flex",
            }}
          >
            <img
              src={newBookCoverPreview || newBook.cover_url}
              alt="Book cover preview"
              style={{
                width: "90px",
                height: "130px",
                objectFit: "cover",
                borderRadius: "12px",
                border: "1px solid #ddd",
              }}
            />
          </div>
        )}

        <textarea
          placeholder="Description"
          value={newBook.description}
          onChange={(e) =>
            setNewBook((prev) => ({ ...prev, description: e.target.value }))
          }
          className="adminInput"
          style={{
            display: "block",
            marginBottom: "10px",
            width: "100%",
            minHeight: "120px",
            resize: "vertical",
          }}
        />

        <label style={{ display: "block", marginBottom: "10px" }}>
          <input
            type="checkbox"
            checked={newBook.is_featured}
            onChange={(e) =>
              setNewBook((prev) => ({
                ...prev,
                is_featured: e.target.checked,
              }))
            }
          />{" "}
          Featured
        </label>

        <label style={{ display: "block", marginBottom: "16px" }}>
          <input
            type="checkbox"
            checked={newBook.is_active}
            onChange={(e) =>
              setNewBook((prev) => ({
                ...prev,
                is_active: e.target.checked,
              }))
            }
          />{" "}
          Active
        </label>

        <button type="submit" className="pageBtn">
          Add Book
        </button>
      </form>

      <div className="adminCard">
        <h2 style={{ marginTop: 0, marginBottom: "20px" }}>Books List</h2>

        {filteredBooks.length === 0 ? (
          <div className="emptyState">
            <h3>No books found</h3>
            <p>Try changing the search text or language filter.</p>
          </div>
        ) : (
          filteredBooks.map((book) => (
            <div
              key={book.id}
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
                  {book.title || "Untitled Book"}
                </h3>
                <p style={{ margin: "6px 0 0", color: "#667085" }}>
                  {book.author || "Unknown Author"} •{" "}
                  {book.language || "No Language"} •{" "}
                  {getLibraryName(book.library_id)}
                </p>
              </div>

              <select
                value={book.library_id || ""}
                onChange={(e) =>
                  handleBookChange(
                    book.id,
                    "library_id",
                    Number(e.target.value),
                  )
                }
                className="adminSelect"
                style={{
                  display: "block",
                  marginBottom: "10px",
                  width: "100%",
                }}
              >
                <option value="">Select Library</option>
                {libraries.map((lib) => (
                  <option key={lib.id} value={lib.id}>
                    {lib.name}
                  </option>
                ))}
              </select>

              <input
                type="text"
                value={book.title || ""}
                onChange={(e) =>
                  handleBookChange(book.id, "title", e.target.value)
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
                value={book.author || ""}
                onChange={(e) =>
                  handleBookChange(book.id, "author", e.target.value)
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
                value={book.language || ""}
                onChange={(e) =>
                  handleBookChange(book.id, "language", e.target.value)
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
                value={book.genre || ""}
                onChange={(e) =>
                  handleBookChange(book.id, "genre", e.target.value)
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
                value={book.estimated_read_time || ""}
                onChange={(e) =>
                  handleBookChange(
                    book.id,
                    "estimated_read_time",
                    e.target.value,
                  )
                }
                className="adminInput"
                style={{
                  display: "block",
                  marginBottom: "10px",
                  width: "100%",
                }}
              />

              <div
                style={{
                  marginBottom: "12px",
                  padding: "18px",
                  border: "2px dashed #d0d5dd",
                  borderRadius: "14px",
                  textAlign: "center",
                  background: "#f9fafb",
                }}
              >
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) =>
                    handleExistingBookCoverChange(book.id, e.target.files?.[0])
                  }
                  style={{ marginBottom: "8px" }}
                />
                <p style={{ margin: 0, fontSize: "13px", color: "#667085" }}>
                  Upload new cover (PNG, JPG, JPEG, WEBP - max 2MB)
                </p>
              </div>

              <input
                type="text"
                value={book.cover_url || ""}
                onChange={(e) =>
                  handleBookChange(book.id, "cover_url", e.target.value)
                }
                className="adminInput"
                style={{
                  display: "block",
                  marginBottom: "10px",
                  width: "100%",
                }}
              />

              {book.cover_url && (
                <div
                  style={{
                    marginBottom: "16px",
                    padding: "14px",
                    border: "1px solid #e9eef3",
                    borderRadius: "14px",
                    background: "#f8fafc",
                    display: "inline-flex",
                  }}
                >
                  <img
                    src={book.cover_url}
                    alt="Book cover preview"
                    style={{
                      width: "90px",
                      height: "130px",
                      objectFit: "cover",
                      borderRadius: "12px",
                      border: "1px solid #ddd",
                    }}
                  />
                </div>
              )}

              <textarea
                value={book.description || ""}
                onChange={(e) =>
                  handleBookChange(book.id, "description", e.target.value)
                }
                className="adminInput"
                style={{
                  display: "block",
                  marginBottom: "10px",
                  width: "100%",
                  minHeight: "120px",
                  resize: "vertical",
                }}
              />

              <label style={{ display: "block", marginBottom: "10px" }}>
                <input
                  type="checkbox"
                  checked={!!book.is_featured}
                  onChange={(e) =>
                    handleBookChange(book.id, "is_featured", e.target.checked)
                  }
                />{" "}
                Featured
              </label>

              <label style={{ display: "block", marginBottom: "16px" }}>
                <input
                  type="checkbox"
                  checked={!!book.is_active}
                  onChange={(e) =>
                    handleBookChange(book.id, "is_active", e.target.checked)
                  }
                />{" "}
                Active
              </label>

              <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
                <button
                  type="button"
                  className="pageBtn"
                  onClick={() => handleSave(book)}
                >
                  Save
                </button>
                <button
                  type="button"
                  className="pageBtn"
                  onClick={() => handleDelete(book.id)}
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
