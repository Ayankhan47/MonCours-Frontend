import { useContext, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import LogoutButton from "../../components/LogoutButton.jsx";
import ProfilePhoto from "../../components/ProfilePhoto.jsx";
import { AuthContext } from "../../context/AuthContext.jsx";
import {
  getCourses,
  getEnrolledCourses,
} from "../../services/courseService.js";
import {
  getMyAssignments,
  submitCourseAssignment,
} from "../../services/assignmentService.js";
import "./StudentDashboard.css";

const navigationGroups = [
  {
    label: "YOUR WORKSPACE",
    items: [
      { id: "overview", label: "Overview", icon: "▦" },
      { id: "courses", label: "My Courses", icon: "▤" },
      { id: "schedule", label: "My Schedule", icon: "▣" },
      { id: "assignments", label: "Assignments", icon: "◈" },
      { id: "progress", label: "Learning Progress", icon: "◷" },
    ],
  },
  {
    label: "ACCOUNT",
    items: [
      { id: "profile", label: "My Profile", icon: "♙" },
      { id: "help", label: "Help & Support", icon: "ⓘ" },
    ],
  },
];

const viewTitles = {
  overview: "Overview",
  courses: "My Courses",
  schedule: "My Schedule",
  assignments: "Assignments",
  progress: "Learning Progress",
  profile: "My Profile",
  help: "Help & Support",
};

const scheduleItems = [
  {
    day: "THU",
    date: "19",
    title: "Java Programming · OOP Fundamentals",
    description: "Self-paced Study Session · 45 minutes",
  },
  {
    day: "FRI",
    date: "20",
    title: "Web Development · CSS Layouts",
    description: "Self-paced Study Session · 30 minutes",
    green: true,
  },
];

const dashboardDate = new Date().toLocaleDateString("en-IN", {
  weekday: "long",
  day: "numeric",
  month: "short",
  year: "numeric",
});

const getApiErrorMessage = (error) =>
  error.response?.data?.message || error.message || "Unable to load courses.";

function Sidebar({ activeView, onNavigate }) {
  return (
    <aside className="student-sidebar">
      <div className="student-brand">
        <div className="student-brand-icon">M</div>
        <h2>
          MonCourse<span>.</span>
        </h2>
      </div>

      {navigationGroups.map((group) => (
        <div className="sidebar-group" key={group.label}>
          <p
            className={`sidebar-label${group.label === "ACCOUNT" ? " account-label" : ""}`}
          >
            {group.label}
          </p>
          <nav aria-label={group.label}>
            {group.items.map((item) => (
              <button
                type="button"
                className={`nav-item${activeView === item.id ? " active" : ""}`}
                key={item.id}
                aria-current={activeView === item.id ? "page" : undefined}
                onClick={() => onNavigate(item.id)}
              >
                <span aria-hidden="true">{item.icon}</span>
                {item.label}
              </button>
            ))}
          </nav>
        </div>
      ))}

      <div className="sidebar-bottom">
        <div className="motivation-card">
          <span aria-hidden="true">✦</span>
          <h3>A little progress every day.</h3>
          <p>Your future self will thank you.</p>
        </div>
      </div>
    </aside>
  );
}

function Topbar({ activeView, searchTerm, onSearch, studentName, onProfile }) {
  return (
    <header className="student-topbar">
      <div className="student-breadcrumb">
        Student Workspace <span>/</span>{" "}
        <strong>{viewTitles[activeView]}</strong>
      </div>
      <div className="student-top-actions">
        <label className="search-box">
          <span aria-hidden="true">⌕</span>
          <input
            type="search"
            value={searchTerm}
            onChange={(event) => onSearch(event.target.value)}
            placeholder="Search your courses..."
            aria-label="Search your courses"
          />
        </label>
        <button
          type="button"
          className="notification-btn"
          aria-label="Notifications"
          onClick={() => onProfile("notification")}
        >
          ♧
        </button>
        <button
          type="button"
          className="user-profile"
          onClick={() => onProfile("profile")}
          aria-label={`Open ${studentName}'s profile`}
        >
          <ProfilePhoto
            name={studentName}
            className="profile-photo-control--inline"
            avatarClassName="student-avatar"
          />
          <span className="user-profile-copy">
            <strong>{studentName}</strong>
            <small>Learner Account</small>
          </span>
          <span aria-hidden="true">⌄</span>
        </button>
      </div>
    </header>
  );
}

function SectionHeading({ eyebrow, title, action, onAction, date }) {
  return (
    <div className="section-heading">
      <div>
        <span className="section-label">{eyebrow}</span>
        <h2>{title}</h2>
      </div>
      {action && (
        <button type="button" className="text-btn" onClick={onAction}>
          {action}
        </button>
      )}
      {date && <span className="current-date">{date}</span>}
    </div>
  );
}

function CourseCard({ course, onOpen }) {
  return (
    <article className="course-card">
      <div
        className="course-banner"
        style={{ backgroundColor: "#f5e4bc" }}
      >
        {course.thumbnail ? (
          <img src={course.thumbnail} alt="" />
        ) : (
          <span aria-hidden="true">📚</span>
        )}
        <small>{course.category || "COURSE"}</small>
      </div>
      <div className="course-body">
        <h3>{course.title}</h3>
        <p>{course.description || "Explore the lessons in this course."}</p>
        {course.isEnrolled && (
          <div className="course-progress">
            <div className="progress-meta">
              <span>Course progress</span>
              <strong>{course.progress}%</strong>
            </div>
            <div
              className="progress-track"
              role="progressbar"
              aria-label={`${course.title} progress`}
              aria-valuemin="0"
              aria-valuemax="100"
              aria-valuenow={course.progress}
            >
              <div
                className="progress-fill"
                style={{ width: `${course.progress}%` }}
              />
            </div>
          </div>
        )}
        <div className="course-footer">
          <small>
            {course.isEnrolled
              ? "Enrolled"
              : Number(course.price) === 0
                ? "Free"
                : `₹${course.price}`}
          </small>
          <button type="button" onClick={() => onOpen(course)}>
            {course.isEnrolled ? "Open Course →" : "View Course →"}
          </button>
        </div>
      </div>
    </article>
  );
}

function ScheduleCard({ item, suggested = false }) {
  return (
    <article className="schedule-card">
      <div className={`date-box${item.green ? " green" : ""}`}>
        <strong>{item.day}</strong>
        <span>{item.date}</span>
      </div>
      <div className="schedule-info">
        <h4>{item.title}</h4>
        <p>{item.description}</p>
      </div>
      <span className="badge">{suggested ? "Suggested" : "Planned"}</span>
    </article>
  );
}

function PageHeading({ eyebrow, title, description }) {
  return (
    <div className="page-heading">
      <span className="section-label">{eyebrow}</span>
      <h1>{title}</h1>
      <p>{description}</p>
    </div>
  );
}

function DashboardOverview({
  onNavigate,
  onCourseOpen,
  onContinue,
  date,
  courses,
  availableCount,
}) {
  const continuingCourses = courses.slice(0, 2);
  const averageProgress = courses.length
    ? Math.round(
        courses.reduce((total, course) => total + course.progress, 0) /
          courses.length,
      )
    : 0;

  const stats = [
    {
      icon: "▤",
      tone: "gold",
      label: "Enrolled Courses",
      value: String(courses.length).padStart(2, "0"),
      note: "Your active course library",
    },
    {
      icon: "⌕",
      tone: "sage",
      label: "Available Courses",
      value: String(availableCount).padStart(2, "0"),
      note: "Discover something new",
    },
    {
      icon: "◷",
      tone: "peach",
      label: "Lesson Progress",
      value: courses.length
        ? `${Math.round(
            courses.reduce((total, course) => total + course.progress, 0) /
              courses.length,
          )}%`
        : "0%",
      note: courses.length
        ? "Average across your enrolled courses"
        : "Enroll in a course to start tracking",
    },
    {
      icon: "✧",
      tone: "lavender",
      label: "Learning Status",
      value: "Live",
      note: "Courses load from MonCourse",
    },
  ];

  return (
    <section className="view active" aria-label="Overview">
      <div className="welcome-banner">
        <div className="welcome-content">
          <span className="banner-label">✦ YOUR LEARNING SPACE</span>
          <h1>
            Make today a
            <br />
            <span>learning day.</span>
          </h1>
          <p>
            Welcome back! Your next breakthrough is one lesson away. Keep the
            momentum going.
          </p>
          <button type="button" className="primary-btn" onClick={onContinue}>
            Continue Learning ↗
          </button>
        </div>
        <div className="banner-art" aria-hidden="true">
          <div className="art-circle" />
          <div className="art-card art-back">
            ✧
            <small>GROW EVERY DAY</small>
          </div>
          <div className="art-card art-front">
            <span>📚</span>
            <h2>
              Keep
              <br />
              exploring.
            </h2>
            <div className="art-line" />
            <div className="art-line short" />
          </div>
        </div>
      </div>

      <SectionHeading
        eyebrow="AT A GLANCE"
        title="Your Learning Overview"
        date={date}
      />
      <div className="stats-grid">
        {stats.map((stat) => (
          <article className="stat-card" key={stat.label}>
            <div className={`stat-icon ${stat.tone}`} aria-hidden="true">
              {stat.icon}
            </div>
            <p>{stat.label}</p>
            <h2>{stat.value}</h2>
            <small>{stat.note}</small>
          </article>
        ))}
      </div>

      <div className="dashboard-grid">
        <div className="left-column">
          <SectionHeading
            eyebrow="PICK UP WHERE YOU LEFT OFF"
            title="Continue Learning"
            action="View All Courses →"
            onAction={() => onNavigate("courses")}
          />
          <div className="course-grid" id="continueCourses">
            {continuingCourses.map((course) => (
              <CourseCard
                course={course}
                key={course.id}
                onOpen={onCourseOpen}
              />
            ))}
            {continuingCourses.length === 0 && (
              <p className="empty-courses">
                You are not enrolled in any courses yet. Browse the catalog to
                get started.
              </p>
            )}
          </div>

          <SectionHeading
            eyebrow="YOUR LEARNING PLAN"
            title="Coming Up Next"
            action="Full Schedule →"
            onAction={() => onNavigate("schedule")}
          />
          {scheduleItems.map((item) => (
            <ScheduleCard item={item} key={item.day} suggested />
          ))}
        </div>

        <aside className="right-column" aria-label="Learning highlights">
          <article className="panel">
            <div className="panel-title">
              <h3>Learning Journey</h3>
              <span aria-hidden="true">✦</span>
            </div>
            <div
              className="progress-circle"
              style={{
                background: `conic-gradient(var(--gold) 0 ${averageProgress}%, #f4efe3 ${averageProgress}% 100%)`,
              }}
              role="img"
              aria-label={`${averageProgress}% average progress across enrolled courses`}
            >
              <div className="circle-inner">
                <strong>{averageProgress}%</strong>
                <small>Average progress</small>
              </div>
            </div>
            <p className="panel-description">
              Progress is saved as you complete lessons in your enrolled courses.
            </p>
            <button
              type="button"
              className="outline-btn"
              onClick={() => onNavigate("progress")}
            >
              View My Progress →
            </button>
          </article>

          <article className="panel">
            <div className="panel-title">
              <h3>Weekly Motivation</h3>
              <span aria-hidden="true">🔥</span>
            </div>
            <div className="week-days" aria-hidden="true">
              {"MTWTFSS".split("").map((day, index) => (
                <span key={`${day}-${index}`}>{day}</span>
              ))}
            </div>
            <div className="week-progress" aria-label="3 day learning streak">
              {["✓", "✓", "✓", "·", "·", "·", "·"].map((day, index) => (
                <span key={index}>{day}</span>
              ))}
            </div>
            <p className="panel-description">
              Plan a short study session today and keep your learning habit
              alive.
            </p>
          </article>

          <article className="panel tip-card">
            <span className="section-label">MONCOURSE TIP</span>
            <h3>
              Learn a little.
              <br />
              Remember a lot.
            </h3>
            <p>
              Reviewing notes after each lesson helps new concepts stick.
            </p>
            <span className="tip-symbol" aria-hidden="true">
              ✳
            </span>
          </article>
        </aside>
      </div>
    </section>
  );
}

function CourseLibrary({
  filter,
  onFilter,
  searchTerm,
  onCourseOpen,
  courses,
  loading,
}) {
  const matchingCourses = courses.filter((course) => {
    const matchesFilter =
      filter === "all" ||
      (filter === "enrolled" && course.isEnrolled) ||
      (filter === "available" && !course.isEnrolled);
    const query = searchTerm.toLowerCase().trim();
    const matchesSearch =
      !query ||
      [course.title, course.category, course.description]
        .filter(Boolean)
        .some((value) => value.toLowerCase().includes(query));
    return matchesFilter && matchesSearch;
  });

  return (
    <section className="view active" aria-label="My courses">
      <PageHeading
        eyebrow="YOUR LIBRARY"
        title="Course Catalog"
        description="Browse courses, enroll, and continue learning."
      />
      <div className="filter-buttons" aria-label="Filter courses">
        {[
          ["all", "All Courses"],
          ["enrolled", "Enrolled"],
          ["available", "Available"],
        ].map(([value, label]) => (
          <button
            type="button"
            className={`filter-btn${filter === value ? " active" : ""}`}
            key={value}
            aria-pressed={filter === value}
            onClick={() => onFilter(value)}
          >
            {label}
          </button>
        ))}
      </div>
      {loading ? (
        <p className="empty-courses" role="status">
          Loading courses...
        </p>
      ) : matchingCourses.length > 0 ? (
        <div className="course-grid all-courses">
          {matchingCourses.map((course) => (
            <CourseCard
              course={course}
              key={course.id}
              onOpen={onCourseOpen}
            />
          ))}
        </div>
      ) : (
        <p className="empty-courses">No matching courses found.</p>
      )}
    </section>
  );
}

function StudySchedule() {
  return (
    <section className="view active" aria-label="My schedule">
      <PageHeading
        eyebrow="STAY ON TRACK"
        title="My Schedule"
        description="Suggested sessions to help you stay consistent."
      />
      <div className="panel large-panel">
        <h3>This Week's Study Plan</h3>
        {scheduleItems.map((item) => (
          <ScheduleCard item={item} key={item.day} />
        ))}
        <p className="note">
          Sample schedule. Real classes will be connected later.
        </p>
      </div>
    </section>
  );
}

function StudentAssignmentCard({ assignment, onSubmissionSaved }) {
  const [content, setContent] = useState(assignment.submission?.content || "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const submission = assignment.submission;
  const isGraded = submission?.grade !== null && submission?.grade !== undefined;

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      const result = await submitCourseAssignment(
        assignment.courseId,
        assignment._id,
        content,
      );
      onSubmissionSaved(assignment._id, result.data);
    } catch (submitError) {
      setError(
        submitError.response?.data?.message ||
          submitError.message ||
          "Unable to submit this assignment.",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <article className="assignment assignment-card">
      <div className="assignment-card-heading">
        <div className="assignment-icon" aria-hidden="true">✎</div>
        <div>
          <span className="assignment-course">{assignment.courseTitle}</span>
          <h3>{assignment.title}</h3>
        </div>
        <span className={`assignment-status${isGraded ? " graded" : ""}`}>
          {isGraded
            ? "Graded"
            : submission?.late
              ? "Submitted late"
              : submission
                ? "Submitted"
                : "Not submitted"}
        </span>
      </div>
      <p className="assignment-description">{assignment.description}</p>
      <div className="assignment-meta">
        <span>{assignment.points} points</span>
        <span>
          {assignment.dueAt
            ? `Due ${new Date(assignment.dueAt).toLocaleString()}`
            : "No due date"}
        </span>
        {assignment.isPastDue && !submission && (
          <span className="assignment-late-note">
            Past due · late submissions accepted
          </span>
        )}
      </div>
      {submission && (
        <div className="assignment-review">
          {isGraded && (
            <strong>
              Score: {submission.grade} / {assignment.points}
            </strong>
          )}
          {submission.feedback && <p>Instructor feedback: {submission.feedback}</p>}
        </div>
      )}
      <form className="assignment-submit-form" onSubmit={handleSubmit}>
        <label htmlFor={`assignment-content-${assignment._id}`}>
          Your text submission
        </label>
        <textarea
          id={`assignment-content-${assignment._id}`}
          value={content}
          maxLength={10000}
          rows={4}
          required
          disabled={isGraded || saving}
          placeholder="Write your answer or describe your work..."
          onChange={(event) => setContent(event.target.value)}
        />
        {error && <p className="assignment-form-error" role="alert">{error}</p>}
        {!isGraded && (
          <button type="submit" className="primary-btn" disabled={saving}>
            {saving ? "Submitting..." : submission ? "Update submission" : "Submit assignment"}
          </button>
        )}
      </form>
    </article>
  );
}

function Assignments() {
  const [assignments, setAssignments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    getMyAssignments()
      .then((result) => {
        if (active) setAssignments(result);
      })
      .catch((loadError) => {
        if (active) {
          setError(
            loadError.response?.data?.message ||
              loadError.message ||
              "Unable to load assignments.",
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const handleSubmissionSaved = (assignmentId, submission) => {
    setAssignments((current) =>
      current.map((assignment) =>
        assignment._id === assignmentId
          ? { ...assignment, submission }
          : assignment,
      ),
    );
  };

  return (
    <section className="view active" aria-label="Assignments">
      <PageHeading
        eyebrow="STAY CURIOUS"
        title="Assignments"
        description="Submit your work and review instructor feedback."
      />
      {error && <p className="course-error" role="alert">{error}</p>}
      {loading ? (
        <p className="course-loading" role="status">Loading your assignments...</p>
      ) : assignments.length ? (
        <div className="assignment-list">
          {assignments.map((assignment) => (
            <StudentAssignmentCard
              assignment={assignment}
              key={assignment._id}
              onSubmissionSaved={handleSubmissionSaved}
            />
          ))}
        </div>
      ) : error ? null : (
        <p className="empty-courses">
          No assignments yet. Assignments from your enrolled courses will appear here.
        </p>
      )}
    </section>
  );
}

function LearningProgress({ courses }) {
  return (
    <section className="view active" aria-label="Learning progress">
      <PageHeading
        eyebrow="YOUR LEARNING ACTIVITY"
        title="Learning Progress"
        description="Your enrolled courses are synced with the backend."
      />
      <div className="panel large-panel">
        <h3>Enrolled Courses</h3>
        {courses.length ? (
          courses.map((course) => (
            <div className="progress-row" key={course.id}>
              <div className="progress-row-header">
                <strong>{course.title}</strong>
                <span>{course.progress}%</span>
              </div>
              <div className="progress-track">
                <div
                  className="progress-fill"
                  style={{ width: `${course.progress}%` }}
                />
              </div>
              <p className="progress-course-count">
                {course.completedLessons} of {course.lessonCount || 0} lessons completed
              </p>
            </div>
          ))
        ) : (
          <p className="note">Enroll in a course to see it here.</p>
        )}
      </div>
    </section>
  );
}

function StudentProfile({ studentName, studentEmail }) {
  return (
    <section className="view active" aria-label="My profile">
      <PageHeading
        eyebrow="YOUR SPACE"
        title="My Profile"
        description="Your MonCourse account details."
      />
      <div className="panel profile-card">
        <ProfilePhoto
          name={studentName}
          editable
          className="profile-photo-control--large"
          avatarClassName="profile-avatar"
        />
        <div>
          <h2>{studentName}</h2>
          {studentEmail && <p>{studentEmail}</p>}
          <span className="badge">Student Account</span>
        </div>
      </div>
      <div className="profile-actions">
        <LogoutButton className="profile-logout">
          ↪ &nbsp; Logout
        </LogoutButton>
      </div>
    </section>
  );
}

function HelpAndSupport() {
  return (
    <section className="view active" aria-label="Help and support">
      <PageHeading
        eyebrow="WE'RE HERE TO HELP"
        title="Help & Support"
        description="Find answers to common questions."
      />
      <div className="panel large-panel">
        <details>
          <summary>How do I continue a course?</summary>
          <p>Open My Courses and select Continue Learning.</p>
        </details>
        <details>
          <summary>Is my progress saved?</summary>
          <p>
            Yes. Lesson completion is saved to your MonCourse account and
            appears on your course and dashboard progress panels.
          </p>
        </details>
        <details>
          <summary>How do I return to login?</summary>
          <p>Click Back to Login in the sidebar.</p>
        </details>
      </div>
    </section>
  );
}

function StudentDashboard() {
  const navigate = useNavigate();
  const { user } = useContext(AuthContext);
  const [activeView, setActiveView] = useState("overview");
  const [searchTerm, setSearchTerm] = useState("");
  const [courseFilter, setCourseFilter] = useState("all");
  const [courses, setCourses] = useState([]);
  const [enrolledCourseIds, setEnrolledCourseIds] = useState(() => new Set());
  const [completedLectureIdsByCourse, setCompletedLectureIdsByCourse] =
    useState(() => new Map());
  const [coursesLoading, setCoursesLoading] = useState(true);
  const [coursesError, setCoursesError] = useState("");
  const studentName = user?.name?.trim() || "Student";
  const [toast, setToast] = useState("");
  const toastTimer = useRef(null);
  const catalogCourses = courses.map((course) => ({
    ...course,
    isEnrolled: enrolledCourseIds.has(course.id),
    completedLessons:
      completedLectureIdsByCourse.get(course.id)?.length || 0,
    progress: Number(course.lessonCount)
      ? Math.round(
          (Math.min(
            completedLectureIdsByCourse.get(course.id)?.length || 0,
            Number(course.lessonCount),
          ) /
            Number(course.lessonCount)) *
            100,
        )
      : 0,
  }));
  const enrolledCourses = catalogCourses.filter((course) => course.isEnrolled);

  useEffect(() => {
    let active = true;

    Promise.all([getCourses(), getEnrolledCourses()])
      .then(([courseList, enrollments]) => {
        if (active) {
          setCourses(
            courseList.map((course) => ({ ...course, id: course._id })),
          );
          setEnrolledCourseIds(
            new Set(
              enrollments
                .map((enrollment) => enrollment.courseId?._id)
                .filter(Boolean)
                .map(String),
            ),
          );
          setCompletedLectureIdsByCourse(
            new Map(
              enrollments
                .filter((enrollment) => enrollment.courseId?._id)
                .map((enrollment) => [
                  String(enrollment.courseId._id),
                  (enrollment.completedLectureIds || []).map(String),
                ]),
            ),
          );
        }
      })
      .catch((error) => {
        if (active) {
          setCoursesError(getApiErrorMessage(error));
        }
      })
      .finally(() => {
        if (active) {
          setCoursesLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(
    () => () => {
      window.clearTimeout(toastTimer.current);
    },
    [],
  );

  const showNotification = (message) => {
    setToast(message);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(""), 3000);
  };

  const navigateToView = (view) => {
    setActiveView(view);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSearch = (value) => {
    setSearchTerm(value);
    setActiveView("courses");
  };

  const handleTopAction = (action) => {
    if (action === "profile") {
      navigateToView("profile");
      return;
    }

    showNotification("You are all caught up! No new notifications.");
  };

  const handleCourseOpen = (course) => {
    navigate(`/course-details?id=${course.id}`);
  };

  const handleContinueLearning = () => {
    if (enrolledCourses.length) {
      handleCourseOpen(enrolledCourses[0]);
    } else {
      navigateToView("courses");
      showNotification("Browse the catalog and enroll in a course to begin.");
    }
  };

  let pageContent;
  switch (activeView) {
    case "courses":
      pageContent = (
        <CourseLibrary
          filter={courseFilter}
          onFilter={setCourseFilter}
          searchTerm={searchTerm}
          onCourseOpen={handleCourseOpen}
          courses={catalogCourses}
          loading={coursesLoading}
        />
      );
      break;
    case "schedule":
      pageContent = <StudySchedule />;
      break;
    case "assignments":
      pageContent = <Assignments />;
      break;
    case "progress":
      pageContent = <LearningProgress courses={enrolledCourses} />;
      break;
    case "profile":
      pageContent = (
        <StudentProfile
          studentName={studentName}
          studentEmail={user?.email}
        />
      );
      break;
    case "help":
      pageContent = <HelpAndSupport />;
      break;
    default:
      pageContent = (
        <DashboardOverview
          onNavigate={navigateToView}
          onCourseOpen={handleCourseOpen}
          onContinue={handleContinueLearning}
          date={dashboardDate}
          courses={enrolledCourses}
          availableCount={catalogCourses.length - enrolledCourses.length}
        />
      );
  }

  return (
    <div className="student-app">
      <Sidebar activeView={activeView} onNavigate={navigateToView} />
      <div className="student-workspace">
        <Topbar
          activeView={activeView}
          searchTerm={searchTerm}
          onSearch={handleSearch}
          studentName={studentName}
          onProfile={handleTopAction}
        />
        <main className="student-main-content">
          {coursesError && (
            <p className="course-error" role="alert">
              {coursesError}
            </p>
          )}
          {coursesLoading && activeView !== "courses" && (
            <p className="course-loading" role="status">
              Loading your courses...
            </p>
          )}
          {pageContent}
        </main>
      </div>
      <div className={`toast${toast ? " show" : ""}`} role="status">
        {toast}
      </div>
    </div>
  );
}

export default StudentDashboard;
