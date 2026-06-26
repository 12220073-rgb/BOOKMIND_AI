import { useCallback, useEffect, useState } from "react";

export default function AdminLogs() {
  const [logs, setLogs] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);

  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [action, setAction] = useState("");

  const fetchLogs = useCallback(
    async (customPage = page, customSearch = search, customAction = action) => {
      try {
        setLoading(true);
        setError("");

        const params = new URLSearchParams();
        params.set("page", String(customPage));
        params.set("limit", "8");

        if (customSearch.trim()) params.set("search", customSearch.trim());
        if (customAction) params.set("action", customAction);

        const res = await fetch(
          `http://localhost:5000/api/audit?${params.toString()}`,
          {
            credentials: "include",
          },
        );

        const data = await res.json();

        if (!res.ok) {
          throw new Error(data.message || data.error || "Failed to load logs");
        }

        setLogs(Array.isArray(data.logs) ? data.logs : []);
        setTotal(data.total || 0);
        setTotalPages(data.totalPages || 1);
      } catch (err) {
        setError(err.message);
        setLogs([]);
        setTotal(0);
        setTotalPages(1);
      } finally {
        setLoading(false);
      }
    },
    [page, search, action],
  );

  useEffect(() => {
    fetchLogs(1, "", "");
  }, [fetchLogs]);

  useEffect(() => {
    if (page !== 1 || search || action) {
      fetchLogs(page, search, action);
    }
  }, [page, search, action, fetchLogs]);

  const handleSearch = () => {
    setPage(1);
    setSearch(searchInput);
    fetchLogs(1, searchInput, action);
  };

  const handleActionChange = (e) => {
    const newAction = e.target.value;
    setAction(newAction);
    setPage(1);
    fetchLogs(1, search, newAction);
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter") {
      handleSearch();
    }
  };

  const getBadgeClass = (actionValue) => {
    switch (actionValue) {
      case "LOGIN_SUCCESS":
        return "badge badge-success";
      case "LOGOUT":
        return "badge badge-neutral";
      case "LOGIN_FAILED":
        return "badge badge-danger";
      default:
        return "badge badge-default";
    }
  };

  const formatActionLabel = (value) => {
    if (!value) return "-";
    return value.replaceAll("_", " ");
  };

  return (
    <div className="adminCard">
      <div className="adminCardHeader">
        <div>
          <h2 className="adminPageTitle">Audit Logs</h2>
          <p className="adminPageSubtitle">
            Monitor admin and user activity across the platform.
          </p>
        </div>
      </div>

      <div className="adminFilters">
        <input
          type="text"
          placeholder="Search name, email, user ID, details, or IP..."
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          onKeyDown={handleKeyDown}
          className="adminInput"
        />

        <select
          value={action}
          onChange={handleActionChange}
          className="adminSelect"
        >
          <option value="">All Actions</option>
          <option value="LOGIN_SUCCESS">Login Success</option>
          <option value="LOGOUT">Logout</option>
          <option value="LOGIN_FAILED">Login Failed</option>
        </select>

        <button type="button" className="pageBtn" onClick={handleSearch}>
          Search
        </button>
      </div>

      {!loading && !error && (
        <p className="resultsText">
          {total} log{total !== 1 ? "s" : ""} found
        </p>
      )}

      {loading && <p className="adminStateText">Loading logs...</p>}
      {error && <p className="errorText">{error}</p>}

      {!loading && !error && logs.length === 0 && (
        <div className="emptyState">
          <h3>No logs found</h3>
          <p>Try changing the filters or search keyword.</p>
        </div>
      )}

      {!loading && !error && logs.length > 0 && (
        <>
          <div className="adminTableWrapper">
            <table className="adminTable">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>User</th>
                  <th>Action</th>
                  <th>IP</th>
                  <th>Details</th>
                  <th>Date</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((log) => (
                  <tr key={log.id}>
                    <td>#{log.id}</td>
                    <td>
                      <div className="userCell">
                        <strong>{log.user_name || "Unknown User"}</strong>
                        <span>
                          {log.user_email ||
                            (log.user_id
                              ? `User ID: ${log.user_id}`
                              : "Guest / System")}
                        </span>
                      </div>
                    </td>
                    <td>
                      <span className={getBadgeClass(log.action)}>
                        {formatActionLabel(log.action)}
                      </span>
                    </td>
                    <td>{log.ip_address || "-"}</td>
                    <td>{log.details || "-"}</td>
                    <td>{new Date(log.created_at).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="pagination">
            <button
              type="button"
              className="pageBtn"
              onClick={() => setPage((prev) => Math.max(prev - 1, 1))}
              disabled={page === 1}
            >
              Prev
            </button>

            <span className="pageInfo">
              Page {page} of {totalPages}
            </span>

            <button
              type="button"
              className="pageBtn"
              onClick={() => setPage((prev) => Math.min(prev + 1, totalPages))}
              disabled={page === totalPages}
            >
              Next
            </button>
          </div>
        </>
      )}
    </div>
  );
}
