import { useEffect, useMemo, useState } from "react";
import { useLocation, useParams } from "react-router-dom";
import BookChatbot from "../components/ai/BookChatbot";
import Notification from "../components/Notifications";
import "../styles/bookDetails.css";

const API_BASE_URL = "http://localhost:5000";

const tabs = [
  { key: "overview", label: "Overview" },
  { key: "summary", label: "Summary" },
  { key: "characters", label: "Characters" },
  { key: "recommendations", label: "Recommendations" },
  { key: "chat", label: "AI Chat" },
];

const styles = {
  list: {
    paddingLeft: "20px",
  },
  listItem: {
    marginBottom: "10px",
  },
};

function parseStoredList(value) {
  if (!value) return [];

  if (Array.isArray(value)) return value;

  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function getStoredUser() {
  try {
    const storedUser = localStorage.getItem("bookmindUser");
    return storedUser ? JSON.parse(storedUser) : null;
  } catch {
    return null;
  }
}

async function readJsonResponse(response) {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

export default function BookDetails() {
  const { id } = useParams();
  const location = useLocation();

  const currentUser = useMemo(() => getStoredUser(), []);

  const initialTab = useMemo(() => {
    const query = new URLSearchParams(location.search);
    const tab = query.get("tab");

    return tab && tabs.some((item) => item.key === tab) ? tab : "summary";
  }, [location.search]);

  const [book, setBook] = useState(null);
  const [aiData, setAiData] = useState(null);

  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState(initialTab);

  const [notification, setNotification] = useState(null);

  const [isSaved, setIsSaved] = useState(false);
  const [checkingSaved, setCheckingSaved] = useState(false);
  const [saving, setSaving] = useState(false);

  const [generatingAI, setGeneratingAI] = useState(false);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    const controller = new AbortController();

    async function fetchData() {
      try {
        setLoading(true);

        const [bookResponse, aiResponse] = await Promise.all([
          fetch(`${API_BASE_URL}/books/${id}`, {
            signal: controller.signal,
          }),
          fetch(`${API_BASE_URL}/chat/book/${id}/context`, {
            signal: controller.signal,
          }),
        ]);

        if (!bookResponse.ok) {
          throw new Error("Failed to fetch book");
        }

        const bookData = await readJsonResponse(bookResponse);
        setBook(bookData);

        if (aiResponse.ok) {
          const aiContext = await readJsonResponse(aiResponse);
          setAiData(aiContext?.ai || null);
        } else {
          setAiData(null);
        }
      } catch (error) {
        if (error.name === "AbortError") return;

        console.error("Error fetching book details:", error);
        setBook(null);
        setAiData(null);
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    fetchData();

    return () => {
      controller.abort();
    };
  }, [id]);

  useEffect(() => {
    const controller = new AbortController();

    async function checkSavedStatus() {
      if (!currentUser?.id || !id) {
        setIsSaved(false);
        return;
      }

      try {
        setCheckingSaved(true);

        const response = await fetch(
          `${API_BASE_URL}/user-books/status/${currentUser.id}/${id}`,
          {
            signal: controller.signal,
          }
        );

        const data = await readJsonResponse(response);

        if (!response.ok) {
          throw new Error(data?.message || "Failed to check saved status.");
        }

        setIsSaved(Boolean(data?.saved));
      } catch (error) {
        if (error.name === "AbortError") return;

        console.error("Saved status error:", error);
        setIsSaved(false);
      } finally {
        if (!controller.signal.aborted) {
          setCheckingSaved(false);
        }
      }
    }

    checkSavedStatus();

    return () => {
      controller.abort();
    };
  }, [currentUser?.id, id]);

  async function handleToggleSaveBook() {
    if (!currentUser?.id) {
      setNotification({
        message: "Please login first to save books.",
        type: "error",
      });
      return;
    }

    if (!book?.id) return;

    try {
      setSaving(true);

      const response = await fetch(`${API_BASE_URL}/user-books/save`, {
        method: isSaved ? "DELETE" : "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          userId: currentUser.id,
          bookId: book.id,
        }),
      });

      const data = await readJsonResponse(response);

      if (!response.ok) {
        throw new Error(
          data?.message || data?.error || "Failed to update saved book."
        );
      }

      setIsSaved(Boolean(data?.saved));

      setNotification({
        message: data?.message || (data?.saved ? "Book saved." : "Book removed."),
        type: "success",
      });
    } catch (error) {
      console.error("Save/unsave book error:", error);

      setNotification({
        message: error.message || "Failed to update saved book.",
        type: "error",
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleGenerateAI() {
    try {
      setGeneratingAI(true);

      const response = await fetch(`${API_BASE_URL}/chat/book/${id}/analyze`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
      });

      const data = await readJsonResponse(response);

      if (!response.ok) {
        throw new Error(data?.error || "Failed to generate AI insights");
      }

      setAiData(data?.ai || null);

      setNotification({
        message: "AI insights generated successfully",
        type: "success",
      });
    } catch (error) {
      console.error("Generate AI error:", error);

      setNotification({
        message: error.message || "Failed to generate AI insights",
        type: "error",
      });
    } finally {
      setGeneratingAI(false);
    }
  }

  if (loading) {
    return <div className="bookDetails">Loading book...</div>;
  }

  if (!book) {
    return <div className="bookDetails">Book not found.</div>;
  }

  const characters = parseStoredList(aiData?.characters);
  const recommendations = parseStoredList(aiData?.recommendations);

  const saveButtonLabel = saving
    ? "Updating..."
    : checkingSaved
      ? "Checking..."
      : isSaved
        ? "Unsave Book"
        : "Save Book";

  return (
    <div className="bookDetails">
      {notification && (
        <Notification
          message={notification.message}
          type={notification.type}
          onClose={() => setNotification(null)}
        />
      )}

      <section className="bookHeader">
        <img
          className="bookHeader__cover"
          src={book.cover_url || "https://placehold.co/220x320?text=Book"}
          alt={book.title || "Book cover"}
        />

        <div className="bookHeader__info">
          <div className="bookHeader__topRow">
            <h1 className="bookHeader__title">{book.title}</h1>

            <span className="bookHeader__badge">
              {book.language || "Unknown"}
            </span>
          </div>

          <div className="bookHeader__author">
            {book.author || "Unknown author"}
          </div>

          <p className="bookHeader__about">
            {book.description || "No description available yet."}
          </p>

          <div className="bookMetaGrid">
            <div className="metaItem">
              <span>Library</span>
              <strong>{book.library_name || "Unknown"}</strong>
            </div>

            <div className="metaItem">
              <span>Genre</span>
              <strong>{book.genre || "Not specified"}</strong>
            </div>

            <div className="metaItem">
              <span>Estimated Reading</span>
              <strong>{book.estimated_read_time || "Unknown"}</strong>
            </div>

            <div className="metaItem">
              <span>Language</span>
              <strong>{book.language || "Unknown"}</strong>
            </div>
          </div>

          <div className="bookHeader__actions">
            <button
              className="btnPrimary"
              type="button"
              onClick={handleGenerateAI}
              disabled={generatingAI}
            >
              {generatingAI ? "Generating..." : "Generate AI Insights"}
            </button>

            <button
              className={isSaved ? "btnSaved" : "btnGhost"}
              type="button"
              onClick={handleToggleSaveBook}
              disabled={saving || checkingSaved}
            >
              {saveButtonLabel}
            </button>
          </div>
        </div>
      </section>

      <nav className="tabs">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            type="button"
            className={`tab ${activeTab === tab.key ? "active" : ""}`}
            onClick={() => setActiveTab(tab.key)}
          >
            {tab.label}
          </button>
        ))}
      </nav>

      <section className="tabPanel">
        {activeTab === "overview" && (
          <div className="panel">
            <h2 className="panel__title">About this book</h2>

            <p className="panel__text">
              {book.description || "No description available."}
            </p>
          </div>
        )}

        {activeTab === "summary" && (
          <div className="panel">
            <h2 className="panel__title">AI Summary</h2>

            <p className="panel__text">
              {aiData?.summary ||
                "No AI summary yet. Click 'Generate AI Insights' first."}
            </p>
          </div>
        )}

        {activeTab === "characters" && (
          <div className="panel">
            <h2 className="panel__title">Characters</h2>

            {characters.length ? (
              <ul className="panel__text" style={styles.list}>
                {characters.map((character, index) => (
                  <li
                    key={`${character}-${index}`}
                    style={styles.listItem}
                  >
                    {character}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="panel__text">
                No character insights yet. Click 'Generate AI Insights' first.
              </p>
            )}
          </div>
        )}

        {activeTab === "recommendations" && (
          <div className="panel">
            <h2 className="panel__title">Recommendations</h2>

            {recommendations.length ? (
              <ul className="panel__text" style={styles.list}>
                {recommendations.map((item, index) => (
                  <li key={`${item}-${index}`} style={styles.listItem}>
                    {item}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="panel__text">
                No recommendations yet. Click 'Generate AI Insights' first.
              </p>
            )}
          </div>
        )}

        {activeTab === "chat" && (
          <div className="panel">
            <h2 className="panel__title">Chat about this book</h2>

            <BookChatbot
              bookId={book.id}
              bookTitle={book.title}
              language={book.language}
              aiData={aiData}
            />
          </div>
        )}
      </section>
    </div>
  );
}