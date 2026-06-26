import { useEffect, useMemo, useState, useCallback } from "react";

const HERO_KEYS = ["home_hero", "about_hero", "books_hero", "chat_hero"];
const HERO_WITH_IMAGES = ["home_hero"];

const parseHomeHeroContent = (section) => {
  if (!section || !HERO_KEYS.includes(section.section_key)) return section;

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
    hero_eyebrow: parsed.hero_eyebrow || "",
    hero_image_front_url: parsed.hero_image_front_url || "",
    hero_image_back_url: parsed.hero_image_back_url || "",
    content: parsed.raw_content || section.content || "",
  };
};

export default function ManageAbout({ setNotification }) {
  const [sections, setSections] = useState([]);
  const [loading, setLoading] = useState(true);

  const [searchInput, setSearchInput] = useState("");
  const [searchTerm, setSearchTerm] = useState("");

  const [newSection, setNewSection] = useState({
    section_key: "",
    title: "",
    content: "",
    is_active: true,
    hero_eyebrow: "",
    hero_image_front_url: "",
    hero_image_back_url: "",
  });

  const [newHeroFrontFile, setNewHeroFrontFile] = useState(null);
  const [newHeroBackFile, setNewHeroBackFile] = useState(null);
  const [newHeroFrontPreview, setNewHeroFrontPreview] = useState("");
  const [newHeroBackPreview, setNewHeroBackPreview] = useState("");

  const notify = useCallback(
    (message, type = "success") => {
      if (typeof setNotification === "function") {
        setNotification({ message, type });
      }
    },
    [setNotification]
  );

  const handleSearch = () => {
    setSearchTerm(searchInput);
  };

  const handleClearSearch = () => {
    setSearchInput("");
    setSearchTerm("");
  };

  const handleSearchKeyDown = (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      handleSearch();
    }
  };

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

  const validateImageFile = (file) => {
    if (!file) return false;

    if (!file.type.startsWith("image/")) {
      notify("Only image files are allowed", "error");
      return false;
    }

    if (file.size > 3 * 1024 * 1024) {
      notify("Max image size is 3MB", "error");
      return false;
    }

    return true;
  };

  const fetchSections = useCallback(async () => {
    try {
      const response = await fetch("http://localhost:5000/about-content", {
        credentials: "include",
      });

      const data = await parseResponse(response, "Failed to fetch sections");
      const normalized = (Array.isArray(data) ? data : []).map(
        parseHomeHeroContent
      );
      setSections(normalized);
    } catch (error) {
      console.error("Error fetching about content:", error);
      notify(error.message, "error");
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    fetchSections();
  }, [fetchSections]);

  const handleChange = (id, field, value) => {
    setSections((prev) =>
      prev.map((section) =>
        section.id === id ? { ...section, [field]: value } : section
      )
    );
  };

  const handleExistingHeroFileChange = (id, side, file) => {
    if (!validateImageFile(file)) return;

    const previewUrl = URL.createObjectURL(file);

    setSections((prev) =>
      prev.map((section) => {
        if (section.id !== id) return section;

        if (side === "front") {
          return {
            ...section,
            hero_image_front_file: file,
            hero_image_front_url: previewUrl,
          };
        }

        return {
          ...section,
          hero_image_back_file: file,
          hero_image_back_url: previewUrl,
        };
      })
    );
  };

  const buildFormData = (section, mode = "existing") => {
    const formData = new FormData();

    formData.append("section_key", section.section_key || "");
    formData.append("title", section.title || "");
    formData.append("content", section.content || "");
    formData.append("is_active", String(section.is_active ?? true));

    if (HERO_KEYS.includes(section.section_key)) {
      formData.append("hero_eyebrow", section.hero_eyebrow || "");
    }

    if (HERO_WITH_IMAGES.includes(section.section_key)) {
      if (mode === "new") {
        if (newHeroFrontFile) {
          formData.append("hero_image_front", newHeroFrontFile);
        } else {
          formData.append(
            "hero_image_front_url",
            section.hero_image_front_url || ""
          );
        }

        if (newHeroBackFile) {
          formData.append("hero_image_back", newHeroBackFile);
        } else {
          formData.append(
            "hero_image_back_url",
            section.hero_image_back_url || ""
          );
        }
      } else {
        if (section.hero_image_front_file) {
          formData.append("hero_image_front", section.hero_image_front_file);
        } else {
          formData.append(
            "hero_image_front_url",
            section.hero_image_front_url || ""
          );
        }

        if (section.hero_image_back_file) {
          formData.append("hero_image_back", section.hero_image_back_file);
        } else {
          formData.append(
            "hero_image_back_url",
            section.hero_image_back_url || ""
          );
        }
      }
    }

    return formData;
  };

  const handleSave = async (section) => {
    try {
      const response = await fetch(
        `http://localhost:5000/about-content/${section.id}`,
        {
          method: "PUT",
          credentials: "include",
          body: buildFormData(section, "existing"),
        }
      );

      await parseResponse(response, "Failed to update section");
      notify("Section updated successfully", "success");
      fetchSections();
    } catch (error) {
      console.error("Save error:", error);
      notify(error.message, "error");
    }
  };

  const handleDelete = async (id) => {
    try {
      const response = await fetch(`http://localhost:5000/about-content/${id}`, {
        method: "DELETE",
        credentials: "include",
      });

      await parseResponse(response, "Failed to delete section");
      notify("Section deleted successfully", "success");
      fetchSections();
    } catch (error) {
      console.error("Delete error:", error);
      notify(error.message, "error");
    }
  };

  const handleAdd = async (e) => {
    e.preventDefault();

    try {
      const response = await fetch("http://localhost:5000/about-content", {
        method: "POST",
        credentials: "include",
        body: buildFormData(newSection, "new"),
      });

      await parseResponse(response, "Failed to add section");
      notify("Section added successfully", "success");

      setNewSection({
        section_key: "",
        title: "",
        content: "",
        is_active: true,
        hero_eyebrow: "",
        hero_image_front_url: "",
        hero_image_back_url: "",
      });

      setNewHeroFrontFile(null);
      setNewHeroBackFile(null);
      setNewHeroFrontPreview("");
      setNewHeroBackPreview("");

      fetchSections();
    } catch (error) {
      console.error("Add error:", error);
      notify(error.message, "error");
    }
  };

  const stats = useMemo(
    () => ({
      totalSections: sections.length,
      activeSections: sections.filter((s) => s.is_active).length,
      inactiveSections: sections.filter((s) => !s.is_active).length,
    }),
    [sections]
  );

  const filteredSections = useMemo(() => {
    const term = String(searchTerm || "").trim().toLowerCase();
    if (!term) return sections;

    return sections.filter((s) =>
      [s.section_key, s.title, s.content, s.hero_eyebrow]
        .join(" ")
        .toLowerCase()
        .includes(term)
    );
  }, [sections, searchTerm]);

  if (loading) return <h1>Loading About content...</h1>;

  return (
    <div>
      <h1 className="adminPageTitle" style={{ marginBottom: "20px" }}>
        Manage About Page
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
            Total Sections
          </p>
          <h2 style={{ margin: "10px 0 0", color: "#0f1f2e" }}>
            {stats.totalSections}
          </h2>
        </div>

        <div className="adminCard" style={{ padding: "20px" }}>
          <p style={{ margin: 0, color: "#667085", fontWeight: 600 }}>
            Active Sections
          </p>
          <h2 style={{ margin: "10px 0 0", color: "#0f1f2e" }}>
            {stats.activeSections}
          </h2>
        </div>

        <div className="adminCard" style={{ padding: "20px" }}>
          <p style={{ margin: 0, color: "#667085", fontWeight: 600 }}>
            Inactive Sections
          </p>
          <h2 style={{ margin: "10px 0 0", color: "#0f1f2e" }}>
            {stats.inactiveSections}
          </h2>
        </div>
      </div>

      <div className="adminCard" style={{ marginBottom: "24px" }}>
        <h2 style={{ marginTop: 0, color: "#0f1f2e" }}>
          Search About Sections
        </h2>
        <p className="adminPageSubtitle" style={{ marginBottom: "18px" }}>
          Search sections by key, main title, upper text, or lower text.
        </p>

        <div
          className="adminFilters"
          style={{ display: "flex", gap: "12px", flexWrap: "wrap" }}
        >
          <input
            type="text"
            placeholder="Search by section key, main title, upper text, or lower text..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            onKeyDown={handleSearchKeyDown}
            className="adminInput"
          />

          <button type="button" className="pageBtn" onClick={handleSearch}>
            Search
          </button>

          <button
            type="button"
            className="pageBtn"
            onClick={handleClearSearch}
            style={{ background: "#475467" }}
          >
            Clear Search
          </button>
        </div>

        <p className="resultsText" style={{ marginTop: "16px" }}>
          Showing {filteredSections.length} of {sections.length} section
          {sections.length !== 1 ? "s" : ""}
        </p>
      </div>

      <form
        onSubmit={handleAdd}
        className="adminCard"
        style={{ marginBottom: "30px" }}
      >
        <h2 style={{ marginTop: 0, color: "#0f1f2e" }}>Add New Section</h2>

        <input
          type="text"
          placeholder="Section key (example: home_hero)"
          value={newSection.section_key}
          onChange={(e) =>
            setNewSection({ ...newSection, section_key: e.target.value })
          }
          className="adminInput"
          style={{ display: "block", marginBottom: "10px", width: "100%" }}
        />

        <input
          type="text"
          placeholder="Main Title"
          value={newSection.title}
          onChange={(e) =>
            setNewSection({ ...newSection, title: e.target.value })
          }
          className="adminInput"
          style={{ display: "block", marginBottom: "10px", width: "100%" }}
        />

        {HERO_KEYS.includes(newSection.section_key) && (
          <input
            type="text"
            placeholder="Upper Text (small text above title)"
            value={newSection.hero_eyebrow}
            onChange={(e) =>
              setNewSection({ ...newSection, hero_eyebrow: e.target.value })
            }
            className="adminInput"
            style={{ display: "block", marginBottom: "10px", width: "100%" }}
          />
        )}

        {HERO_WITH_IMAGES.includes(newSection.section_key) && (
          <>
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
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!validateImageFile(file)) return;
                  setNewHeroFrontFile(file);
                  setNewHeroFrontPreview(URL.createObjectURL(file));
                }}
                style={{ marginBottom: "8px" }}
              />
              <p style={{ margin: 0, fontSize: "13px", color: "#667085" }}>
                Upload front hero image
              </p>
            </div>

            <input
              type="text"
              placeholder="Front hero image URL"
              value={newSection.hero_image_front_url}
              onChange={(e) => {
                setNewHeroFrontFile(null);
                setNewHeroFrontPreview("");
                setNewSection({
                  ...newSection,
                  hero_image_front_url: e.target.value,
                });
              }}
              className="adminInput"
              style={{ display: "block", marginBottom: "10px", width: "100%" }}
            />

            {(newHeroFrontPreview || newSection.hero_image_front_url) && (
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
                  src={newHeroFrontPreview || newSection.hero_image_front_url}
                  alt="Front hero preview"
                  style={{
                    width: "120px",
                    height: "160px",
                    objectFit: "cover",
                    borderRadius: "12px",
                    border: "1px solid #ddd",
                  }}
                />
              </div>
            )}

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
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!validateImageFile(file)) return;
                  setNewHeroBackFile(file);
                  setNewHeroBackPreview(URL.createObjectURL(file));
                }}
                style={{ marginBottom: "8px" }}
              />
              <p style={{ margin: 0, fontSize: "13px", color: "#667085" }}>
                Upload back hero image
              </p>
            </div>

            <input
              type="text"
              placeholder="Back hero image URL"
              value={newSection.hero_image_back_url}
              onChange={(e) => {
                setNewHeroBackFile(null);
                setNewHeroBackPreview("");
                setNewSection({
                  ...newSection,
                  hero_image_back_url: e.target.value,
                });
              }}
              className="adminInput"
              style={{ display: "block", marginBottom: "10px", width: "100%" }}
            />

            {(newHeroBackPreview || newSection.hero_image_back_url) && (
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
                  src={newHeroBackPreview || newSection.hero_image_back_url}
                  alt="Back hero preview"
                  style={{
                    width: "120px",
                    height: "160px",
                    objectFit: "cover",
                    borderRadius: "12px",
                    border: "1px solid #ddd",
                  }}
                />
              </div>
            )}
          </>
        )}

        <textarea
          placeholder="Lower Text / Description"
          value={newSection.content}
          onChange={(e) =>
            setNewSection({ ...newSection, content: e.target.value })
          }
          className="adminInput"
          style={{
            display: "block",
            marginBottom: "16px",
            width: "100%",
            minHeight: "140px",
            resize: "vertical",
          }}
        />

        <label style={{ display: "block", marginBottom: "16px" }}>
          <input
            type="checkbox"
            checked={newSection.is_active}
            onChange={(e) =>
              setNewSection({ ...newSection, is_active: e.target.checked })
            }
          />{" "}
          Active
        </label>

        <button type="submit" className="pageBtn">
          Add Section
        </button>
      </form>

      <div className="adminCard">
        <h2 style={{ marginTop: 0, marginBottom: "20px", color: "#0f1f2e" }}>
          Existing About Sections
        </h2>

        {filteredSections.length === 0 ? (
          <div className="emptyState">
            <h3>No sections found</h3>
            <p>Try clearing the search text.</p>
          </div>
        ) : (
          filteredSections.map((section) => (
            <div
              key={section.id}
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
                  {section.title || section.section_key || "Untitled Section"}
                </h3>
                <p style={{ margin: "6px 0 0", color: "#667085" }}>
                  {section.section_key || "No key"} •{" "}
                  {section.is_active ? "Active" : "Inactive"}
                </p>
              </div>

              <input
                type="text"
                value={section.section_key || ""}
                onChange={(e) =>
                  handleChange(section.id, "section_key", e.target.value)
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
                value={section.title || ""}
                onChange={(e) =>
                  handleChange(section.id, "title", e.target.value)
                }
                placeholder="Main Title"
                className="adminInput"
                style={{
                  display: "block",
                  marginBottom: "10px",
                  width: "100%",
                }}
              />

              {HERO_KEYS.includes(section.section_key) && (
                <input
                  type="text"
                  value={section.hero_eyebrow || ""}
                  onChange={(e) =>
                    handleChange(section.id, "hero_eyebrow", e.target.value)
                  }
                  placeholder="Upper Text (small text above title)"
                  className="adminInput"
                  style={{
                    display: "block",
                    marginBottom: "10px",
                    width: "100%",
                  }}
                />
              )}

              {HERO_WITH_IMAGES.includes(section.section_key) && (
                <>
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
                        handleExistingHeroFileChange(
                          section.id,
                          "front",
                          e.target.files?.[0]
                        )
                      }
                      style={{ marginBottom: "8px" }}
                    />
                    <p style={{ margin: 0, fontSize: "13px", color: "#667085" }}>
                      Upload front hero image
                    </p>
                  </div>

                  <input
                    type="text"
                    value={section.hero_image_front_url || ""}
                    onChange={(e) =>
                      handleChange(
                        section.id,
                        "hero_image_front_url",
                        e.target.value
                      )
                    }
                    placeholder="Front hero image URL"
                    className="adminInput"
                    style={{
                      display: "block",
                      marginBottom: "10px",
                      width: "100%",
                    }}
                  />

                  {section.hero_image_front_url && (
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
                        src={section.hero_image_front_url}
                        alt="Front hero preview"
                        style={{
                          width: "120px",
                          height: "160px",
                          objectFit: "cover",
                          borderRadius: "12px",
                          border: "1px solid #ddd",
                        }}
                      />
                    </div>
                  )}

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
                        handleExistingHeroFileChange(
                          section.id,
                          "back",
                          e.target.files?.[0]
                        )
                      }
                      style={{ marginBottom: "8px" }}
                    />
                    <p style={{ margin: 0, fontSize: "13px", color: "#667085" }}>
                      Upload back hero image
                    </p>
                  </div>

                  <input
                    type="text"
                    value={section.hero_image_back_url || ""}
                    onChange={(e) =>
                      handleChange(
                        section.id,
                        "hero_image_back_url",
                        e.target.value
                      )
                    }
                    placeholder="Back hero image URL"
                    className="adminInput"
                    style={{
                      display: "block",
                      marginBottom: "10px",
                      width: "100%",
                    }}
                  />

                  {section.hero_image_back_url && (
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
                        src={section.hero_image_back_url}
                        alt="Back hero preview"
                        style={{
                          width: "120px",
                          height: "160px",
                          objectFit: "cover",
                          borderRadius: "12px",
                          border: "1px solid #ddd",
                        }}
                      />
                    </div>
                  )}
                </>
              )}

              <textarea
                value={section.content || ""}
                onChange={(e) =>
                  handleChange(section.id, "content", e.target.value)
                }
                placeholder="Lower Text / Description"
                className="adminInput"
                style={{
                  display: "block",
                  marginBottom: "10px",
                  width: "100%",
                  minHeight: "140px",
                  resize: "vertical",
                }}
              />

              <label style={{ display: "block", marginBottom: "16px" }}>
                <input
                  type="checkbox"
                  checked={section.is_active ?? true}
                  onChange={(e) =>
                    handleChange(section.id, "is_active", e.target.checked)
                  }
                />{" "}
                Active
              </label>

              <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
                <button
                  type="button"
                  className="pageBtn"
                  onClick={() => handleSave(section)}
                >
                  Save
                </button>
                <button
                  type="button"
                  className="pageBtn"
                  onClick={() => handleDelete(section.id)}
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