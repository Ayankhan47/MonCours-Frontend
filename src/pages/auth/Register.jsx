
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { registerUser } from "../../services/authService";
import "./login.css";
import "./Register.css";

const genderOptions = [
  { value: "male", label: "Male" },
  { value: "female", label: "Female" },
  { value: "non_binary", label: "Non-binary" },
  { value: "prefer_not_to_say", label: "Prefer not to say" },
];

const learningImage =
  "https://images.unsplash.com/photo-1523240795612-9a054b0db644?auto=format&fit=crop&w=1200&q=85";

const Register = () => {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    password: "",
    role: "student",
    gender: "prefer_not_to_say",
    termsAccepted: false,
  });

  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData((current) => ({
      ...current,
      [name]: type === "checkbox" ? checked : value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const data = await registerUser(formData);
      window.alert(data.message || "Registration successful!");
      navigate("/login", { replace: true });
    } catch (err) {
      setError(
        err.response?.data?.message || "Registration failed"
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="login-container register-layout">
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
            Join a community of curious learners. Build new skills, explore
            inspiring courses, and take the next step toward your future.
          </p>

          <div className="image-wrapper">
            <div className="slider">
              <div className="slide active">
                <img src={learningImage} alt="Students studying together" />
              </div>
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

      <section className="right-section" aria-label="Create an account">
        <div className="register-card">
          <div className="register-compact-brand">
            <span aria-hidden="true">M</span>
            <strong>MonCourse</strong>
          </div>
          <div className="welcome-icon" aria-hidden="true">
            ✦
          </div>
          <div className="register-heading">
            <h2>Create Your Account</h2>
            <p>Join MonCourse and start your learning journey.</p>
          </div>

          <form onSubmit={handleSubmit} className="register-form">
            <div className="input-group register-name">
              <label htmlFor="register-name">Full Name</label>
              <input
                id="register-name"
                type="text"
                name="name"
                value={formData.name}
                onChange={handleChange}
                placeholder="Enter your name"
                autoComplete="name"
                required
              />
            </div>

            <div className="input-group register-email">
              <label htmlFor="register-email">Email Address</label>
              <input
                id="register-email"
                type="email"
                name="email"
                value={formData.email}
                onChange={handleChange}
                placeholder="Enter your email address"
                autoComplete="email"
                required
              />
            </div>

            <div className="input-group register-password">
              <label htmlFor="register-password">Password</label>
              <input
                id="register-password"
                type="password"
                name="password"
                value={formData.password}
                onChange={handleChange}
                placeholder="Create a password"
                autoComplete="new-password"
                required
              />
            </div>

            <fieldset className="gender-fieldset">
              <legend>Gender</legend>
              <div className="gender-options">
                {genderOptions.map((option) => (
                  <label
                    className={`gender-option${formData.gender === option.value ? " selected" : ""}`}
                    key={option.value}
                  >
                    <input
                      type="radio"
                      name="gender"
                      value={option.value}
                      checked={formData.gender === option.value}
                      onChange={handleChange}
                    />
                    <span>{option.label}</span>
                  </label>
                ))}
              </div>
            </fieldset>

            <div className="register-role">
              <span className="register-role-label">Register As</span>
              <div className="role-options">
                <button
                  type="button"
                  className={formData.role === "student" ? "active" : ""}
                  aria-pressed={formData.role === "student"}
                  onClick={() =>
                    setFormData({ ...formData, role: "student" })
                  }
                >
                  Student
                </button>
                <button
                  type="button"
                  className={formData.role === "instructor" ? "active" : ""}
                  aria-pressed={formData.role === "instructor"}
                  onClick={() =>
                    setFormData({ ...formData, role: "instructor" })
                  }
                >
                  Instructor
                </button>
              </div>
            </div>

            <label className="terms-acceptance">
              <input
                type="checkbox"
                name="termsAccepted"
                checked={formData.termsAccepted}
                onChange={handleChange}
                required
              />
              <span>
                I agree to the{" "}
                <a
                  href="#terms-and-conditions"
                  onClick={(event) => event.preventDefault()}
                >
                  Terms and Conditions
                </a>
              </span>
            </label>

            {error && (
              <p className="register-message error" role="alert">
                {error}
              </p>
            )}

            <button
              type="submit"
              className="signin-btn register-submit"
              disabled={loading}
            >
              {loading ? "Creating Account..." : "Create Account"}
              <span aria-hidden="true">→</span>
            </button>
          </form>

          <div className="signup-section register-footer">
            <p>
              Already have an account?
              <Link to="/login">Sign in</Link>
            </p>
          </div>
          <div className="secure-login">
            <span aria-hidden="true">🔒</span>
            Your information is kept secure.
          </div>
        </div>
      </section>
    </main>
  );
};

export default Register;
