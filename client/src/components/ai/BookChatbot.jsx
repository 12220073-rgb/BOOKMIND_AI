import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation } from "react-router-dom";

const followUpQuestions = [
  "Explain this in simpler words",
  "Give me the main lessons",
  "What are the important themes?",
  "Summarize this answer",
];

export default function BookChatbot({ bookId, bookTitle, language, aiData }) {
  const location = useLocation();
  const chatBodyRef = useRef(null);
  const hasAutoSentPrompt = useRef(false);

  const currentUser = useMemo(() => {
    try {
      return JSON.parse(localStorage.getItem("bookmindUser"));
    } catch {
      return null;
    }
  }, []);

  const [messages, setMessages] = useState([]);
  const [question, setQuestion] = useState("");
  const [sending, setSending] = useState(false);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [clearingHistory, setClearingHistory] = useState(false);
  const [historyError, setHistoryError] = useState("");

  const intro = useMemo(() => {
    return aiData?.summary
      ? `Hi, I'm your AI companion for "${bookTitle}". I already generated a summary for this book, so you can ask me about the summary, characters, themes, lessons, and recommendations.`
      : `Hi, I'm your AI companion for "${bookTitle}". Ask me about the summary, characters, themes, important ideas, or recommendations.`;
  }, [aiData?.summary, bookTitle]);

  const scrollChatToBottom = useCallback(() => {
    const el = chatBodyRef.current;
    if (!el) return;

    el.scrollTo({
      top: el.scrollHeight,
      behavior: "smooth",
    });
  }, []);

  const loadHistory = useCallback(async () => {
    if (!currentUser?.id) {
      setMessages([{ role: "assistant", text: intro }]);
      return;
    }

    try {
      setLoadingHistory(true);
      setHistoryError("");

      const response = await fetch(
        `http://localhost:5000/chat/book/${bookId}/history/${currentUser.id}`,
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to load chat history");
      }

      if (Array.isArray(data.history) && data.history.length > 0) {
        setMessages(
          data.history.map((item) => ({
            role: item.role,
            text: item.text,
          })),
        );
      } else {
        setMessages([{ role: "assistant", text: intro }]);
      }
    } catch (error) {
      console.error("History load error:", error);
      setHistoryError(error.message || "Failed to load chat history");
      setMessages([{ role: "assistant", text: intro }]);
    } finally {
      setLoadingHistory(false);
    }
  }, [bookId, currentUser?.id, intro]);

  useEffect(() => {
    setQuestion("");
    hasAutoSentPrompt.current = false;
    loadHistory();
  }, [loadHistory]);

  useEffect(() => {
    const timeout = setTimeout(() => {
      scrollChatToBottom();
    }, 80);

    return () => clearTimeout(timeout);
  }, [messages, sending, loadingHistory, scrollChatToBottom]);

  const sendMessage = useCallback(
    async (customQuestion, options = {}) => {
      const messageToSend =
        typeof customQuestion === "string"
          ? customQuestion.trim()
          : question.trim();

      if (!messageToSend || sending || loadingHistory) return;

      const shouldAddUserMessage = !options.regenerate;

      const updatedMessages = shouldAddUserMessage
        ? [...messages, { role: "user", text: messageToSend }]
        : messages;

      if (shouldAddUserMessage) {
        setMessages(updatedMessages);
      }

      setQuestion("");
      setSending(true);

      try {
        const response = await fetch(
          `http://localhost:5000/chat/book/${bookId}/message`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              question: messageToSend,
              history: updatedMessages,
              userId: currentUser?.id || null,
            }),
          },
        );

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.error || "Failed to get AI response");
        }

        if (options.regenerate) {
          setMessages((prev) => {
            const copy = [...prev];

            for (let i = copy.length - 1; i >= 0; i -= 1) {
              if (copy[i].role === "assistant" && copy[i].text !== intro) {
                copy[i] = {
                  role: "assistant",
                  text: data.answer,
                };
                return copy;
              }
            }

            return [...copy, { role: "assistant", text: data.answer }];
          });
        } else {
          setMessages((prev) => [
            ...prev,
            { role: "assistant", text: data.answer },
          ]);
        }

        if (currentUser?.id) {
          setTimeout(() => {
            loadHistory();
          }, 120);
        }
      } catch (error) {
        setMessages((prev) => [
          ...prev,
          {
            role: "assistant",
            text:
              error.message ||
              "Sorry, something went wrong while contacting the AI.",
          },
        ]);
      } finally {
        setSending(false);
      }
    },
    [
      bookId,
      currentUser?.id,
      intro,
      loadHistory,
      loadingHistory,
      messages,
      question,
      sending,
    ],
  );

  const regenerateLastAnswer = () => {
    if (sending || loadingHistory || clearingHistory) return;

    const lastUserMessage = [...messages]
      .reverse()
      .find((message) => message.role === "user");

    if (!lastUserMessage) return;

    sendMessage(lastUserMessage.text, {
      regenerate: true,
    });
  };

  useEffect(() => {
    const query = new URLSearchParams(location.search);
    const prompt = query.get("prompt");

    if (!prompt || hasAutoSentPrompt.current) return;
    if (sending || loadingHistory) return;
    if (messages.length === 0) return;

    hasAutoSentPrompt.current = true;
    sendMessage(prompt);
  }, [location.search, messages, sending, loadingHistory, sendMessage]);

  const handleKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const handleClearHistory = async () => {
    if (!currentUser?.id || clearingHistory) return;

    try {
      setClearingHistory(true);
      setHistoryError("");

      const response = await fetch(
        `http://localhost:5000/chat/book/${bookId}/history/${currentUser.id}`,
        {
          method: "DELETE",
        },
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to clear history");
      }

      setMessages([{ role: "assistant", text: intro }]);
    } catch (error) {
      setHistoryError(error.message || "Failed to clear history");
    } finally {
      setClearingHistory(false);
    }
  };

  const hasAssistantAnswer = messages.some(
    (message) => message.role === "assistant" && message.text !== intro,
  );

  const canRegenerate =
    hasAssistantAnswer &&
    messages.some((message) => message.role === "user") &&
    !sending &&
    !loadingHistory &&
    !clearingHistory;

  return (
    <div
      style={{
        border: "1px solid var(--border, rgba(255,255,255,0.12))",
        borderRadius: "24px",
        padding: "20px",
        background: "rgba(255,255,255,0.04)",
        backdropFilter: "blur(12px)",
      }}
    >
      <div
        style={{
          marginBottom: 14,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          gap: "16px",
          flexWrap: "wrap",
        }}
      >
        <div>
          <h3 style={{ margin: 0, fontSize: "1.15rem", fontWeight: 800 }}>
            Chat with {bookTitle}
          </h3>

          <p style={{ margin: "8px 0 0", opacity: 0.8 }}>
            Language: {language || "Unknown"}
          </p>

          <p style={{ margin: "8px 0 0", opacity: 0.7, fontSize: "0.95rem" }}>
            {currentUser?.id
              ? "Your chat history for this book is saved to your account."
              : "Login to save chat history for this book."}
          </p>

          {historyError && (
            <p
              style={{
                margin: "6px 0 0",
                color: "#b42318",
                fontSize: "0.92rem",
              }}
            >
              {historyError}
            </p>
          )}
        </div>

        <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
          {canRegenerate && (
            <button
              type="button"
              onClick={regenerateLastAnswer}
              disabled={!canRegenerate}
              style={{
                padding: "10px 14px",
                borderRadius: "14px",
                border: "1px solid rgba(39,211,195,0.28)",
                background: "rgba(39,211,195,0.08)",
                color: "inherit",
                cursor: "pointer",
                fontWeight: 800,
              }}
            >
              Regenerate
            </button>
          )}

          {currentUser?.id && (
            <button
              type="button"
              onClick={handleClearHistory}
              disabled={clearingHistory || loadingHistory}
              style={{
                padding: "10px 14px",
                borderRadius: "14px",
                border: "1px solid rgba(255,255,255,0.12)",
                background: "rgba(255,255,255,0.06)",
                color: "inherit",
                cursor:
                  clearingHistory || loadingHistory ? "not-allowed" : "pointer",
                fontWeight: 700,
                opacity: clearingHistory || loadingHistory ? 0.7 : 1,
              }}
            >
              {clearingHistory ? "Clearing..." : "Clear History"}
            </button>
          )}
        </div>
      </div>

      <div
        ref={chatBodyRef}
        style={{
          height: "320px",
          overflowY: "auto",
          display: "flex",
          flexDirection: "column",
          gap: "12px",
          padding: "12px 4px",
          marginBottom: "16px",
          scrollBehavior: "smooth",
        }}
      >
        {loadingHistory && (
          <div
            style={{
              alignSelf: "flex-start",
              maxWidth: "80%",
              padding: "12px 14px",
              borderRadius: "16px",
              background: "rgba(255,255,255,0.08)",
            }}
          >
            Loading history...
          </div>
        )}

        {!loadingHistory &&
          messages.map((message, index) => (
            <div
              key={`${message.role}-${index}`}
              style={{
                alignSelf: message.role === "user" ? "flex-end" : "flex-start",
                maxWidth: "80%",
                padding: "12px 14px",
                borderRadius: "16px",
                background:
                  message.role === "user"
                    ? "linear-gradient(135deg, #27d3c3, #17b7b0)"
                    : "rgba(255,255,255,0.08)",
                color: message.role === "user" ? "#06272b" : "inherit",
                lineHeight: 1.6,
                whiteSpace: "pre-wrap",
                boxShadow: "0 6px 18px rgba(0,0,0,0.15)",
              }}
            >
              {message.text}
            </div>
          ))}

        {sending && !loadingHistory && (
          <div
            style={{
              alignSelf: "flex-start",
              maxWidth: "80%",
              padding: "12px 14px",
              borderRadius: "16px",
              background: "rgba(255,255,255,0.08)",
            }}
          >
            Thinking...
          </div>
        )}
      </div>

      {hasAssistantAnswer && (
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: "8px",
            marginBottom: "14px",
          }}
        >
          {followUpQuestions.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => sendMessage(item)}
              disabled={sending || loadingHistory || clearingHistory}
              style={{
                border: "1px solid rgba(39, 211, 195, 0.25)",
                background: "rgba(39, 211, 195, 0.08)",
                color: "inherit",
                borderRadius: "999px",
                padding: "8px 12px",
                cursor:
                  sending || loadingHistory || clearingHistory
                    ? "not-allowed"
                    : "pointer",
                fontWeight: 700,
                fontSize: "0.85rem",
                opacity: sending || loadingHistory || clearingHistory ? 0.6 : 1,
              }}
            >
              {item}
            </button>
          ))}
        </div>
      )}

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "1fr auto",
          gap: "12px",
          alignItems: "center",
        }}
      >
        <textarea
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          onKeyDown={handleKeyDown}
          rows={2}
          placeholder="Ask about this book..."
          disabled={loadingHistory || clearingHistory}
          style={{
            width: "100%",
            resize: "none",
            padding: "14px 16px",
            borderRadius: "16px",
            border: "1px solid var(--border, rgba(255,255,255,0.12))",
            background: "rgba(255,255,255,0.06)",
            color: "inherit",
            outline: "none",
            fontFamily: "inherit",
            opacity: loadingHistory ? 0.7 : 1,
          }}
        />

        <button
          type="button"
          onClick={() => sendMessage()}
          disabled={sending || loadingHistory || clearingHistory}
          style={{
            padding: "14px 18px",
            borderRadius: "16px",
            border: "none",
            cursor:
              sending || loadingHistory || clearingHistory
                ? "not-allowed"
                : "pointer",
            fontWeight: 800,
            background: "linear-gradient(135deg, #27d3c3, #17b7b0)",
            color: "#06272b",
            minWidth: "110px",
            opacity: sending || loadingHistory || clearingHistory ? 0.7 : 1,
          }}
        >
          {sending ? "Sending..." : "Send"}
        </button>
      </div>
    </div>
  );
}