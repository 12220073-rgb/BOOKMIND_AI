import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import ScrollToTopButton from "../components/ScrollToTopButton";
import "../styles/chat.css";

const API_BASE_URL = "http://localhost:5000";

const parseHeroSection = (section) => {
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
};

const suggestedPrompts = [
  "Give me a short summary of this book",
  "Who are the most important characters?",
  "What are the main themes in this book?",
  "What is the main message of this book?",
  "Recommend books similar to this one",
  "What lessons can I learn from this book?",
];

const aiFeatures = [
  {
    title: "Summarize books",
    description:
      "Get a clear and quick overview of a book’s main ideas, message, and purpose.",
  },
  {
    title: "Explain characters",
    description:
      "Understand important characters, central figures, and how they shape the work.",
  },
  {
    title: "Discuss themes",
    description:
      "Explore lessons, meaning, symbols, and the deeper ideas behind the book.",
  },
  {
    title: "Recommend similar books",
    description:
      "Discover related books based on genre, content, and overall reading experience.",
  },
];

const styles = {
  resultsBox: {
    marginTop: "22px",
    borderRadius: "22px",
    background: "rgba(2, 6, 23, 0.45)",
    border: "1px solid rgba(148, 163, 184, 0.18)",
    padding: "16px",
    boxShadow: "0 18px 45px rgba(2, 6, 23, 0.22)",
  },
  mutedText: {
    color: "#cbd5e1",
    fontWeight: 700,
  },
  resultsGrid: {
    display: "grid",
    gap: "12px",
  },
  resultCard: {
    display: "grid",
    gridTemplateColumns: "1fr auto",
    gap: "14px",
    alignItems: "center",
    border: "1px solid rgba(148, 163, 184, 0.16)",
    background: "rgba(15, 23, 42, 0.72)",
    borderRadius: "18px",
    padding: "16px",
  },
  resultTitle: {
    fontWeight: 900,
    fontSize: "1rem",
    color: "#f8fafc",
  },
  resultMeta: {
    color: "#94a3b8",
    marginTop: 5,
    fontSize: "0.95rem",
  },
  resultLanguage: {
    color: "#64748b",
    marginTop: 5,
    fontSize: "0.9rem",
  },
  chatNowButton: {
    border: "none",
    borderRadius: "14px",
    padding: "12px 16px",
    cursor: "pointer",
    fontWeight: 900,
    background: "linear-gradient(135deg, #2dd4bf, #14b8a6)",
    color: "#042f2e",
    minWidth: "112px",
    boxShadow: "0 10px 22px rgba(20, 184, 166, 0.25)",
  },
  contentSection: {
    width: "min(1400px, calc(100% - 48px))",
    margin: "32px auto 0",
    display: "grid",
    gap: "26px",
  },
  promptCard: {
    borderRadius: "30px",
    padding: "34px",
    background:
      "linear-gradient(135deg, rgba(15,23,42,0.98), rgba(30,41,59,0.96))",
    border: "1px solid rgba(148, 163, 184, 0.16)",
    boxShadow: "0 28px 70px rgba(15, 23, 42, 0.22)",
    position: "relative",
    overflow: "hidden",
  },
  promptGlow: {
    position: "absolute",
    width: "220px",
    height: "220px",
    borderRadius: "999px",
    background: "rgba(45, 212, 191, 0.13)",
    top: "-90px",
    right: "-70px",
    filter: "blur(4px)",
  },
  relativeContent: {
    position: "relative",
    zIndex: 1,
  },
  darkEyebrow: {
    display: "inline-flex",
    alignItems: "center",
    gap: "8px",
    padding: "8px 12px",
    borderRadius: "999px",
    background: "rgba(45, 212, 191, 0.12)",
    border: "1px solid rgba(45, 212, 191, 0.18)",
    color: "#5eead4",
    fontWeight: 800,
    fontSize: "0.82rem",
    marginBottom: "14px",
  },
  darkTitle: {
    margin: 0,
    fontSize: "clamp(1.8rem, 3vw, 2.45rem)",
    fontWeight: 950,
    color: "#f8fafc",
    letterSpacing: "-0.04em",
  },
  darkSubtitle: {
    margin: "10px 0 0",
    color: "#94a3b8",
    fontSize: "1.02rem",
    lineHeight: 1.7,
    maxWidth: "820px",
  },
  promptList: {
    display: "flex",
    flexWrap: "wrap",
    gap: "12px",
    marginTop: "24px",
  },
  selectedPromptBox: {
    marginTop: "22px",
    padding: "16px 18px",
    borderRadius: "18px",
    background: "rgba(45, 212, 191, 0.1)",
    border: "1px solid rgba(45, 212, 191, 0.2)",
    color: "#ccfbf1",
    lineHeight: 1.6,
  },
  selectedPromptLabel: {
    color: "#5eead4",
  },
  featuresCard: {
    borderRadius: "30px",
    padding: "34px",
    background:
      "linear-gradient(135deg, rgba(255,255,255,0.92), rgba(248,250,252,0.82))",
    border: "1px solid rgba(15, 23, 42, 0.08)",
    boxShadow: "0 28px 70px rgba(15, 23, 42, 0.1)",
  },
  lightEyebrow: {
    display: "inline-flex",
    alignItems: "center",
    gap: "8px",
    padding: "8px 12px",
    borderRadius: "999px",
    background: "rgba(20, 184, 166, 0.1)",
    color: "#0f766e",
    fontWeight: 900,
    fontSize: "0.82rem",
    marginBottom: "14px",
  },
  lightTitle: {
    margin: 0,
    fontSize: "clamp(1.8rem, 3vw, 2.45rem)",
    fontWeight: 950,
    color: "#0f172a",
    letterSpacing: "-0.04em",
  },
  lightSubtitle: {
    margin: "10px 0 0",
    color: "#64748b",
    fontSize: "1.02rem",
    lineHeight: 1.7,
    maxWidth: "860px",
  },
  featuresGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
    gap: "18px",
    marginTop: "28px",
  },
  featureCard: {
    borderRadius: "24px",
    padding: "24px",
    background: "#ffffff",
    border: "1px solid rgba(15, 23, 42, 0.08)",
    boxShadow: "0 18px 40px rgba(15, 23, 42, 0.08)",
    minHeight: "190px",
    transition: "0.25s ease",
  },
  featureNumber: {
    width: "42px",
    height: "42px",
    borderRadius: "14px",
    display: "grid",
    placeItems: "center",
    background:
      "linear-gradient(135deg, rgba(45,212,191,0.18), rgba(20,184,166,0.08))",
    color: "#0f766e",
    fontWeight: 950,
    marginBottom: "18px",
  },
  featureTitle: {
    margin: 0,
    fontSize: "1.15rem",
    fontWeight: 950,
    color: "#0f172a",
    letterSpacing: "-0.02em",
  },
  featureDescription: {
    margin: "12px 0 0",
    lineHeight: 1.75,
    color: "#64748b",
    fontSize: "0.97rem",
  },
};

