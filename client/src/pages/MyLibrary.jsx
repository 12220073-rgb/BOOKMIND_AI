import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import "../styles/myBooks.css";

const API_BASE_URL = "http://localhost:5000";

const DEFAULT_UPLOADED_COVER =
  "https://placehold.co/220x320?text=Uploaded+Book";

const DEFAULT_BOOK_COVER = "https://placehold.co/220x320?text=Book";

const styles = {
  fullWidthBlock: {
    gridColumn: "1 / -1",
  },
  sectionSpacing: {
    gridColumn: "1 / -1",
    marginTop: "28px",
  },
  cardActions: {
    display: "flex",
    gap: "10px",
    flexWrap: "wrap",
    marginTop: "14px",
  },
  dangerButton: {
    background: "rgba(239, 68, 68, 0.08)",
    color: "#b91c1c",
    border: "1px solid rgba(239, 68, 68, 0.22)",
  },
};

function getStoredUser() {
  try {
    const storedUser = localStorage.getItem("bookmindUser");
    return storedUser ? JSON.parse(storedUser) : null;
  } catch (error) {
    console.error("Failed to parse stored user:", error);
    return null;
  }
}

function formatDate(value) {
  if (!value) return "Unknown date";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Unknown date";
  }

  return date.toLocaleDateString();
}

function formatFileType(value) {
  if (!value) return "Uploaded Book";

  if (value === "application/pdf") return "PDF";
  if (value === "text/plain") return "TXT";

  return value;
}

