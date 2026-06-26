import { useEffect, useMemo, useState, useCallback } from "react";

export default function ManageFooter({ setNotification }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  const [searchInput, setSearchInput] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [sectionFilter, setSectionFilter] = useState("");

  const [newItem, setNewItem] = useState({
    section_name: "",
    label: "",
    value: "",
    path: "",
    order_index: 0,
    is_active: true,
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

  const fetchItems = useCallback(async () => {
    try {
      const response = await fetch("http://localhost:5000/layout/footer", {
        credentials: "include",
      });
      const data = await parseResponse(
        response,
        "Failed to fetch footer items",
      );
      setItems(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error("Error fetching footer items:", error);
      notify(error.message, "error");
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    fetchItems();
  }, [fetchItems]);

  const handleChange = (id, field, value) => {
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, [field]: value } : item)),
    );
  };

  const handleSave = async (item) => {
    try {
      const response = await fetch(
        `http://localhost:5000/layout/footer/${item.id}`,
        {
          method: "PUT",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            section_name: item.section_name,
            label: item.label,
            value: item.value,
            path: item.path,
            order_index: Number(item.order_index),
            is_active: item.is_active,
          }),
        },
      );

      await parseResponse(response, "Failed to update footer item");
      notify("Footer item updated successfully", "success");
      fetchItems();
    } catch (error) {
      console.error(error);
      notify(error.message, "error");
    }
  };

  const handleDelete = async (id) => {
    try {
      const response = await fetch(
        `http://localhost:5000/layout/footer/${id}`,
        {
          method: "DELETE",
          credentials: "include",
        },
      );

      await parseResponse(response, "Failed to delete footer item");
      notify("Footer item deleted successfully", "success");
      fetchItems();
    } catch (error) {
      console.error(error);
      notify(error.message, "error");
    }
  };

  const handleAdd = async (e) => {
    e.preventDefault();

    try {
      const response = await fetch("http://localhost:5000/layout/footer", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...newItem,
          order_index: Number(newItem.order_index),
        }),
      });

      await parseResponse(response, "Failed to add footer item");
      notify("Footer item added successfully", "success");

      setNewItem({
        section_name: "",
        label: "",
        value: "",
        path: "",
        order_index: 0,
        is_active: true,
      });

      fetchItems();
    } catch (error) {
      console.error(error);
      notify(error.message, "error");
    }
  };

  const stats = useMemo(() => {
    const totalItems = items.length;
    const activeItems = items.filter((item) => !!item.is_active).length;
    const uniqueSections = new Set(
      items
        .map((item) => String(item.section_name || "").trim())
        .filter(Boolean),
    ).size;

    return {
      totalItems,
      activeItems,
      uniqueSections,
    };
  }, [items]);

  const sectionOptions = useMemo(() => {
    return Array.from(
      new Set(
        items
          .map((item) => String(item.section_name || "").trim())
          .filter(Boolean),
      ),
    ).sort((a, b) => a.localeCompare(b));
  }, [items]);

  const filteredItems = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();

    return items
      .filter((item) => {
        const matchesSearch =
          !term ||
          String(item.section_name || "")
            .toLowerCase()
            .includes(term) ||
          String(item.label || "")
            .toLowerCase()
            .includes(term) ||
          String(item.value || "")
            .toLowerCase()
            .includes(term) ||
          String(item.path || "")
            .toLowerCase()
            .includes(term);

        const matchesSection =
          !sectionFilter || String(item.section_name || "") === sectionFilter;

        return matchesSearch && matchesSection;
      })
      .sort((a, b) => {
        const sectionCompare = String(a.section_name || "").localeCompare(
          String(b.section_name || ""),
        );

        if (sectionCompare !== 0) return sectionCompare;
        return Number(a.order_index || 0) - Number(b.order_index || 0);
      });
  }, [items, searchTerm, sectionFilter]);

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
    return <h1>Loading Footer...</h1>;
  }

  return (
    <div>
      <h1 className="adminPageTitle" style={{ marginBottom: "20px" }}>
        Manage Footer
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
            Total Footer Items
          </p>
          <h2 style={{ margin: "10px 0 0", color: "#0f1f2e" }}>
            {stats.totalItems}
          </h2>
        </div>

        <div className="adminCard" style={{ padding: "20px" }}>
          <p style={{ margin: 0, color: "#667085", fontWeight: 600 }}>
            Active Items
          </p>
          <h2 style={{ margin: "10px 0 0", color: "#0f1f2e" }}>
            {stats.activeItems}
          </h2>
        </div>

        <div className="adminCard" style={{ padding: "20px" }}>
          <p style={{ margin: 0, color: "#667085", fontWeight: 600 }}>
            Footer Sections
          </p>
          <h2 style={{ margin: "10px 0 0", color: "#0f1f2e" }}>
            {stats.uniqueSections}
          </h2>
        </div>
      </div>

      <div className="adminCard" style={{ marginBottom: "24px" }}>
        <h2 style={{ marginTop: 0, color: "#0f1f2e" }}>Search Footer Items</h2>
        <p className="adminPageSubtitle" style={{ marginBottom: "18px" }}>
          Search and filter footer content by section, label, path, or value.
        </p>

        <div
          className="adminFilters"
          style={{ display: "flex", gap: "12px", flexWrap: "wrap" }}
        >
          <input
            type="text"
            placeholder="Search by section, label, value, or path..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            onKeyDown={handleSearchKeyDown}
            className="adminInput"
          />

          <select
            value={sectionFilter}
            onChange={(e) => setSectionFilter(e.target.value)}
            className="adminSelect"
          >
            <option value="">All Sections</option>
            {sectionOptions.map((section) => (
              <option key={section} value={section}>
                {section}
              </option>
            ))}
          </select>

          <button type="button" className="pageBtn" onClick={handleSearch}>
            Search
          </button>
        </div>

        <p className="resultsText" style={{ marginTop: "16px" }}>
          {filteredItems.length} item{filteredItems.length !== 1 ? "s" : ""}{" "}
          found
        </p>
      </div>

      <form
        onSubmit={handleAdd}
        className="adminCard"
        style={{ marginBottom: "30px" }}
      >
        <h2 style={{ marginTop: 0, color: "#0f1f2e" }}>Add New Footer Item</h2>
        <p className="adminPageSubtitle" style={{ marginBottom: "18px" }}>
          Add a new footer link, contact item, or policy item without editing
          the database.
        </p>

        <input
          type="text"
          placeholder="Section Name"
          value={newItem.section_name}
          onChange={(e) =>
            setNewItem({ ...newItem, section_name: e.target.value })
          }
          className="adminInput"
          style={{ display: "block", marginBottom: "10px", width: "100%" }}
        />

        <input
          type="text"
          placeholder="Label"
          value={newItem.label}
          onChange={(e) => setNewItem({ ...newItem, label: e.target.value })}
          className="adminInput"
          style={{ display: "block", marginBottom: "10px", width: "100%" }}
        />

        <input
          type="text"
          placeholder="Value"
          value={newItem.value}
          onChange={(e) => setNewItem({ ...newItem, value: e.target.value })}
          className="adminInput"
          style={{ display: "block", marginBottom: "10px", width: "100%" }}
        />

        <input
          type="text"
          placeholder="Path"
          value={newItem.path}
          onChange={(e) => setNewItem({ ...newItem, path: e.target.value })}
          className="adminInput"
          style={{ display: "block", marginBottom: "10px", width: "100%" }}
        />

        <input
          type="number"
          placeholder="Order"
          value={newItem.order_index}
          onChange={(e) =>
            setNewItem({ ...newItem, order_index: e.target.value })
          }
          className="adminInput"
          style={{ display: "block", marginBottom: "10px", width: "100%" }}
        />

        <label style={{ display: "block", marginBottom: "16px" }}>
          <input
            type="checkbox"
            checked={newItem.is_active}
            onChange={(e) =>
              setNewItem({ ...newItem, is_active: e.target.checked })
            }
          />{" "}
          Active
        </label>

        <button type="submit" className="pageBtn">
          Add Footer Item
        </button>
      </form>

      <div className="adminCard">
        <h2 style={{ marginTop: 0, marginBottom: "20px", color: "#0f1f2e" }}>
          Existing Footer Items
        </h2>

        {filteredItems.length === 0 ? (
          <div className="emptyState">
            <h3>No footer items found</h3>
            <p>Try changing the search text or section filter.</p>
          </div>
        ) : (
          filteredItems.map((item) => (
            <div
              key={item.id}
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
                  {item.label || "Untitled Footer Item"}
                </h3>
                <p style={{ margin: "6px 0 0", color: "#667085" }}>
                  {item.section_name || "No Section"} • {item.path || "No Path"}{" "}
                  • Order {item.order_index ?? 0}
                </p>
              </div>

              <input
                type="text"
                value={item.section_name || ""}
                onChange={(e) =>
                  handleChange(item.id, "section_name", e.target.value)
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
                value={item.label || ""}
                onChange={(e) => handleChange(item.id, "label", e.target.value)}
                className="adminInput"
                style={{
                  display: "block",
                  marginBottom: "10px",
                  width: "100%",
                }}
              />

              <input
                type="text"
                value={item.value || ""}
                onChange={(e) => handleChange(item.id, "value", e.target.value)}
                className="adminInput"
                style={{
                  display: "block",
                  marginBottom: "10px",
                  width: "100%",
                }}
              />

              <input
                type="text"
                value={item.path || ""}
                onChange={(e) => handleChange(item.id, "path", e.target.value)}
                className="adminInput"
                style={{
                  display: "block",
                  marginBottom: "10px",
                  width: "100%",
                }}
              />

              <input
                type="number"
                value={item.order_index ?? 0}
                onChange={(e) =>
                  handleChange(item.id, "order_index", e.target.value)
                }
                className="adminInput"
                style={{
                  display: "block",
                  marginBottom: "10px",
                  width: "100%",
                }}
              />

              <label style={{ display: "block", marginBottom: "16px" }}>
                <input
                  type="checkbox"
                  checked={!!item.is_active}
                  onChange={(e) =>
                    handleChange(item.id, "is_active", e.target.checked)
                  }
                />{" "}
                Active
              </label>

              <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
                <button
                  type="button"
                  className="pageBtn"
                  onClick={() => handleSave(item)}
                >
                  Save
                </button>
                <button
                  type="button"
                  className="pageBtn"
                  onClick={() => handleDelete(item.id)}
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