function getPromptButtonStyle(isActive) {
  return {
    border: isActive
      ? "1px solid rgba(94, 234, 212, 0.75)"
      : "1px solid rgba(148, 163, 184, 0.18)",
    background: isActive
      ? "linear-gradient(135deg, #2dd4bf, #14b8a6)"
      : "rgba(2, 6, 23, 0.62)",
    color: isActive ? "#042f2e" : "#e2e8f0",
    borderRadius: "16px",
    padding: "13px 16px",
    cursor: "pointer",
    fontWeight: 850,
    fontSize: "0.93rem",
    boxShadow: isActive
      ? "0 14px 28px rgba(20, 184, 166, 0.24)"
      : "0 10px 24px rgba(2, 6, 23, 0.18)",
    transition: "0.22s ease",
  };
}

export default function ChatWithBook() {
  const navigate = useNavigate();

  const [hero, setHero] = useState(null);
  const [heroLoading, setHeroLoading] = useState(true);

  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);

  const [selectedPrompt, setSelectedPrompt] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    async function fetchHero() {
      try {
        setHeroLoading(true);

        const response = await fetch(
          `${API_BASE_URL}/about-content/by-key/chat_hero`,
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

        console.error("Error fetching chat hero:", err);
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

  useEffect(() => {
    const controller = new AbortController();

    const timeout = setTimeout(async () => {
      const trimmed = query.trim();

      if (!trimmed) {
        setResults([]);
        return;
      }

      try {
        setSearching(true);

        const response = await fetch(
          `${API_BASE_URL}/books/search?q=${encodeURIComponent(trimmed)}`,
          {
            signal: controller.signal,
          }
        );

        if (!response.ok) {
          setResults([]);
          return;
        }

        const data = await response.json();
        setResults(Array.isArray(data) ? data.slice(0, 8) : []);
      } catch (error) {
        if (error.name === "AbortError") return;

        console.error("Search error:", error);
        setResults([]);
      } finally {
        if (!controller.signal.aborted) {
          setSearching(false);
        }
      }
    }, 350);

    return () => {
      clearTimeout(timeout);
      controller.abort();
    };
  }, [query]);

  const openChatForBook = (bookId, prompt = "") => {
    const encodedPrompt = encodeURIComponent(prompt);

    navigate(
      prompt
        ? `/book/${bookId}?tab=chat&prompt=${encodedPrompt}`
        : `/book/${bookId}?tab=chat`
    );
  };

  const startFirstResult = () => {
    if (results.length > 0) {
      openChatForBook(results[0].id, selectedPrompt);
    }
  };

  const heroEyebrow = hero?.hero_eyebrow || hero?.subtitle || "AI Conversation";
  const heroTitle = hero?.title || "Chat with any book";
  const heroDescription =
    hero?.raw_content ||
    "Search for a book and start an AI-powered conversation about its summary, characters, themes, and key ideas.";

  return (
    <div className="chatPage">
      <section className="chatHero">
        <div className="chatHero__content">
          <span className="chatHero__eyebrow">
            {heroLoading ? "AI Conversation" : heroEyebrow}
          </span>

          <h1 className="chatHero__title">{heroTitle}</h1>

          <p className="chatHero__subtitle">{heroDescription}</p>

          <div className="chatSearch">
            <input
              type="text"
              className="chatSearch__input"
              placeholder="Search for a book to start chat..."
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />

            <button
              className="chatSearch__btn"
              type="button"
              onClick={startFirstResult}
            >
              Start Chat
            </button>
          </div>

          <div className="chatGuidelines">
            <div className="chatGuidelines__item">
              Search for a book, then open the real AI chat.
            </div>

            <div className="chatGuidelines__item">
              Ask about summaries, themes, characters, recommendations, and key
              ideas.
            </div>
          </div>

          {(searching || results.length > 0 || query.trim()) && (
            <div style={styles.resultsBox}>
              {searching ? (
                <div style={styles.mutedText}>Searching books...</div>
              ) : results.length > 0 ? (
                <div style={styles.resultsGrid}>
                  {results.map((book) => (
                    <div key={book.id} style={styles.resultCard}>
                      <div>
                        <div style={styles.resultTitle}>
                          {book.title || "Untitled Book"}
                        </div>

                        <div style={styles.resultMeta}>
                          {book.author || "Unknown author"} •{" "}
                          {book.genre || "Unknown genre"}
                        </div>

                        <div style={styles.resultLanguage}>
                          {book.language || "Unknown language"}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          openChatForBook(book.id, selectedPrompt)
                        }
                        style={styles.chatNowButton}
                      >
                        Chat Now
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <div style={styles.mutedText}>No books found.</div>
              )}
            </div>
          )}
        </div>
      </section>

      <section style={styles.contentSection}>
        <div style={styles.promptCard}>
          <div style={styles.promptGlow} />

          <div style={styles.relativeContent}>
            <div style={styles.darkEyebrow}>Prompt Library</div>

            <h2 style={styles.darkTitle}>Suggested prompts</h2>

            <p style={styles.darkSubtitle}>
              Choose a prompt, then select a book from the search results to
              start the chat with a stronger first question.
            </p>

            <div style={styles.promptList}>
              {suggestedPrompts.map((prompt) => {
                const isActive = selectedPrompt === prompt;

                return (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => setSelectedPrompt(prompt)}
                    style={getPromptButtonStyle(isActive)}
                  >
                    {prompt}
                  </button>
                );
              })}
            </div>

            {selectedPrompt && (
              <div style={styles.selectedPromptBox}>
                <strong style={styles.selectedPromptLabel}>
                  Selected prompt:
                </strong>{" "}
                {selectedPrompt}
              </div>
            )}
          </div>
        </div>

        <div style={styles.featuresCard}>
          <div>
            <div style={styles.lightEyebrow}>AI Features</div>

            <h2 style={styles.lightTitle}>What this AI can do</h2>

            <p style={styles.lightSubtitle}>
              The assistant is designed to help users understand books in a
              clearer, faster, and more interactive way.
            </p>
          </div>

          <div style={styles.featuresGrid}>
            {aiFeatures.map((feature, index) => (
              <div key={feature.title} style={styles.featureCard}>
                <div style={styles.featureNumber}>{index + 1}</div>

                <h3 style={styles.featureTitle}>{feature.title}</h3>

                <p style={styles.featureDescription}>
                  {feature.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <ScrollToTopButton />
    </div>
  );
}