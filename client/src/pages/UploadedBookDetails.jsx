import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import "../styles/bookDetails.css";

const API_BASE_URL = "http://localhost:5000";
const DEFAULT_COVER_URL = "https://placehold.co/220x320?text=Uploaded+Book";

const styles = {
  spacedPanel: {
    marginTop: "18px",
  },
  characterList: {
    paddingLeft: "20px",
  },
  characterItem: {
    marginBottom: "10px",
  },
  extractedText: {
    whiteSpace: "pre-wrap",
  },
  footerActions: {
    marginTop: "30px",
    display: "flex",
    justifyContent: "flex-end",
    gap: "12px",
    flexWrap: "wrap",
  },
  modalBackdrop: {
    position: "fixed",
    inset: 0,
    background: "rgba(2, 6, 23, 0.64)",
    display: "grid",
    placeItems: "center",
    zIndex: 9999,
    padding: "20px",
  },
  modal: {
    width: "min(560px, 100%)",
    borderRadius: "24px",
    background: "#ffffff",
    padding: "24px",
    boxShadow: "0 30px 80px rgba(2, 6, 23, 0.3)",
  },
  modalTitle: {
    margin: 0,
    fontSize: "1.4rem",
    fontWeight: 900,
    color: "#0f172a",
  },
  modalSubtitle: {
    margin: "8px 0 0",
    color: "#64748b",
    lineHeight: 1.6,
  },
  modalSection: {
    marginTop: "20px",
  },
  input: {
    width: "100%",
    border: "1px solid rgba(15, 23, 42, 0.14)",
    borderRadius: "14px",
    padding: "13px 14px",
    outline: "none",
    fontSize: "0.95rem",
    marginTop: "8px",
  },
  modalActions: {
    marginTop: "22px",
    display: "flex",
    justifyContent: "flex-end",
    gap: "12px",
    flexWrap: "wrap",
  },
};

function parseCharacters(value) {
  if (!value) return [];

  try {
    const parsed = typeof value === "string" ? JSON.parse(value) : value;
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    console.error("Failed to parse characters:", error);
    return [];
  }
}

function formatDate(value) {
  if (!value) return "Unknown";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Unknown";
  }

  return date.toLocaleDateString();
}

