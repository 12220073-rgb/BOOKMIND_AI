import { Link, useNavigate } from "react-router-dom";
import { useState } from "react";
import "../styles/auth.css";

export default function Register({ setNotification }) {
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    name: "",
    email: "",
    password: "",
    confirmPassword: "",
  });

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);

  const strongPassword =
    /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&._-])[A-Za-z\d@$!%*?&._-]{8,}$/;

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
    setSuccess("");

    if (formData.password !== formData.confirmPassword) {
      setError("Passwords do not match");
      notify("Passwords do not match", "error");
      return;
    }

    if (!strongPassword.test(formData.password)) {
      const msg =
        "Password must be at least 8 characters and include uppercase, lowercase, number, and special character.";
      setError(msg);
      notify(msg, "error");
      return;
    }

    setLoading(true);

    try {
      const response = await fetch("http://localhost:5000/api/auth/register", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name: formData.name.trim(),
          email: formData.email.trim(),
          password: formData.password,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Registration failed");
      }

      const successMsg =
        "Account created successfully. Redirecting to email verification...";

      setSuccess(successMsg);
      notify(successMsg, "success");

      setTimeout(() => {
        navigate(
          `/verify-email?email=${encodeURIComponent(formData.email.trim())}`,
        );
      }, 1200);
    } catch (err) {
      setError(err.message);
      notify(err.message, "error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="authPage">
      <div className="authCard authCard--wide">
        <div className="authCard__emoji">📝</div>
        <h1 className="authCard__title">Create your account</h1>
        <p className="authCard__subtitle">
          Join BookMind AI and start exploring books smarter.
        </p>

        <form className="authForm authForm--grid" onSubmit={handleSubmit}>
          <label className="authField">
            <span>Full Name</span>
            <input
              type="text"
              name="name"
              placeholder="Enter your full name"
              value={formData.name}
              onChange={handleChange}
              required
            />
          </label>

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
              placeholder="Create a password"
              value={formData.password}
              onChange={handleChange}
              required
            />
          </label>

          <label className="authField">
            <span>Confirm Password</span>
            <input
              type="password"
              name="confirmPassword"
              placeholder="Confirm your password"
              value={formData.confirmPassword}
              onChange={handleChange}
              required
            />
          </label>

          {error && (
            <p style={{ color: "#ffb3b3", margin: 0, gridColumn: "1 / -1" }}>
              {error}
            </p>
          )}

          {success && (
            <p style={{ color: "#9ff3dd", margin: 0, gridColumn: "1 / -1" }}>
              {success}
            </p>
          )}

          <button
            type="submit"
            className="authPrimaryBtn authPrimaryBtn--full"
            disabled={loading}
          >
            {loading ? "Creating account..." : "Register"}
          </button>
        </form>

        <p className="authSwitch">
          Already have an account? <Link to="/login">Login</Link>
        </p>
      </div>
    </div>
  );
}
