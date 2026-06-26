import { Navigate, Outlet } from "react-router-dom";
import { useEffect, useRef, useState } from "react";

export default function AdminRoute() {
  const [status, setStatus] = useState("loading");
  const hasCheckedRef = useRef(false);

  useEffect(() => {
    if (hasCheckedRef.current) return;
    hasCheckedRef.current = true;

    const clearStoredUser = () => {
      localStorage.removeItem("role");
      localStorage.removeItem("bookmindUser");
    };

    const checkAdminSession = async () => {
      try {
        const response = await fetch("http://localhost:5000/api/auth/me", {
          method: "GET",
          credentials: "include",
          headers: {
            Accept: "application/json",
          },
        });

        if (response.status === 401) {
          clearStoredUser();
          setStatus("unauthorized");
          return;
        }

        if (!response.ok) {
          clearStoredUser();
          setStatus("unauthorized");
          return;
        }

        let data;
        try {
          data = await response.json();
        } catch {
          clearStoredUser();
          setStatus("unauthorized");
          return;
        }

        const user = data?.user;

        if (!user || user.role !== "admin") {
          clearStoredUser();
          setStatus("unauthorized");
          return;
        }

        localStorage.setItem("role", user.role);
        localStorage.setItem(
          "bookmindUser",
          JSON.stringify({
            id: user.userId,
            name: user.name,
            email: user.email,
            role: user.role,
          })
        );

        setStatus("authorized");
      } catch {
        clearStoredUser();
        setStatus("unauthorized");
      }
    };

    checkAdminSession();
  }, []);

  if (status === "loading") {
    return (
      <div style={{ padding: "40px", textAlign: "center" }}>
        Checking session...
      </div>
    );
  }

  if (status === "unauthorized") {
    return <Navigate to="/unauthorized" replace />;
  }

  return <Outlet />;
}