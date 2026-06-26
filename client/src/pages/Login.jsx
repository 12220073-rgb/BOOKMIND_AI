import { Link, useNavigate } from "react-router-dom";
import { useState } from "react";
import "../styles/auth.css";

export default function Login({ setNotification }) {
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    email: "",
    password: "",
  });

  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const notify = (message, type = "success") => {
    if (typeof setNotification === "function") {
      setNotification({ message, type });
    }
  };

  const handleChange = (e) => {
    setFormData((prev) => ({
      ...prev,
      [e.target.name]: e.target.value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const response = await fetch("http://localhost:5000/api/auth/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify(formData),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Login failed");
      }

      localStorage.setItem("role", data.user.role);
      localStorage.setItem("bookmindUser", JSON.stringify(data.user));

      notify(data.message || "Logged in successfully", "success");

      navigate(data.user.role === "admin" ? "/admin" : "/");
    } catch (err) {
      console.error(err);
      setError(err.message);
      notify(err.message, "error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="authPage">
      <div className="authCard">
        <div className="authCard__emoji">🔐</div>
        <h1 className="authCard__title">Welcome back</h1>
        <p className="authCard__subtitle">
          Sign in to continue to BookMind AI.
        </p>

        <form className="authForm" onSubmit={handleSubmit} autoComplete="off">
          <label className="authField">
            <span>Email</span>
            <input
              type="email"
              name="email"
              placeholder="Enter your email"
              value={formData.email}
              onChange={handleChange}
              required
            />
          </label>

          <label className="authField">
            <span>Password</span>
            <input
              type="password"
              name="password"
              placeholder="Enter your password"
              value={formData.password}
              onChange={handleChange}
              required
            />
          </label>

          <p className="authSwitch" style={{ textAlign: "right" }}>
            <Link to="/forgot-password">Forgot Password?</Link>
          </p>

          {error && <p style={{ color: "#ffb3b3" }}>{error}</p>}

          <button type="submit" className="authPrimaryBtn" disabled={loading}>
            {loading ? "Logging in..." : "Login"}
          </button>
        </form>

        <p className="authSwitch">
          Don’t have an account? <Link to="/register">Register</Link>
        </p>
      </div>
    </div>
  );
}
