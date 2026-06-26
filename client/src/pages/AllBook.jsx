import { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import ScrollToTopButton from "../components/ScrollToTopButton";
import "../styles/allbook.css";

const API_BASE_URL = "http://localhost:5000";

const DEFAULT_UPLOADED_COVER =
  "https://placehold.co/220x320?text=Uploaded+Book";

const DEFAULT_PLATFORM_COVER =
  "https://placehold.co/220x320?text=Book+Cover";

const styles = {
  uploadedSection: {
    marginBottom: "42px",
  },
  sectionTitleWrap: {
    marginBottom: "20px",
  },
  sectionEyebrow: {
    display: "inline-flex",
    marginBottom: "8px",
    fontSize: "0.78rem",
    fontWeight: 900,
    letterSpacing: "0.12em",
    textTransform: "uppercase",
    color: "#0f766e",
  },
  sectionTitle: {
    margin: 0,
    fontSize: "clamp(1.65rem, 2.5vw, 2.35rem)",
    fontWeight: 950,
    color: "#0f172a",
    letterSpacing: "-0.04em",
  },
  sectionSubtitle: {
    margin: "8px 0 0",
    color: "#64748b",
    lineHeight: 1.7,
    maxWidth: "760px",
  },
  uploadedBadge: {
    background: "linear-gradient(135deg, #2dd4bf, #14b8a6)",
    color: "#042f2e",
  },
  clickableCover: {
    cursor: "pointer",
  },
};

function parseHeroSection(section) {
  if (!section) return null;

  let parsed = {};

  try {
    parsed =
      typeof section.content === "string"
        ? JSON.parse(section.content || "{}")
        : section.content || {};
  } catch {
    parsed = {};
  }

  return {
    ...section,
    raw_content: parsed.raw_content || section.content || "",
    hero_eyebrow: parsed.hero_eyebrow || section.subtitle || "",
    hero_image_front_url: parsed.hero_image_front_url || "",
    hero_image_back_url: parsed.hero_image_back_url || "",
    hero_mark_text: parsed.hero_mark_text || "BM",
  };
}

function normalizeText(value) {
  return typeof value === "string" ? value.toLowerCase().trim() : "";
}

function formatFileType(value) {
  if (!value) return "Uploaded";

  if (value === "application/pdf") return "PDF";
  if (value === "text/plain") return "TXT";

  return value;
}

function formatDate(value) {
  if (!value) return "Unknown date";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Unknown date";
  }

  return date.toLocaleDateString();
}

