import { useState } from "react";
import { useLocation, useNavigate, Link } from "react-router-dom";
import "../styles/auth.css";

export default function VerifyEmail() {
  const navigate = useNavigate();
  const location = useLocation();

  const params = new URLSearchParams(location.search);
  const initialEmail = params.get("email") || "";

  const [email, setEmail] = useState(initialEmail);
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);

  const handleVerify = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    setLoading(true);

    try {
      const response = await fetch(
        "http://localhost:5000/api/auth/verify-email",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ email: email.trim(), code: code.trim() }),
        },
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Verification failed");
      }

      setSuccess("Email verified successfully. Redirecting to login...");

      setTimeout(() => {
        navigate("/login");
      }, 1200);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    setError("");
    setSuccess("");
    setResending(true);

    try {
      const response = await fetch(
        "http://localhost:5000/api/auth/resend-verification",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ email: email.trim() }),
        },
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Failed to resend code");
      }

      setSuccess("A new verification code has been sent to your email.");
    } catch (err) {
      setError(err.message);
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="authPage">
      <div className="authCard authCard--wide">
        <div className="authCard__emoji">📧</div>
        <h1 className="authCard__title">Verify your email</h1>
        <p className="authCard__subtitle">
          Enter the verification code sent to your email address.
        </p>

        <form className="authForm authForm--grid" onSubmit={handleVerify}>
          <label className="authField">
            <span>Email</span>
            <input
              type="email"
              name="email"
              placeholder="Enter your email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </label>

          <label className="authField">
            <span>Verification Code</span>
            <input
              type="text"
              name="code"
              placeholder="Enter 6-digit code"
              value={code}
              onChange={(e) => setCode(e.target.value)}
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
            {loading ? "Verifying..." : "Verify Email"}
          </button>

          <button
            type="button"
            className="authPrimaryBtn authPrimaryBtn--full"
            onClick={handleResend}
            disabled={resending}
            style={{
              background: "transparent",
              border: "1px solid #42d4cf",
              color: "#42d4cf",
            }}
          >
            {resending ? "Sending..." : "Resend Code"}
          </button>
        </form>

        <p className="authSwitch">
          Already verified? <Link to="/login">Login</Link>
        </p>
      </div>
    </div>
  );
}
