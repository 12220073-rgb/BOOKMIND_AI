import { useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import "../styles/upload.css";

const API_BASE_URL = "http://localhost:5000";
const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024;
const allowedTypes = ["application/pdf", "text/plain"];

function getFileTypeLabel(file) {
  if (!file) return "";

  if (file.type === "application/pdf") return "PDF";
  if (file.type === "text/plain") return "TXT";

  return "FILE";
}

export default function UploadBook() {
  const navigate = useNavigate();

  const [step, setStep] = useState(1);
  const [title, setTitle] = useState("");
  const [author, setAuthor] = useState("");
  const [language, setLanguage] = useState("AR");
  const [file, setFile] = useState(null);
  const [error, setError] = useState("");
  const [extractedText, setExtractedText] = useState("");
  const [loadingStage, setLoadingStage] = useState("");
  const [result, setResult] = useState(null);
  const [uploadedBookId, setUploadedBookId] = useState(null);

  const fileInputRef = useRef(null);

  const isUploading = loadingStage === "upload";
  const isGenerating = loadingStage === "ai";

  const canContinueStep1 = useMemo(() => {
    return (
      title.trim().length >= 2 &&
      author.trim().length >= 2 &&
      Boolean(file) &&
      !isUploading
    );
  }, [title, author, file, isUploading]);

  const fileMeta = useMemo(() => {
    if (!file) return null;

    const sizeInMB = (file.size / (1024 * 1024)).toFixed(2);

    return {
      name: file.name,
      type: getFileTypeLabel(file),
      size: `${sizeInMB} MB`,
    };
  }, [file]);

  const resetFileInput = () => {
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const removeSelectedFile = () => {
    setFile(null);
    setError("");
    resetFileInput();
  };

  const processSelectedFile = (selected) => {
    setError("");

    if (!selected) return;

    if (!allowedTypes.includes(selected.type)) {
      setFile(null);
      resetFileInput();
      setError("Only TXT or PDF files are allowed.");
      return;
    }

    if (selected.size > MAX_FILE_SIZE_BYTES) {
      setFile(null);
      resetFileInput();
      setError("File is too large. Max size is 10MB.");
      return;
    }

    setFile(selected);
  };

  const handleFileChange = (event) => {
    const selected = event.target.files?.[0];
    processSelectedFile(selected);
  };

  const handleDrop = (event) => {
    event.preventDefault();

    if (isUploading) return;

    const selected = event.dataTransfer.files?.[0];
    processSelectedFile(selected);
  };

  const handleDragOver = (event) => {
    event.preventDefault();
  };

  const handleDropzoneKeyDown = (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      triggerFilePicker();
    }
  };

  const triggerFilePicker = () => {
    if (isUploading) return;
    fileInputRef.current?.click();
  };

  const startExtraction = async () => {
    if (!canContinueStep1) {
      setError("Please add a valid title, author, and TXT or PDF file.");
      return;
    }

    try {
      setError("");
      setLoadingStage("upload");

      const formData = new FormData();

      formData.append("title", title.trim());
      formData.append("author", author.trim());
      formData.append("language", language);
      formData.append("file", file);

      const res = await fetch(`${API_BASE_URL}/upload`, {
        method: "POST",
        credentials: "include",
        body: formData,
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.message || "Failed to extract text.");
      }

      setUploadedBookId(data.bookId);
      setExtractedText(data.extractedText || "");
      setResult(null);
      setStep(2);
    } catch (err) {
      setError(
        err.message ||
          "Something went wrong while extracting text. Please login and try again.",
      );
    } finally {
      setLoadingStage("");
    }
  };

  const generateResults = async () => {
    try {
      setError("");

      if (!uploadedBookId) {
        throw new Error("Missing uploaded book ID. Please upload again.");
      }

      if (!extractedText || extractedText.trim().length < 20) {
        throw new Error("Text too short to analyze.");
      }

      setLoadingStage("ai");

      const res = await fetch(`${API_BASE_URL}/analyze`, {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          text: extractedText,
          title: title.trim(),
          author: author.trim(),
          language,
          bookId: uploadedBookId,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.message || "Failed to generate AI results.");
      }

      setUploadedBookId(data.bookId || uploadedBookId);
      setResult(data);
      setStep(3);
    } catch (err) {
      setError(err.message || "Something went wrong while generating AI.");
    } finally {
      setLoadingStage("");
    }
  };

  const resetAll = () => {
    setStep(1);
    setTitle("");
    setAuthor("");
    setLanguage("AR");
    setFile(null);
    setError("");
    setExtractedText("");
    setLoadingStage("");
    setResult(null);
    setUploadedBookId(null);
    resetFileInput();
  };

  return (
    <div className="uploadPage">
      <section className="uploadHero">
        <div className="uploadHero__content">
          <span className="uploadBadge">AI Book Workspace</span>

          <h1 className="uploadTitle">Upload, extract, and generate insights</h1>

          <p className="uploadSubtitle">
            Upload a TXT or PDF file, review extracted content, then generate an
            AI summary and character insights in a clean professional workflow.
          </p>
        </div>
      </section>

      <div className="stepper">
        <StepItem number={1} title="Upload" active={step === 1} done={step > 1} />

        <div className="stepperLine" />

        <StepItem number={2} title="Review" active={step === 2} done={step > 2} />

        <div className="stepperLine" />

        <StepItem number={3} title="Results" active={step === 3} done={false} />
      </div>

      <div className="uploadGrid">
        <section className="card uploadMainCard">
          {step === 1 && (
            <>
              <div className="cardHeaderPro">
                <div>
                  <h2 className="cardTitle">Step 1 — Upload details</h2>

                  <p className="cardSub">
                    Add book details and upload a valid TXT or PDF file to begin.
                  </p>
                </div>
              </div>

              <div className="formGrid">
                <Field label="Book Title">
                  <input
                    className="input"
                    value={title}
                    onChange={(event) => setTitle(event.target.value)}
                    placeholder="e.g., The Four Agreements"
                    disabled={isUploading}
                  />
                </Field>

                <Field label="Author">
                  <input
                    className="input"
                    value={author}
                    onChange={(event) => setAuthor(event.target.value)}
                    placeholder="e.g., Don Miguel Ruiz"
                    disabled={isUploading}
                  />
                </Field>

                <Field label="Language">
                  <select
                    className="input"
                    value={language}
                    onChange={(event) => setLanguage(event.target.value)}
                    disabled={isUploading}
                  >
                    <option value="AR">Arabic (AR)</option>
                    <option value="EN">English (EN)</option>
                  </select>
                </Field>
              </div>

              <div
                className={`uploadDropzone ${file ? "hasFile" : ""} ${
                  error ? "hasError" : ""
                }`}
                onDrop={handleDrop}
                onDragOver={handleDragOver}
                onClick={triggerFilePicker}
                onKeyDown={handleDropzoneKeyDown}
                role="button"
                tabIndex={0}
              >
                <input
                  ref={fileInputRef}
                  className="uploadHiddenInput"
                  type="file"
                  accept=".pdf,.txt"
                  onChange={handleFileChange}
                  disabled={isUploading}
                />

                <div className="uploadDropzone__icon">⬆</div>

                {!file ? (
                  <>
                    <h3 className="uploadDropzone__title">
                      Drag and drop your file here
                    </h3>

                    <p className="uploadDropzone__text">
                      or click to browse from your device
                    </p>

                    <div className="uploadDropzone__meta">
                      Supports PDF and TXT • Max size 10MB
                    </div>
                  </>
                ) : (
                  <div className="uploadFileCard">
                    <div className="uploadFileCard__left">
                      <div className="uploadFileCard__badge">
                        {fileMeta?.type}
                      </div>

                      <div>
                        <div className="uploadFileCard__name">
                          {fileMeta?.name}
                        </div>

                        <div className="uploadFileCard__meta">
                          {fileMeta?.size} • Ready for extraction
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      className="btnGhost btnSmall"
                      disabled={isUploading}
                      onClick={(event) => {
                        event.stopPropagation();
                        removeSelectedFile();
                      }}
                    >
                      Remove
                    </button>
                  </div>
                )}
              </div>

              {error && <div className="error">{error}</div>}

              <div className="actions">
                <button
                  className="btnPrimary"
                  onClick={startExtraction}
                  type="button"
                  disabled={!canContinueStep1}
                >
                  {isUploading ? "Extracting..." : "Next: Extract Text"}
                </button>
              </div>
            </>
          )}

          {step === 2 && (
            <>
              <div className="cardHeaderPro">
                <div>
                  <h2 className="cardTitle">Step 2 — Review extracted text</h2>

                  <p className="cardSub">
                    Review the extracted content before generating AI-powered
                    insights.
                  </p>
                </div>
              </div>

              <div className="textArea">
                <pre className="textPreview">
                  {extractedText || "No extracted text available."}
                </pre>
              </div>

              {error && <div className="error">{error}</div>}

              <div className="actionsRow">
                <button
                  className="btnGhost"
                  type="button"
                  onClick={() => setStep(1)}
                  disabled={isGenerating}
                >
                  Back
                </button>

                <button
                  className="btnPrimary"
                  type="button"
                  disabled={isGenerating}
                  onClick={generateResults}
                >
                  {isGenerating ? "Generating..." : "Generate AI Results"}
                </button>
              </div>
            </>
          )}

          {step === 3 && (
            <>
              <div className="cardHeaderPro">
                <div>
                  <h2 className="cardTitle">Step 3 — AI Results</h2>

                  <p className="cardSub">
                    Review the generated summary and character insights.
                  </p>
                </div>
              </div>

              <div className="resultBlock">
                <h3 className="resultTitle">Summary</h3>

                <p className="resultText">
                  {result?.summary || "No summary generated."}
                </p>
              </div>

              <div className="resultBlock">
                <h3 className="resultTitle">Characters</h3>

                {(result?.characters || []).length > 0 ? (
                  <ul className="list">
                    {(result?.characters || []).map((character, index) => (
                      <li
                        key={`${character?.name || "character"}-${index}`}
                        className="listItem"
                      >
                        <span className="listStrong">
                          {character?.name || `Character ${index + 1}`}
                        </span>

                        {character?.role && (
                          <span className="listMuted">
                            {" "}
                            — {character.role}
                          </span>
                        )}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="resultText">No characters generated.</p>
                )}
              </div>

              <div className="actionsRow">
                <button className="btnGhost" type="button" onClick={resetAll}>
                  Upload another book
                </button>

                <button
                  className="btnPrimary"
                  type="button"
                  disabled={!uploadedBookId}
                  onClick={() => navigate(`/uploaded-book/${uploadedBookId}`)}
                >
                  Go to Book Page
                </button>
              </div>
            </>
          )}
        </section>

        <aside className="card cardSide">
          <h3 className="cardTitleSmall">Upload Status</h3>

          <div className="statusList">
            <StatusItem
              done={Boolean(file) || step > 1}
              active={false}
              text="File received"
            />

            <StatusItem
              done={step > 1}
              active={isUploading}
              text="Extracting text"
            />

            <StatusItem
              done={step > 2}
              active={isGenerating}
              text="Generating AI summary & characters"
            />
          </div>

          <div className="statusDivider" />

          <div className="uploadChecklist">
            <div className="uploadChecklist__item">• Login required</div>
            <div className="uploadChecklist__item">• Saved to uploaded_books</div>
            <div className="uploadChecklist__item">• Extracted text review</div>
            <div className="uploadChecklist__item">
              • Summary and characters saved
            </div>
          </div>

          <div className="smallNote">
            Uploaded books are saved privately to your account, including
            extracted text and generated AI results.
          </div>
        </aside>
      </div>
    </div>
  );
}

function StepItem({ number, title, active, done }) {
  return (
    <div className={`stepItem ${active ? "active" : ""} ${done ? "done" : ""}`}>
      <div className="stepCircle">{done ? "✓" : number}</div>
      <div className="stepTitle">{title}</div>
    </div>
  );
}

function Field({ label, children }) {
  return (
    <label className="field">
      <div className="label">{label}</div>
      {children}
    </label>
  );
}

function StatusItem({ done, active, text }) {
  return (
    <div className={`statusItem ${done ? "done" : ""} ${active ? "active" : ""}`}>
      <span className="statusDot" />
      <span className="statusText">{text}</span>
    </div>
  );
}