async function readJsonResponse(response) {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

export default function AllBooks() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [books, setBooks] = useState([]);
  const [uploadedBooks, setUploadedBooks] = useState([]);
  const [hero, setHero] = useState(null);

  const [loading, setLoading] = useState(true);
  const [uploadedLoading, setUploadedLoading] = useState(true);
  const [heroLoading, setHeroLoading] = useState(true);

  const [error, setError] = useState("");
  const [uploadedError, setUploadedError] = useState("");

  const searchTerm = normalizeText(searchParams.get("search"));

  useEffect(() => {
    const controller = new AbortController();

    async function fetchBooks() {
      try {
        setLoading(true);
        setError("");

        const response = await fetch(`${API_BASE_URL}/books`, {
          signal: controller.signal,
        });

        const data = await readJsonResponse(response);

        if (!response.ok) {
          throw new Error(data?.error || "Failed to fetch books.");
        }

        setBooks(Array.isArray(data) ? data : []);
      } catch (err) {
        if (err.name === "AbortError") return;

        console.error("Error fetching books:", err);
        setError("Could not load books from the database.");
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    fetchBooks();

    return () => {
      controller.abort();
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    async function fetchUploadedBooks() {
      try {
        setUploadedLoading(true);
        setUploadedError("");

        const response = await fetch(`${API_BASE_URL}/uploaded-books`, {
          credentials: "include",
          signal: controller.signal,
        });

        const data = await readJsonResponse(response);

        if (response.status === 401) {
          setUploadedBooks([]);
          return;
        }

        if (!response.ok) {
          throw new Error(data?.message || "Failed to fetch uploaded books.");
        }

        setUploadedBooks(Array.isArray(data?.books) ? data.books : []);
      } catch (err) {
        if (err.name === "AbortError") return;

        console.error("Error fetching uploaded books:", err);
        setUploadedError("Could not load your uploaded books.");
      } finally {
        if (!controller.signal.aborted) {
          setUploadedLoading(false);
        }
      }
    }

    fetchUploadedBooks();

    return () => {
      controller.abort();
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    async function fetchHero() {
      try {
        setHeroLoading(true);

        const response = await fetch(
          `${API_BASE_URL}/about-content/by-key/books_hero`,
          {
            signal: controller.signal,
          }
        );

        if (!response.ok) {
          setHero(null);
          return;
        }

        const data = await response.json();
        setHero(parseHeroSection(data));
      } catch (err) {
        if (err.name === "AbortError") return;

        console.error("Error fetching books hero:", err);
        setHero(null);
      } finally {
        if (!controller.signal.aborted) {
          setHeroLoading(false);
        }
      }
    }

    fetchHero();

    return () => {
      controller.abort();
    };
  }, []);

  const filteredBooks = useMemo(() => {
    if (!searchTerm) return books;

    return books.filter((book) => {
      return (
        normalizeText(book.title).includes(searchTerm) ||
        normalizeText(book.author).includes(searchTerm) ||
        normalizeText(book.genre).includes(searchTerm) ||
        normalizeText(book.description).includes(searchTerm) ||
        normalizeText(book.language).includes(searchTerm)
      );
    });
  }, [books, searchTerm]);

  const filteredUploadedBooks = useMemo(() => {
    if (!searchTerm) return uploadedBooks;

    return uploadedBooks.filter((book) => {
      return (
        normalizeText(book.title).includes(searchTerm) ||
        normalizeText(book.author).includes(searchTerm) ||
        normalizeText(book.summary).includes(searchTerm) ||
        normalizeText(book.language).includes(searchTerm) ||
        normalizeText(book.original_filename).includes(searchTerm)
      );
    });
  }, [uploadedBooks, searchTerm]);

  const heroEyebrow = hero?.hero_eyebrow || hero?.subtitle || "Book Collection";

  const heroTitle =
    hero?.title ||
    (searchTerm ? `Search results for "${searchTerm}"` : "Browse all books");

  const heroDescription =
    hero?.raw_content ||
    (searchTerm
      ? "Browse books that match your search by title, author, genre, language, description, or uploaded content."
      : "Explore platform books and review your uploaded books in one organized place.");

  return (
    <div className="allBooksPage">
      <section className="allBooksHero">
        <div className="allBooksHero__content">
          <span className="allBooksHero__eyebrow">
            {heroLoading ? "Book Collection" : heroEyebrow}
          </span>

          <h1 className="allBooksHero__title">{heroTitle}</h1>

          <p className="allBooksHero__subtitle">{heroDescription}</p>
        </div>
      </section>

      <section className="allBooksSection">
        <div style={styles.uploadedSection}>
          <div style={styles.sectionTitleWrap}>
            <span style={styles.sectionEyebrow}>Private Library</span>

            <h2 style={styles.sectionTitle}>Your Uploaded Books</h2>

            <p style={styles.sectionSubtitle}>
              Review the books you uploaded, including extracted text, AI
              summary, characters, and analysis results.
            </p>
          </div>

          {uploadedError && (
            <div className="allBooksState">
              <h2>{uploadedError}</h2>
            </div>
          )}

          {uploadedLoading ? (
            <div className="allBooksState">
              <h2>Loading your uploaded books...</h2>
            </div>
          ) : filteredUploadedBooks.length === 0 ? (
            <div className="allBooksState">
              <h2>
                {searchTerm
                  ? `No uploaded books found for "${searchTerm}".`
                  : "No uploaded books yet."}
              </h2>
            </div>
          ) : (
            <div className="allBooksGrid">
              {filteredUploadedBooks.map((book) => (
                <article key={`uploaded-${book.id}`} className="bookCard">
                  <div className="bookCard__coverWrap">
                    <img
                      className="bookCard__cover"
                      src={book.cover_url || DEFAULT_UPLOADED_COVER}
                      alt={book.title || "Uploaded book"}
                      style={styles.clickableCover}
                      onClick={() => navigate(`/uploaded-book/${book.id}`)}
                    />

                    <span
                      className="bookCard__badge"
                      style={styles.uploadedBadge}
                    >
                      {formatFileType(book.file_type)}
                    </span>
                  </div>

                  <div className="bookCard__content">
                    <h3 className="bookCard__title">
                      {book.title || "Untitled Book"}
                    </h3>

                    <div className="bookCard__author">
                      {book.author || "Unknown author"}
                    </div>

                    <p className="bookCard__desc">
                      {book.summary ||
                        `Uploaded on ${formatDate(book.created_at)} from ${
                          book.original_filename || "your file"
                        }.`}
                    </p>

                    <button
                      className="bookCard__btn"
                      type="button"
                      onClick={() => navigate(`/uploaded-book/${book.id}`)}
                    >
                      Review Uploaded Book
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>

        <div>
          <div style={styles.sectionTitleWrap}>
            <span style={styles.sectionEyebrow}>Platform Collection</span>

            <h2 style={styles.sectionTitle}>Platform Books</h2>

            <p style={styles.sectionSubtitle}>
              Browse the books available in the platform collection.
            </p>
          </div>

          {loading && (
            <div className="allBooksState">
              <h2>Loading books...</h2>
            </div>
          )}

          {error && (
            <div className="allBooksState">
              <h2>{error}</h2>
            </div>
          )}

          {!loading && !error && filteredBooks.length === 0 && (
            <div className="allBooksState">
              <h2>
                {searchTerm
                  ? `No platform books found for "${searchTerm}".`
                  : "No platform books found."}
              </h2>
            </div>
          )}

          {!loading && !error && filteredBooks.length > 0 && (
            <div className="allBooksGrid">
              {filteredBooks.map((book) => (
                <article key={`book-${book.id}`} className="bookCard">
                  <div className="bookCard__coverWrap">
                    <img
                      className="bookCard__cover"
                      src={book.cover_url || DEFAULT_PLATFORM_COVER}
                      alt={book.title || "Book cover"}
                    />

                    <span className="bookCard__badge">
                      {book.language || "Unknown"}
                    </span>
                  </div>

                  <div className="bookCard__content">
                    <h3 className="bookCard__title">
                      {book.title || "Untitled Book"}
                    </h3>

                    <div className="bookCard__author">
                      {book.author || "Unknown author"}
                    </div>

                    <p className="bookCard__desc">
                      {book.description || "No description available yet."}
                    </p>

                    <button
                      className="bookCard__btn"
                      type="button"
                      onClick={() => navigate(`/book/${book.id}`)}
                    >
                      Open Book
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>

      <ScrollToTopButton />
    </div>
  );
}