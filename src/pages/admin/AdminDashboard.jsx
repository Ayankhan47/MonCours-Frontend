import { useContext, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  approveInstructor,
  getAdminOverview,
  getAdminUsers,
  getPendingInstructors,
  rejectInstructor,
} from "../../services/adminService.js";
import { deleteCourse, getCourses, updateCourse } from "../../services/courseService.js";
import ProfilePhoto from "../../components/ProfilePhoto.jsx";
import { AuthContext } from "../../context/AuthContext.jsx";
import LogoutButton from "../../components/LogoutButton.jsx";
import "./AdminDashboard.css";

const viewTitles = {
  overview: "Overview",
  instructors: "Instructor approvals",
  courses: "Course management",
  users: "User management",
};

const emptyCourseForm = {
  title: "",
  description: "",
  category: "",
  price: "",
  thumbnail: "",
};

const getErrorMessage = (error) =>
  error.response?.data?.message || error.message || "The request failed.";

const formatPrice = (price) =>
  Number(price) === 0 ? "Free" : `₹${Number(price).toLocaleString()}`;

const AdminDashboard = () => {
  const { user } = useContext(AuthContext);
  const [activeView, setActiveView] = useState("overview");
  const [overview, setOverview] = useState(null);
  const [instructors, setInstructors] = useState([]);
  const [courses, setCourses] = useState([]);
  const [users, setUsers] = useState([]);
  const [userRole, setUserRole] = useState("all");
  const [userSearch, setUserSearch] = useState("");
  const [userQuery, setUserQuery] = useState("");
  const [userPage, setUserPage] = useState(1);
  const [userTotalPages, setUserTotalPages] = useState(1);
  const [courseSearch, setCourseSearch] = useState("");
  const [editingCourseId, setEditingCourseId] = useState("");
  const [courseForm, setCourseForm] = useState(emptyCourseForm);
  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const refresh = () => setRefreshKey((current) => current + 1);

  useEffect(() => {
    let active = true;

    const loadView = async () => {
      setLoading(true);
      setError("");
      try {
        if (activeView === "overview") {
          const result = await getAdminOverview();
          if (active) setOverview(result);
        } else if (activeView === "instructors") {
          const result = await getPendingInstructors();
          if (active) setInstructors(result);
        } else if (activeView === "courses") {
          const result = await getCourses();
          if (active) setCourses(result);
        } else {
          const result = await getAdminUsers({
            page: userPage,
            limit: 20,
            role: userRole,
            search: userQuery,
          });
          if (active) {
            setUsers(result.users);
            setUserTotalPages(Math.max(1, Number(result.totalPages) || 1));
          }
        }
      } catch (loadError) {
        if (active) setError(getErrorMessage(loadError));
      } finally {
        if (active) setLoading(false);
      }
    };

    loadView();
    return () => {
      active = false;
    };
  }, [activeView, refreshKey, userPage, userRole, userQuery]);

  const handleDecision = async (instructor, decision) => {
    setError("");
    setNotice("");
    setProcessingId(instructor._id);
    try {
      const result =
        decision === "approve"
          ? await approveInstructor(instructor._id)
          : await rejectInstructor(instructor._id);
      setNotice(
        result.message ||
          `Instructor ${decision === "approve" ? "approved" : "rejected"} successfully.`,
      );
      refresh();
    } catch (actionError) {
      setError(getErrorMessage(actionError));
    } finally {
      setProcessingId("");
    }
  };

  const startEditingCourse = (course) => {
    setEditingCourseId(course._id);
    setCourseForm({
      title: course.title || "",
      description: course.description || "",
      category: course.category || "",
      price: String(course.price ?? 0),
      thumbnail: course.thumbnail || "",
    });
  };

  const handleUpdateCourse = async (event) => {
    event.preventDefault();
    setError("");
    setNotice("");
    setProcessingId(editingCourseId);
    try {
      const result = await updateCourse(editingCourseId, {
        ...courseForm,
        price: Number(courseForm.price),
      });
      setNotice(result.message || "Course updated successfully.");
      setEditingCourseId("");
      setCourseForm(emptyCourseForm);
      refresh();
    } catch (updateError) {
      setError(getErrorMessage(updateError));
    } finally {
      setProcessingId("");
    }
  };

  const handleDeleteCourse = async (course) => {
    if (
      !window.confirm(
        `Delete "${course.title}" and its lessons and enrollments? This cannot be undone.`,
      )
    ) {
      return;
    }

    setError("");
    setNotice("");
    setProcessingId(course._id);
    try {
      const result = await deleteCourse(course._id);
      setNotice(result.message || "Course deleted successfully.");
      setEditingCourseId("");
      refresh();
    } catch (deleteError) {
      setError(getErrorMessage(deleteError));
    } finally {
      setProcessingId("");
    }
  };

  const submitUserSearch = (event) => {
    event.preventDefault();
    setUserPage(1);
    setUserQuery(userSearch.trim());
  };

  const displayedCourses = courses.filter((course) =>
    [course.title, course.category, course.createdBy?.name]
      .filter(Boolean)
      .some((value) => value.toLowerCase().includes(courseSearch.trim().toLowerCase())),
  );

  return (
    <div className="admin-layout">
      <aside className="admin-sidebar">
        <Link className="admin-brand" to="/admin">
          <span className="admin-brand-mark">M</span>
          <span>MonCourse<span className="admin-brand-dot">.</span></span>
        </Link>
        <p className="admin-nav-label">ADMINISTRATION</p>
        <nav className="admin-nav" aria-label="Admin dashboard">
          {[
            ["overview", "▦", "Overview"],
            ["instructors", "✓", "Instructor approvals"],
            ["courses", "▤", "Courses"],
            ["users", "♙", "Users"],
          ].map(([view, icon, label]) => (
            <button
              type="button"
              key={view}
              className={`admin-nav-item${activeView === view ? " active" : ""}`}
              aria-current={activeView === view ? "page" : undefined}
              onClick={() => setActiveView(view)}
            >
              <span aria-hidden="true">{icon}</span>
              {label}
            </button>
          ))}
        </nav>
        <div className="admin-sidebar-bottom">
          <div className="admin-account">
            <ProfilePhoto
              name={user?.name || "Admin"}
              editable
              avatarClassName="admin-avatar"
            />
            <div className="admin-account-details">
              <strong>{user?.name || "Admin"}</strong>
              <small>Administrator</small>
            </div>
          </div>
          <p>Platform control center</p>
          <LogoutButton className="admin-logout">Log out</LogoutButton>
        </div>
      </aside>

      <main className="admin-main">
        <header className="admin-page-header">
          <div>
            <p className="admin-eyebrow">MONCOURSE ADMINISTRATION</p>
            <h1>{viewTitles[activeView]}</h1>
            <p className="admin-description">
              {activeView === "overview" &&
                "A snapshot of your learning platform and its community."}
              {activeView === "instructors" &&
                "Review accounts created with the instructor registration option."}
              {activeView === "courses" &&
                "Review course details, update listings, or remove a course."}
              {activeView === "users" &&
                "Browse student and instructor accounts across MonCourse."}
            </p>
          </div>
          <button
            className="admin-refresh"
            type="button"
            onClick={refresh}
            disabled={loading || Boolean(processingId)}
          >
            Refresh
          </button>
        </header>

        {notice && (
          <p className="admin-notice" role="status">
            {notice}
          </p>
        )}
        {error && (
          <p className="admin-error" role="alert">
            {error}
          </p>
        )}

        {activeView === "overview" && (
          <section aria-label="Platform overview">
            {loading ? (
              <p className="admin-state" role="status">Loading dashboard overview...</p>
            ) : overview ? (
              <>
                <div className="admin-welcome-banner">
                  <div className="admin-welcome-content">
                    <span className="admin-banner-label">✦ YOUR PLATFORM AT A GLANCE</span>
                    <h2>
                      Growing a
                      <br />
                      <span>learning community.</span>
                    </h2>
                    <p>
                      Monitor your learners, instructors, courses, and platform activity
                      from one place.
                    </p>
                  </div>
                  <div className="admin-banner-art" aria-hidden="true">
                    <div className="admin-art-circle" />
                    <div className="admin-art-card admin-art-back">
                      ✧
                      <small>LEARN TOGETHER</small>
                    </div>
                    <div className="admin-art-card admin-art-front">
                      <span>✦</span>
                      <strong>MonCourse</strong>
                      <i />
                      <i />
                    </div>
                  </div>
                </div>
                <div className="admin-overview-heading">
                  <div>
                    <span className="admin-section-label">AT A GLANCE</span>
                    <h2>Platform overview</h2>
                  </div>
                </div>
                <div className="admin-stats-grid">
                  {[
                    ["♙", "gold", "Total users", overview.totalUsers, "Across all account roles"],
                    ["▤", "sage", "Students", overview.students, "Active student accounts"],
                    ["✧", "peach", "Instructors", overview.instructors, "Approved instructors"],
                    ["◷", "lavender", "Pending approvals", overview.pendingInstructors, "Instructor applications"],
                    ["▣", "gold", "Courses", overview.courses, "Published course listings"],
                    ["↗", "sage", "Enrollments", overview.enrollments, "Course enrollments"],
                  ].map(([icon, tone, label, value, caption]) => (
                    <article className="admin-stat-card" key={label}>
                      <span className={`admin-stat-icon ${tone}`} aria-hidden="true">
                        {icon}
                      </span>
                      <p>{label}</p>
                      <strong>{Number(value) || 0}</strong>
                      <small>{caption}</small>
                    </article>
                  ))}
                </div>
              </>
            ) : (
              <p className="admin-state">No overview data is available.</p>
            )}
          </section>
        )}

        {activeView === "instructors" && (
          <section className="admin-panel" aria-labelledby="pending-heading">
            <div className="admin-panel-heading">
              <div>
                <h2 id="pending-heading">Pending instructors</h2>
                <p>Approve an account to enable instructor access, or reject it.</p>
              </div>
              {!loading && (
                <span className="admin-count">{instructors.length} pending</span>
              )}
            </div>
            {loading ? (
              <p className="admin-state" role="status">Loading pending instructors...</p>
            ) : instructors.length ? (
              <ul className="instructor-list">
                {instructors.map((instructor) => (
                  <li className="instructor-card" key={instructor._id}>
                    <div className="instructor-details">
                      <h3>{instructor.name}</h3>
                      <p>{instructor.email}</p>
                    </div>
                    <div className="instructor-actions">
                      <button
                        className="approve-instructor"
                        type="button"
                        disabled={Boolean(processingId)}
                        onClick={() => handleDecision(instructor, "approve")}
                      >
                        {processingId === instructor._id ? "Processing..." : "Approve"}
                      </button>
                      <button
                        className="reject-instructor"
                        type="button"
                        disabled={Boolean(processingId)}
                        onClick={() => handleDecision(instructor, "reject")}
                      >
                        Reject
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="admin-state">There are no pending instructor accounts.</p>
            )}
          </section>
        )}

        {activeView === "courses" && (
          <section className="admin-panel" aria-labelledby="courses-heading">
            <div className="admin-panel-heading admin-toolbar">
              <div>
                <h2 id="courses-heading">Course catalog</h2>
                <p>{courses.length} courses available for administration</p>
              </div>
              <input
                type="search"
                aria-label="Search courses"
                placeholder="Search title, category, instructor"
                value={courseSearch}
                onChange={(event) => setCourseSearch(event.target.value)}
              />
            </div>
            {loading ? (
              <p className="admin-state" role="status">Loading courses...</p>
            ) : displayedCourses.length ? (
              <ul className="admin-course-list">
                {displayedCourses.map((course) => (
                  <li className="admin-course-item" key={course._id}>
                    <div className="admin-course-summary">
                      {course.thumbnail && (
                        <img src={course.thumbnail} alt="" className="admin-course-image" />
                      )}
                      <div>
                        <h3>{course.title}</h3>
                        <p>
                          {course.category || "Uncategorized"} ·{" "}
                          {course.createdBy?.name || "Instructor unavailable"}
                        </p>
                        <small>
                          {formatPrice(course.price)} · {course.studentCount || 0} students ·{" "}
                          {course.lessonCount || 0} lessons
                        </small>
                      </div>
                    </div>
                    <div className="admin-course-actions">
                      <button
                        type="button"
                        className="admin-secondary-button"
                        disabled={Boolean(processingId)}
                        onClick={() => startEditingCourse(course)}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className="admin-danger-button"
                        disabled={Boolean(processingId)}
                        onClick={() => handleDeleteCourse(course)}
                      >
                        Delete
                      </button>
                    </div>
                    {editingCourseId === course._id && (
                      <form className="admin-course-editor" onSubmit={handleUpdateCourse}>
                        <label>
                          Title
                          <input
                            required
                            value={courseForm.title}
                            onChange={(event) =>
                              setCourseForm({ ...courseForm, title: event.target.value })
                            }
                          />
                        </label>
                        <label>
                          Category
                          <input
                            required
                            value={courseForm.category}
                            onChange={(event) =>
                              setCourseForm({ ...courseForm, category: event.target.value })
                            }
                          />
                        </label>
                        <label>
                          Price
                          <input
                            required
                            min="0"
                            type="number"
                            value={courseForm.price}
                            onChange={(event) =>
                              setCourseForm({ ...courseForm, price: event.target.value })
                            }
                          />
                        </label>
                        <label className="admin-editor-wide">
                          Description
                          <textarea
                            value={courseForm.description}
                            onChange={(event) =>
                              setCourseForm({ ...courseForm, description: event.target.value })
                            }
                          />
                        </label>
                        <label className="admin-editor-wide">
                          Thumbnail URL
                          <input
                            type="url"
                            value={courseForm.thumbnail}
                            onChange={(event) =>
                              setCourseForm({ ...courseForm, thumbnail: event.target.value })
                            }
                          />
                        </label>
                        <div className="admin-editor-actions admin-editor-wide">
                          <button
                            type="button"
                            className="admin-secondary-button"
                            onClick={() => setEditingCourseId("")}
                          >
                            Cancel
                          </button>
                          <button
                            type="submit"
                            className="admin-primary-button"
                            disabled={Boolean(processingId)}
                          >
                            {processingId === course._id ? "Saving..." : "Save changes"}
                          </button>
                        </div>
                      </form>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="admin-state">No courses match your search.</p>
            )}
          </section>
        )}

        {activeView === "users" && (
          <section className="admin-panel" aria-labelledby="users-heading">
            <div className="admin-panel-heading admin-toolbar">
              <div>
                <h2 id="users-heading">Platform users</h2>
                <p>Search account names or email addresses and filter by role.</p>
              </div>
              <form className="admin-user-search" onSubmit={submitUserSearch}>
                <input
                  type="search"
                  aria-label="Search users"
                  placeholder="Name or email"
                  value={userSearch}
                  onChange={(event) => setUserSearch(event.target.value)}
                />
                <select
                  aria-label="Filter users by role"
                  value={userRole}
                  onChange={(event) => {
                    setUserPage(1);
                    setUserRole(event.target.value);
                  }}
                >
                  <option value="all">All roles</option>
                  <option value="student">Students</option>
                  <option value="instructor">Instructors</option>
                  <option value="pending_instructor">Pending instructors</option>
                  <option value="admin">Admins</option>
                </select>
                <button className="admin-primary-button" type="submit">Search</button>
              </form>
            </div>
            {loading ? (
              <p className="admin-state" role="status">Loading users...</p>
            ) : users.length ? (
              <>
                <ul className="admin-user-list">
                  {users.map((user) => (
                    <li className="admin-user-row" key={user._id}>
                      <div className="admin-user-avatar" aria-hidden="true">
                        {(user.name || user.email || "?").slice(0, 1).toUpperCase()}
                      </div>
                      <div className="admin-user-details">
                        <strong>{user.name}</strong>
                        <span>{user.email}</span>
                      </div>
                      <span className={`admin-role-badge role-${user.role}`}>
                        {user.role.replaceAll("_", " ")}
                      </span>
                      {user.role === "pending_instructor" && (
                        <button
                          className="admin-secondary-button"
                          type="button"
                          onClick={() => setActiveView("instructors")}
                        >
                          Review
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
                <div className="admin-pagination">
                  <span>Page {userPage} of {userTotalPages}</span>
                  <div>
                    <button
                      type="button"
                      className="admin-secondary-button"
                      disabled={userPage <= 1 || loading}
                      onClick={() => setUserPage((page) => page - 1)}
                    >
                      Previous
                    </button>
                    <button
                      type="button"
                      className="admin-secondary-button"
                      disabled={userPage >= userTotalPages || loading}
                      onClick={() => setUserPage((page) => page + 1)}
                    >
                      Next
                    </button>
                  </div>
                </div>
              </>
            ) : (
              <p className="admin-state">No users match these filters.</p>
            )}
          </section>
        )}
      </main>
    </div>
  );
};

export default AdminDashboard;
