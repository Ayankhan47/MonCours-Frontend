import { useContext, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AuthContext } from "../../context/AuthContext.jsx";
import { loginUser } from "../../services/authService.js";
import redirectByRole from "../../utils/redirectByRole";
import "./login.css";

const slides = [
  {
    src: "https://images.unsplash.com/photo-1523240795612-9a054b0db644?auto=format&fit=crop&w=1200&q=85",
    alt: "Students studying together",
  },
  {
    src: "https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=1200&q=85",
    alt: "Online learning with a laptop",
  },
  {
    src: "https://images.unsplash.com/photo-1506784983877-45594efa4cbe?auto=format&fit=crop&w=1200&q=85",
    alt: "A focused study environment",
  },
  {
    src: "https://images.unsplash.com/photo-1513258496099-48168024aec0?auto=format&fit=crop&w=1200&q=85",
    alt: "Students learning in a classroom",
  },
];

const Login = () => {
  const { setUser } = useContext(AuthContext);
  const navigate = useNavigate();
  const [formData, setFormData] = useState({ email: "", password: "" });
  const [currentSlide, setCurrentSlide] = useState(0);
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const intervalId = window.setInterval(() => {
      setCurrentSlide((slide) => (slide + 1) % slides.length);
    }, 4000);

    return () => window.clearInterval(intervalId);
  }, []);

  const handleChange = (event) => {
    setFormData((current) => ({
      ...current,
      [event.target.name]: event.target.value,
    }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setMessage("");
    setError("");
    setLoading(true);

    try {
      const data = await loginUser(formData);
      setUser(data.user);
      window.alert("Login successfully");
      navigate(redirectByRole(data.user.role), { replace: true });
    } catch (loginError) {
      setError(loginError.response?.data?.message || "Login failed");
    } finally {
      setLoading(false);
    }
  };

  const showSlide = (slide) => {
    setCurrentSlide((slide + slides.length) % slides.length);
  };

  const showRecoveryMessage = (event) => {
    event.preventDefault();
    setError("");
    setMessageType("info");
    setMessage("Password recovery will be implemented with the backend.");
  };

  return (
    <main className="login-container">
      <section className="left-section" aria-label="MonCourse introduction">
        <div className="brand-logo">
          <div className="logo-icon" aria-hidden="true">
            M
          </div>
          <h1>
            MonCourse<span>.</span>
          </h1>
        </div>

        <div className="brand-content">
          <div className="learning-badge">
            ✦ YOUR LEARNING JOURNEY STARTS HERE
          </div>
          <h2>
            Learn Today.
            <br />
            <span>Lead Tomorrow.</span>
          </h2>
          <p>
            Unlock your potential with a world of knowledge. Learn new skills,
            explore exciting courses, and take the next step toward your future.
          </p>

          <div className="image-wrapper">
            <div className="slider" aria-label="Learning inspiration photos">
              {slides.map((slide, index) => (
                <div
                  className={`slide${index === currentSlide ? " active" : ""}`}
                  key={slide.src}
                  aria-hidden={index !== currentSlide}
                >
                  <img src={slide.src} alt={slide.alt} />
                </div>
              ))}
              <button
                type="button"
                className="slider-arrow prev"
                aria-label="Previous photo"
                onClick={() => showSlide(currentSlide - 1)}
              >
                &#10094;
              </button>
              <button
                type="button"
                className="slider-arrow next"
                aria-label="Next photo"
                onClick={() => showSlide(currentSlide + 1)}
              >
                &#10095;
              </button>
            </div>

            <div className="slider-dots" aria-label="Choose a photo">
              {slides.map((slide, index) => (
                <button
                  type="button"
                  className={`dot${index === currentSlide ? " active" : ""}`}
                  key={slide.src}
                  aria-label={`Show photo ${index + 1}`}
                  aria-current={index === currentSlide ? "true" : undefined}
                  onClick={() => showSlide(index)}
                />
              ))}
            </div>

            <div className="image-badge">
              <span className="badge-icon" aria-hidden="true">
                ✦
              </span>
              <div>
                <strong>Grow at your own pace</strong>
                <small>Knowledge without boundaries</small>
              </div>
            </div>
          </div>
        </div>

        <div className="brand-footer">
          © 2026 MonCourse. All rights reserved.
        </div>
      </section>

      <section className="right-section" aria-label="Sign in">
        <div className="login-card">
          <div className="login-heading">
            <div className="welcome-icon" aria-hidden="true">
              ✦
            </div>
            <h2>Welcome Back!</h2>
            <p>Sign in to continue your learning journey.</p>
          </div>

          <form onSubmit={handleSubmit}>
            <div className="input-group">
              <label htmlFor="email">Email Address</label>
              <input
                id="email"
                name="email"
                type="email"
                placeholder="Enter your email address"
                autoComplete="email"
                value={formData.email}
                onChange={handleChange}
                required
              />
            </div>

            <div className="input-group">
              <label htmlFor="password">Password</label>
              <div className="password-wrapper">
                <input
                  id="password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  placeholder="Enter your password"
                  autoComplete="current-password"
                  value={formData.password}
                  onChange={handleChange}
                  required
                />
                <button
                  type="button"
                  className="show-password"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  aria-pressed={showPassword}
                  onClick={() => setShowPassword((visible) => !visible)}
                >
                  {showPassword ? "Hide" : "Show"}
                </button>
              </div>
            </div>

            <div className="form-options">
              <label className="remember-me">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(event) => setRememberMe(event.target.checked)}
                />
                <span>Remember me</span>
              </label>
              <a href="#forgot-password" onClick={showRecoveryMessage}>
                Forgot password?
              </a>
            </div>

            <button className="signin-btn" type="submit" disabled={loading}>
              {loading ? "Signing In..." : "Sign In"}
              <span aria-hidden="true">→</span>
            </button>
          </form>

          <div className="signup-section">
            <p>
              New to MonCourse?
              <Link to="/register">Create an account</Link>
            </p>
          </div>

          {(message || error) && (
            <p
              className={`login-message ${error ? "error" : messageType}`}
              role="status"
              aria-live="polite"
            >
              {error || message}
            </p>
          )}

          <div className="secure-login">
            <span aria-hidden="true">🔒</span>
            Your learning journey starts with a secure sign-in.
          </div>
        </div>
      </section>
    </main>
  );
};

export default Login;
