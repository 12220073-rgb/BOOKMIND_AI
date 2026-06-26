import { useEffect, useMemo, useState, useCallback } from "react";

export default function ManageNavbar({ setNotification }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [brandingLoading, setBrandingLoading] = useState(true);

  const [searchInput, setSearchInput] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [typeFilter, setTypeFilter] = useState("");

  const [branding, setBranding] = useState({
    brand_name: "BookMind AI",
    logo_type: "text",
    logo_text: "BM",
    logo_image_url: "",
  });
  const [logoFile, setLogoFile] = useState(null);

  const [newItem, setNewItem] = useState({
    label: "",
    path: "",
    item_type: "link",
    icon: "",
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
      const response = await fetch("http://localhost:5000/layout/navbar", {
        credentials: "include",
      });
      const data = await parseResponse(
        response,
        "Failed to fetch navbar items",
      );
      setItems(Array.isArray(data) ? data : data.items || []);
    } catch (error) {
      console.error("Error fetching navbar items:", error);
      notify(error.message, "error");
    } finally {
      setLoading(false);
    }
  }, [notify]);

  const fetchBranding = useCallback(async () => {
    try {
      const response = await fetch(
        "http://localhost:5000/layout/navbar-settings",
        {
          credentials: "include",
        },
      );
      const data = await parseResponse(
        response,
        "Failed to fetch navbar branding",
      );

      setBranding({
        brand_name: data.brand_name || "BookMind AI",
        logo_type: data.logo_type || "text",
        logo_text: data.logo_text || "BM",
        logo_image_url: data.logo_image_url || "",
      });
      setLogoFile(null);
    } catch (error) {
      console.error("Error fetching navbar branding:", error);
      notify(error.message, "error");
    } finally {
      setBrandingLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    fetchItems();
    fetchBranding();
  }, [fetchItems, fetchBranding]);

  const handleChange = (id, field, value) => {
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, [field]: value } : item)),
    );
  };

  const handleBrandingChange = (field, value) => {
    setBranding((prev) => ({
      ...prev,
      [field]: value,
    }));
  };

  const handleLogoUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      notify("Only image files allowed", "error");
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      notify("Max file size is 2MB", "error");
      return;
    }

    setLogoFile(file);

    const previewUrl = URL.createObjectURL(file);
    setBranding((prev) => ({
      ...prev,
      logo_image_url: previewUrl,
    }));
  };

  const handleSaveBranding = async () => {
    try {
      let response;

      if (branding.logo_type === "image" && logoFile) {
        const formData = new FormData();
        formData.append("brand_name", branding.brand_name);
        formData.append("logo_type", branding.logo_type);
        formData.append("logo", logoFile);

        response = await fetch("http://localhost:5000/layout/navbar-settings", {
          method: "PUT",
          credentials: "include",
          body: formData,
        });
      } else {
        response = await fetch("http://localhost:5000/layout/navbar-settings", {
          method: "PUT",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(branding),
        });
      }

      await parseResponse(response, "Failed to update navbar branding");
      notify("Navbar branding updated successfully", "success");
      fetchBranding();
    } catch (error) {
      console.error("Branding update error:", error);
      notify(error.message, "error");
    }
  };

  const handleSave = async (item) => {
    try {
      const response = await fetch(
        `http://localhost:5000/layout/navbar/${item.id}`,
        {
          method: "PUT",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            label: item.label,
            path: item.path,
            item_type: item.item_type,
            icon: item.icon,
            order_index: Number(item.order_index),
            is_active: item.is_active,
          }),
        },
      );

      await parseResponse(response, "Failed to update navbar item");
      notify("Navbar item updated successfully", "success");
      fetchItems();
    } catch (error) {
      console.error("Navbar item update error:", error);
      notify(error.message, "error");
    }
  };

  const handleDelete = async (id) => {
    try {
      const response = await fetch(
        `http://localhost:5000/layout/navbar/${id}`,
        {
          method: "DELETE",
          credentials: "include",
        },
      );

      await parseResponse(response, "Failed to delete navbar item");
      notify("Navbar item deleted successfully", "success");
      fetchItems();
    } catch (error) {
      console.error("Navbar item delete error:", error);
      notify(error.message, "error");
    }
  };

  const handleAdd = async (e) => {
    e.preventDefault();

    try {
      const response = await fetch("http://localhost:5000/layout/navbar", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...newItem,
          order_index: Number(newItem.order_index),
        }),
      });

      await parseResponse(response, "Failed to add navbar item");
      notify("Navbar item added successfully", "success");

      setNewItem({
        label: "",
        path: "",
        item_type: "link",
        icon: "",
        order_index: 0,
        is_active: true,
      });

      fetchItems();
    } catch (error) {
      console.error("Navbar item add error:", error);
      notify(error.message, "error");
    }
  };

  const stats = useMemo(() => {
    const totalItems = items.length;
    const activeItems = items.filter((item) => !!item.is_active).length;
    const hiddenItems = items.filter((item) => !item.is_active).length;

    return { totalItems, activeItems, hiddenItems };
  }, [items]);

  const filteredItems = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();

    return items
      .filter((item) => {
        const matchesSearch =
          !term ||
          String(item.label || "")
            .toLowerCase()
            .includes(term) ||
          String(item.path || "")
            .toLowerCase()
            .includes(term) ||
          String(item.item_type || "")
            .toLowerCase()
            .includes(term) ||
          String(item.icon || "")
            .toLowerCase()
            .includes(term);

        const matchesType = !typeFilter || item.item_type === typeFilter;

        return matchesSearch && matchesType;
      })
      .sort((a, b) => Number(a.order_index || 0) - Number(b.order_index || 0));
  }, [items, searchTerm, typeFilter]);

  const handleSearch = () => {
    setSearchTerm(searchInput);
  };

  const handleSearchKeyDown = (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      handleSearch();
    }
  };

  if (loading || brandingLoading) {
    return <h1>Loading Navbar...</h1>;
  }

  return (
    <div>
      <h1 className="adminPageTitle" style={{ marginBottom: "20px" }}>
        Manage Navbar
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
            Total Navbar Items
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
            Hidden Items
          </p>
          <h2 style={{ margin: "10px 0 0", color: "#0f1f2e" }}>
            {stats.hiddenItems}
          </h2>
        </div>
      </div>

      <div className="adminCard" style={{ marginBottom: "24px" }}>
        <h2 style={{ marginTop: 0, color: "#0f1f2e" }}>Navbar Branding</h2>
        <p className="adminPageSubtitle" style={{ marginBottom: "18px" }}>
          Control the website name and logo style shown in the main navigation.
        </p>

        <input
          type="text"
          placeholder="Website Name"
          value={branding.brand_name}
          onChange={(e) => handleBrandingChange("brand_name", e.target.value)}
          className="adminInput"
          style={{
            display: "block",
            marginBottom: "10px",
            width: "100%",
          }}
        />

        <select
          value={branding.logo_type}
          onChange={(e) => handleBrandingChange("logo_type", e.target.value)}
          className="adminSelect"
          style={{
            display: "block",
            marginBottom: "10px",
            width: "100%",
          }}
        >
          <option value="text">Text Logo</option>
          <option value="image">Image Logo</option>
        </select>

        {branding.logo_type === "text" ? (
          <input
            type="text"
            placeholder="Logo Text"
            value={branding.logo_text}
            onChange={(e) => handleBrandingChange("logo_text", e.target.value)}
            className="adminInput"
            style={{
              display: "block",
              marginBottom: "14px",
              width: "100%",
            }}
          />
        ) : (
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
                onChange={handleLogoUpload}
                style={{ marginBottom: "8px" }}
              />
              <p style={{ margin: 0, fontSize: "13px", color: "#667085" }}>
                Upload logo (PNG, JPG, JPEG, WEBP - max 2MB)
              </p>
            </div>

            <input
              type="text"
              placeholder="Logo Image URL"
              value={logoFile ? "" : branding.logo_image_url}
              onChange={(e) => {
                setLogoFile(null);
                handleBrandingChange("logo_image_url", e.target.value);
              }}
              className="adminInput"
              style={{
                display: "block",
                marginBottom: "12px",
                width: "100%",
              }}
            />

            {branding.logo_image_url && (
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
                  src={branding.logo_image_url}
                  alt="Logo preview"
                  style={{
                    width: "64px",
                    height: "64px",
                    objectFit: "cover",
                    borderRadius: "12px",
                    border: "1px solid #ddd",
                  }}
                />
              </div>
            )}
          </>
        )}

        <button type="button" className="pageBtn" onClick={handleSaveBranding}>
          Save Branding
        </button>
      </div>

      <div className="adminCard" style={{ marginBottom: "24px" }}>
        <h2 style={{ marginTop: 0, color: "#0f1f2e" }}>Search Navbar Items</h2>

        <div
          className="adminFilters"
          style={{ display: "flex", gap: "12px", flexWrap: "wrap" }}
        >
          <input
            type="text"
            placeholder="Search by label, path, type, or icon..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            onKeyDown={handleSearchKeyDown}
            className="adminInput"
          />

          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="adminSelect"
          >
            <option value="">All Types</option>
            <option value="link">Link</option>
            <option value="button">Button</option>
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
        <h2 style={{ marginTop: 0, color: "#0f1f2e" }}>Add New Navbar Item</h2>
        <p className="adminPageSubtitle" style={{ marginBottom: "18px" }}>
          Add a new navigation link or button that appears in the website
          navbar.
        </p>

        <input
          type="text"
          placeholder="Label"
          value={newItem.label}
          onChange={(e) => setNewItem({ ...newItem, label: e.target.value })}
          className="adminInput"
          style={{
            display: "block",
            marginBottom: "10px",
            width: "100%",
          }}
        />

        <input
          type="text"
          placeholder="Path"
          value={newItem.path}
          onChange={(e) => setNewItem({ ...newItem, path: e.target.value })}
          className="adminInput"
          style={{
            display: "block",
            marginBottom: "10px",
            width: "100%",
          }}
        />

        <select
          value={newItem.item_type}
          onChange={(e) =>
            setNewItem({ ...newItem, item_type: e.target.value })
          }
          className="adminSelect"
          style={{
            display: "block",
            marginBottom: "10px",
            width: "100%",
          }}
        >
          <option value="link">Link</option>
          <option value="button">Button</option>
        </select>

        <input
          type="text"
          placeholder="Icon (optional)"
          value={newItem.icon}
          onChange={(e) => setNewItem({ ...newItem, icon: e.target.value })}
          className="adminInput"
          style={{
            display: "block",
            marginBottom: "10px",
            width: "100%",
          }}
        />

        <input
          type="number"
          placeholder="Order"
          value={newItem.order_index}
          onChange={(e) =>
            setNewItem({ ...newItem, order_index: e.target.value })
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
            checked={newItem.is_active}
            onChange={(e) =>
              setNewItem({ ...newItem, is_active: e.target.checked })
            }
          />{" "}
          Active
        </label>

        <button type="submit" className="pageBtn">
          Add Navbar Item
        </button>
      </form>

      <div className="adminCard">
        <h2 style={{ marginTop: 0, marginBottom: "20px", color: "#0f1f2e" }}>
          Existing Navbar Items
        </h2>

        {filteredItems.length === 0 ? (
          <div className="emptyState">
            <h3>No navbar items found</h3>
            <p>Try changing the search text or type filter.</p>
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
                  {item.label || "Untitled Item"}
                </h3>
                <p style={{ margin: "6px 0 0", color: "#667085" }}>
                  {item.path || "No path"} • {item.item_type || "link"} • Order{" "}
                  {item.order_index ?? 0}
                </p>
              </div>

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
                value={item.path || ""}
                onChange={(e) => handleChange(item.id, "path", e.target.value)}
                className="adminInput"
                style={{
                  display: "block",
                  marginBottom: "10px",
                  width: "100%",
                }}
              />

              <select
                value={item.item_type || "link"}
                onChange={(e) =>
                  handleChange(item.id, "item_type", e.target.value)
                }
                className="adminSelect"
                style={{
                  display: "block",
                  marginBottom: "10px",
                  width: "100%",
                }}
              >
                <option value="link">Link</option>
                <option value="button">Button</option>
              </select>

              <input
                type="text"
                value={item.icon || ""}
                onChange={(e) => handleChange(item.id, "icon", e.target.value)}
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