function formatFileType(value) {
  if (!value) return "Unknown";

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

export default function UploadedBookDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const fileInputRef = useRef(null);

  const [book, setBook] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const [deleteError, setDeleteError] = useState("");
  const [deleting, setDeleting] = useState(false);

  const [coverModalOpen, setCoverModalOpen] = useState(false);
  const [coverUrlInput, setCoverUrlInput] = useState("");
  const [coverSaving, setCoverSaving] = useState(false);
  const [coverError, setCoverError] = useState("");

  const characters = useMemo(() => {
    return parseCharacters(book?.characters);
  }, [book?.characters]);

  const coverUrl = book?.cover_url || DEFAULT_COVER_URL;

  useEffect(() => {
    const controller = new AbortController();

    async function fetchBook() {
      try {
        setLoading(true);
        setLoadError("");
        setDeleteError("");
        setCoverError("");

        const res = await fetch(`${API_BASE_URL}/uploaded-books/${id}`, {
          credentials: "include",
          signal: controller.signal,
        });

        const data = await readJsonResponse(res);

        if (!res.ok) {
          throw new Error(data?.message || "Failed to load uploaded book.");
        }

        setBook(data);
        setCoverUrlInput(data?.cover_url || "");
      } catch (error) {
        if (error.name === "AbortError") return;

        console.error("Uploaded book error:", error);
        setBook(null);
        setLoadError(error.message || "Uploaded book not found.");
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    fetchBook();

    return () => {
      controller.abort();
    };
  }, [id]);

  async function handleSaveCoverUrl() {
    try {
      setCoverSaving(true);
      setCoverError("");

      const res = await fetch(`${API_BASE_URL}/uploaded-books/${id}/cover-url`, {
        method: "PATCH",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          coverUrl: coverUrlInput.trim(),
        }),
      });

      const data = await readJsonResponse(res);

      if (!res.ok) {
        throw new Error(data?.message || "Failed to update cover.");
      }

      setBook(data.uploadedBook);
      setCoverUrlInput(data.coverUrl || data.uploadedBook?.cover_url || "");
      setCoverModalOpen(false);
    } catch (error) {
      console.error("Cover URL update error:", error);
      setCoverError(error.message || "Failed to update cover.");
    } finally {
      setCoverSaving(false);
    }
  }

  async function handleCoverFileChange(event) {
    const selectedFile = event.target.files?.[0];

    if (!selectedFile) return;

    try {
      setCoverSaving(true);
      setCoverError("");

      const formData = new FormData();
      formData.append("cover", selectedFile);

      const res = await fetch(`${API_BASE_URL}/uploaded-books/${id}/cover-file`, {
        method: "POST",
        credentials: "include",
        body: formData,
      });

      const data = await readJsonResponse(res);

      if (!res.ok) {
        throw new Error(data?.message || "Failed to upload cover.");
      }

      setBook(data.uploadedBook);
      setCoverUrlInput(data.coverUrl || data.uploadedBook?.cover_url || "");
      setCoverModalOpen(false);

      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    } catch (error) {
      console.error("Cover file upload error:", error);
      setCoverError(error.message || "Failed to upload cover.");
    } finally {
      setCoverSaving(false);
    }
  }

  async function handleDeleteBook() {
    const confirmed = window.confirm(
      "Are you sure you want to delete this uploaded book? This action cannot be undone."
    );

    if (!confirmed) return;

    try {
      setDeleting(true);
      setDeleteError("");

      const res = await fetch(`${API_BASE_URL}/uploaded-books/${id}`, {
        method: "DELETE",
        credentials: "include",
      });

      const data = await readJsonResponse(res);

      if (!res.ok) {
        throw new Error(data?.message || "Failed to delete book.");
      }

      navigate("/my-library");
    } catch (error) {
      console.error("Delete uploaded book error:", error);
      setDeleteError(error.message || "Failed to delete book.");
    } finally {
      setDeleting(false);
    }
  }

  function closeCoverModal() {
    if (coverSaving) return;

    setCoverModalOpen(false);
    setCoverError("");
    setCoverUrlInput(book?.cover_url || "");

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  if (loading) {
    return <div className="bookDetails">Loading uploaded book...</div>;
  }

  if (!book) {
    return (
      <div className="bookDetails">
        {loadError || "Uploaded book not found."}
      </div>
    );
  }

  return (
    <div className="bookDetails">
      <section className="bookHeader">
        <button
          className="uploadedCoverButton"
          type="button"
          onClick={() => setCoverModalOpen(true)}
          aria-label="Change uploaded book cover"
        >
          <img
            className="bookHeader__cover uploadedCoverButton__image"
            src={coverUrl}
            alt={book.title || "Uploaded book cover"}
          />

          <span className="uploadedCoverButton__overlay">
            {book.cover_url ? "Change cover" : "Set cover"}
          </span>
        </button>

        <div className="bookHeader__info">
          <div className="bookHeader__topRow">
            <h1 className="bookHeader__title">
              {book.title || "Untitled Book"}
            </h1>

            <span className="bookHeader__badge">
              {book.language || "Unknown"}
            </span>
          </div>

          <div className="bookHeader__author">
            {book.author || "Unknown author"}
          </div>

          <p className="bookHeader__about">
            Uploaded file: {book.original_filename || "Unknown file"}
          </p>

          <div className="bookMetaGrid">
            <div className="metaItem">
              <span>Type</span>
              <strong>{formatFileType(book.file_type)}</strong>
            </div>

            <div className="metaItem">
              <span>Uploaded</span>
              <strong>{formatDate(book.created_at)}</strong>
            </div>
          </div>
        </div>
      </section>

      <section className="tabPanel">
        <div className="panel">
          <h2 className="panel__title">Summary</h2>

          <p className="panel__text">
            {book.summary || "No summary generated yet."}
          </p>
        </div>

        <div className="panel" style={styles.spacedPanel}>
          <h2 className="panel__title">Characters</h2>

          {characters.length > 0 ? (
            <ul className="panel__text" style={styles.characterList}>
              {characters.map((item, index) => {
                const name = item?.name || `Character ${index + 1}`;
                const role = item?.role || "";

                return (
                  <li key={`${name}-${index}`} style={styles.characterItem}>
                    <strong>{name}</strong>
                    {role ? ` — ${role}` : ""}
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="panel__text">No characters generated yet.</p>
          )}
        </div>

        <div className="panel" style={styles.spacedPanel}>
          <h2 className="panel__title">Extracted Text</h2>

          <p className="panel__text" style={styles.extractedText}>
            {book.extracted_text || "No extracted text available."}
          </p>
        </div>
      </section>

      {deleteError && <div className="error">{deleteError}</div>}

      <div style={styles.footerActions}>
        <button
          className="btnGhost"
          type="button"
          onClick={handleDeleteBook}
          disabled={deleting}
        >
          {deleting ? "Deleting..." : "Delete Book"}
        </button>

        <button
          className="btnPrimary"
          type="button"
          onClick={() => navigate("/my-library")}
          disabled={deleting}
        >
          Go to My Library
        </button>
      </div>

      {coverModalOpen && (
        <div style={styles.modalBackdrop}>
          <div style={styles.modal}>
            <h2 style={styles.modalTitle}>Update book cover</h2>

            <p style={styles.modalSubtitle}>
              Add a professional cover image using an image URL or upload an
              image from your device.
            </p>

            <div style={styles.modalSection}>
              <label>
                <strong>Image URL</strong>

                <input
                  style={styles.input}
                  type="url"
                  value={coverUrlInput}
                  onChange={(event) => setCoverUrlInput(event.target.value)}
                  placeholder="https://example.com/cover.jpg"
                  disabled={coverSaving}
                />
              </label>
            </div>

            <div style={styles.modalSection}>
              <strong>Or upload from your files</strong>

              <input
                ref={fileInputRef}
                style={styles.input}
                type="file"
                accept="image/*"
                onChange={handleCoverFileChange}
                disabled={coverSaving}
              />
            </div>

            {coverError && <div className="error">{coverError}</div>}

            <div style={styles.modalActions}>
              <button
                className="btnGhost"
                type="button"
                onClick={closeCoverModal}
                disabled={coverSaving}
              >
                Cancel
              </button>

              <button
                className="btnPrimary"
                type="button"
                onClick={handleSaveCoverUrl}
                disabled={coverSaving || !coverUrlInput.trim()}
              >
                {coverSaving ? "Saving..." : "Save URL Cover"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}