async function readJsonResponse(response) {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

export default function MyLibrary() {
  const navigate = useNavigate();
  const currentUser = useMemo(() => getStoredUser(), []);

  const [savedBooks, setSavedBooks] = useState([]);
  const [uploadedBooks, setUploadedBooks] = useState([]);

  const [loadingSaved, setLoadingSaved] = useState(true);
  const [loadingUploaded, setLoadingUploaded] = useState(true);

  const [savedError, setSavedError] = useState("");
  const [uploadedError, setUploadedError] = useState("");

  const [deletingUploadedBookId, setDeletingUploadedBookId] = useState(null);
  const [unsavingBookId, setUnsavingBookId] = useState(null);

  useEffect(() => {
    if (!currentUser || !currentUser.id) {
      setLoadingSaved(false);
      setLoadingUploaded(false);
      return;
    }

    const controller = new AbortController();

    async function fetchSavedBooks() {
      try {
        setLoadingSaved(true);
        setSavedError("");

        const response = await fetch(
          `${API_BASE_URL}/user-books/saved/${currentUser.id}`,
          {
            credentials: "include",
            signal: controller.signal,
          }
        );

        const data = await readJsonResponse(response);

        if (!response.ok) {
          throw new Error(data?.message || "Failed to fetch saved books.");
        }

        setSavedBooks(Array.isArray(data) ? data : []);
      } catch (error) {
        if (error.name === "AbortError") return;

        console.error("Error fetching saved books:", error);
        setSavedError(error.message || "Failed to fetch saved books.");
      } finally {
        if (!controller.signal.aborted) {
          setLoadingSaved(false);
        }
      }
    }

    async function fetchUploadedBooks() {
      try {
        setLoadingUploaded(true);
        setUploadedError("");

        const response = await fetch(`${API_BASE_URL}/uploaded-books`, {
          credentials: "include",
          signal: controller.signal,
        });

        const data = await readJsonResponse(response);

        if (!response.ok) {
          throw new Error(data?.message || "Failed to fetch uploaded books.");
        }

        setUploadedBooks(Array.isArray(data?.books) ? data.books : []);
      } catch (error) {
        if (error.name === "AbortError") return;

        console.error("Error fetching uploaded books:", error);
        setUploadedError(error.message || "Failed to fetch uploaded books.");
      } finally {
        if (!controller.signal.aborted) {
          setLoadingUploaded(false);
        }
      }
    }

    fetchSavedBooks();
    fetchUploadedBooks();

    return () => {
      controller.abort();
    };
  }, [currentUser]);

  async function handleDeleteUploadedBook(bookId) {
    const confirmed = window.confirm(
      "Are you sure you want to delete this uploaded book? This action cannot be undone."
    );

    if (!confirmed) return;

    try {
      setDeletingUploadedBookId(bookId);
      setUploadedError("");

      const response = await fetch(`${API_BASE_URL}/uploaded-books/${bookId}`, {
        method: "DELETE",
        credentials: "include",
      });

      const data = await readJsonResponse(response);

      if (!response.ok) {
        throw new Error(data?.message || "Failed to delete uploaded book.");
      }

      setUploadedBooks((previousBooks) =>
        previousBooks.filter((book) => book.id !== bookId)
      );
    } catch (error) {
      console.error("Error deleting uploaded book:", error);
      setUploadedError(error.message || "Failed to delete uploaded book.");
    } finally {
      setDeletingUploadedBookId(null);
    }
  }

  async function handleUnsaveBook(bookId) {
    if (!currentUser?.id || !bookId) return;

    const confirmed = window.confirm(
      "Remove this book from your saved library?"
    );

    if (!confirmed) return;

    try {
      setUnsavingBookId(bookId);
      setSavedError("");

      const response = await fetch(`${API_BASE_URL}/user-books/save`, {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          userId: currentUser.id,
          bookId,
        }),
      });

      const data = await readJsonResponse(response);

      if (!response.ok) {
        throw new Error(data?.message || "Failed to unsave book.");
      }

      setSavedBooks((previousBooks) =>
        previousBooks.filter((book) => book.id !== bookId)
      );
    } catch (error) {
      console.error("Error unsaving book:", error);
      setSavedError(error.message || "Failed to unsave book.");
    } finally {
      setUnsavingBookId(null);
    }
  }

  if (!currentUser) {
    return (
      <div className="myBooksPage">
        <section className="myBooksHero">
          <div className="myBooksHero__content">
            <span className="myBooksHero__eyebrow">Your Account</span>

            <h1 className="myBooksHero__title">My Library</h1>

            <p className="myBooksHero__subtitle">
              Please login to view your saved and uploaded books.
            </p>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="myBooksPage">
      <section className="myBooksHero">
        <div className="myBooksHero__content">
          <span className="myBooksHero__eyebrow">Your Account</span>

          <h1 className="myBooksHero__title">
            {currentUser.name || "My"}'s Library
          </h1>

          <p className="myBooksHero__subtitle">
            Your uploaded books and saved platform books are organized here
            privately.
          </p>
        </div>
      </section>

      <section className="myBooksSection">
        <div className="myBooksBlock" style={styles.fullWidthBlock}>
          <h2>Uploaded Books</h2>

          {uploadedError && <p className="error">{uploadedError}</p>}

          {loadingUploaded ? (
            <p>Loading uploaded books...</p>
          ) : uploadedBooks.length === 0 ? (
            <p>No uploaded books yet.</p>
          ) : (
            <div className="myBooksGrid">
              {uploadedBooks.map((book) => (
                <article key={book.id} className="myBookCard">
                  <img
                    className="myBookCard__cover"
                    src={book.cover_url || DEFAULT_UPLOADED_COVER}
                    alt={book.title || "Uploaded book"}
                  />

                  <div className="myBookCard__content">
                    <h3 className="myBookCard__title">
                      {book.title || "Untitled Book"}
                    </h3>

                    <div className="myBookCard__author">
                      {book.author || "Unknown author"}
                    </div>

                    <p className="myBookCard__desc">
                      {book.summary ||
                        `Uploaded ${formatFileType(
                          book.file_type
                        )} file on ${formatDate(book.created_at)}.`}
                    </p>

                    <div style={styles.cardActions}>
                      <button
                        className="myBookCard__btn"
                        type="button"
                        onClick={() => navigate(`/uploaded-book/${book.id}`)}
                        disabled={deletingUploadedBookId === book.id}
                      >
                        Open Book
                      </button>

                      <button
                        className="myBookCard__btn"
                        style={styles.dangerButton}
                        type="button"
                        onClick={() => handleDeleteUploadedBook(book.id)}
                        disabled={deletingUploadedBookId === book.id}
                      >
                        {deletingUploadedBookId === book.id
                          ? "Deleting..."
                          : "Delete"}
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>

        <div className="myBooksBlock" style={styles.sectionSpacing}>
          <h2>Saved Books</h2>

          {savedError && <p className="error">{savedError}</p>}

          {loadingSaved ? (
            <p>Loading saved books...</p>
          ) : savedBooks.length === 0 ? (
            <p>No saved books yet.</p>
          ) : (
            <div className="myBooksGrid">
              {savedBooks.map((book) => (
                <article
                  key={book.saved_id || book.id}
                  className="myBookCard"
                >
                  <img
                    className="myBookCard__cover"
                    src={book.cover_url || DEFAULT_BOOK_COVER}
                    alt={book.title || "Book cover"}
                  />

                  <div className="myBookCard__content">
                    <h3 className="myBookCard__title">
                      {book.title || "Untitled Book"}
                    </h3>

                    <div className="myBookCard__author">
                      {book.author || "Unknown author"}
                    </div>

                    <p className="myBookCard__desc">
                      {book.description || "No description available yet."}
                    </p>

                    <div style={styles.cardActions}>
                      <button
                        className="myBookCard__btn"
                        type="button"
                        onClick={() => navigate(`/book/${book.id}`)}
                        disabled={unsavingBookId === book.id}
                      >
                        Open Book
                      </button>

                      <button
                        className="myBookCard__btn"
                        style={styles.dangerButton}
                        type="button"
                        onClick={() => handleUnsaveBook(book.id)}
                        disabled={unsavingBookId === book.id}
                      >
                        {unsavingBookId === book.id
                          ? "Removing..."
                          : "Unsave"}
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}