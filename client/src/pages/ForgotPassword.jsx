import { useState } from "react";
import { Link } from "react-router-dom";
import "../styles/auth.css";

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMessage("");
    setError("");
    setLoading(true);

    try {
      const response = await fetch(
        "http://localhost:5000/api/auth/forgot-password",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ email }),
        },
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Failed");
      }

      setMessage("Reset code sent to your email");

      setTimeout(() => {
        window.location.href = "/reset-password";
      }, 1000);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="authPage">
      <div className="authCard">
        <div className="authCard__emoji">🔑</div>
        <h1 className="authCard__title">Forgot Password</h1>
        <p className="authCard__subtitle">
          Enter your email to receive a reset code.
        </p>

        <form className="authForm" onSubmit={handleSubmit}>
          <label className="authField">
            <span>Email</span>
            <input
              type="email"
              placeholder="Enter your email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </label>

          {error && <p style={{ color: "#ffb3b3" }}>{error}</p>}
          {message && <p style={{ color: "#9ff3dd" }}>{message}</p>}

          <button type="submit" className="authPrimaryBtn">
            {loading ? "Sending..." : "Send Reset Code"}
          </button>
        </form>

        <p className="authSwitch">
          Back to <Link to="/login">Login</Link>
        </p>
      </div>
    </div>
  );
}
