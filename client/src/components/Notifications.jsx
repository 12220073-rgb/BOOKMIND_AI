export default function Notification({ message, type }) {
  if (!message) return null;

  return (
    <div
      style={{
        position: "fixed",
        top: "20px",
        right: "20px",
        padding: "12px 20px",
        borderRadius: "10px",
        background:
          type === "error"
            ? "#ff4d4f"
            : type === "success"
              ? "#52c41a"
              : "#1890ff",
        color: "#fff",
        fontWeight: "500",
        boxShadow: "0 4px 12px rgba(0,0,0,0.15)",
        zIndex: 9999,
      }}
    >
      {message}
    </div>
  );
}
