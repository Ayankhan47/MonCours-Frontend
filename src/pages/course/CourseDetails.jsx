import { useContext, useEffect, useRef, useState } from "react";
import {
  Link,
  useNavigate,
  useSearchParams,
} from "react-router-dom";
import {
  enrollInCourse,
  getCourseById,
  getCourseLectures,
  getEnrolledCourses,
  groupLecturesByModule,
  unenrollFromCourse,
} from "../../services/courseService.js";
import {
  getCourseAssignments,
  submitCourseAssignment,
} from "../../services/assignmentService.js";
import { AuthContext } from "../../context/AuthContext.jsx";
import "./CourseDetails.css";

function CourseAssignmentCard({
  assignment,
  courseId,
  isLearner,
  isCourseOwner,
  onSubmissionSaved,
}) {
  const [content, setContent] = useState(
    assignment.submission?.content || "",
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const submission = assignment.submission;
  const isGraded =
    submission?.grade !== null && submission?.grade !== undefined;

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError("");

    try {
      const result = await submitCourseAssignment(
        courseId,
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
    <article className="course-assignment-card">
      <div className="course-assignment-heading">
        <div>
          <h3>{assignment.title}</h3>
          <span>
            {assignment.points} points ·{" "}
            {assignment.dueAt
              ? `Due ${new Date(assignment.dueAt).toLocaleString()}`
              : "No due date"}
          </span>
        </div>
        <span
          className={`course-assignment-status${isGraded ? " graded" : ""}`}
        >
          {isGraded
            ? "Graded"
            : submission?.late
              ? "Submitted late"
              : submission
                ? "Submitted"
                : "Not submitted"}
        </span>
      </div>
      <p>{assignment.description}</p>
      {assignment.isPastDue && !submission && isLearner && (
        <p className="course-assignment-late-note">
          Past due · late submissions accepted
        </p>
      )}
      {submission && (
        <div className="course-assignment-review">
          {isGraded && (
            <strong>
              Score: {submission.grade} / {assignment.points}
            </strong>
          )}
          {submission.feedback && (
            <p>Instructor feedback: {submission.feedback}</p>
          )}
        </div>
      )}
      {isLearner ? (
        <form className="course-assignment-form" onSubmit={handleSubmit}>
          <label htmlFor={`course-assignment-${assignment._id}`}>
            Your text submission
          </label>
          <textarea
            id={`course-assignment-${assignment._id}`}
            value={content}
            onChange={(event) => setContent(event.target.value)}
            maxLength={10000}
            rows={4}
            required
            disabled={isGraded || saving}
            placeholder="Write your answer or describe your work..."
          />
          {error && (
            <p className="course-inline-error" role="alert">
              {error}
            </p>
          )}
          {!isGraded && (
            <button
              type="submit"
              className="primary-btn"
              disabled={saving}
            >
              {saving
                ? "Submitting..."
                : submission
                  ? "Update submission"
                  : "Submit assignment"}
            </button>
          )}
        </form>
      ) : isCourseOwner ? (
        <span className="course-assignment-submission-count">
          {assignment.submissionCount || 0} submissions
        </span>
      ) : (
        <span className="course-assignment-submission-count">
          Submit assignments from a student account.
        </span>
      )}
    </article>
  );
}

function CourseDetails() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useContext(AuthContext);
  const courseId = searchParams.get("id") || "";
  const [course, setCourse] = useState(null);
  const [lectures, setLectures] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [assignmentsError, setAssignmentsError] = useState("");
  const [loadedAssignmentsKey, setLoadedAssignmentsKey] = useState("");
  const [completedLectureIds, setCompletedLectureIds] = useState([]);
  const [isEnrolled, setIsEnrolled] = useState(false);
  const [loading, setLoading] = useState(true);
  const [isEnrolling, setIsEnrolling] = useState(false);
  const [isUnenrolling, setIsUnenrolling] = useState(false);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");
  const [openModules, setOpenModules] = useState(() => new Set([0]));
  const toastTimer = useRef(null);

  useEffect(() => {
    let active = true;

    const loadCourse = async () => {
      try {
        const [selectedCourse, enrollments] = await Promise.all([
          getCourseById(courseId),
          getEnrolledCourses(),
        ]);

        if (!selectedCourse) {
          if (active) {
            setError("Course not found.");
          }
          return;
        }

        const enrollment = enrollments.find(
          (item) => item.courseId?._id === courseId,
        );
        const enrolled = Boolean(enrollment);
        const courseLectures = enrolled
          ? await getCourseLectures(courseId)
          : [];

        if (active) {
          setCourse(selectedCourse);
          setIsEnrolled(enrolled);
          setLectures(courseLectures);
          setCompletedLectureIds(
            (enrollment?.completedLectureIds || []).map(String),
          );
        }
      } catch (loadError) {
        if (active) {
          setError(
            loadError.response?.data?.message ||
              loadError.message ||
              "Unable to load this course.",
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    loadCourse();

    return () => {
      active = false;
    };
  }, [courseId]);

  useEffect(() => {
    document.title = course ? `${course.title} | MonCourse` : "MonCourse";

    return () => {
      window.clearTimeout(toastTimer.current);
      document.title = "MonCourse | Learn Today. Lead Tomorrow.";
    };
  }, [course]);

  const totalLessons = lectures.length;
  const completedLectureIdSet = new Set(completedLectureIds);
  const completedLessons = lectures.filter((lecture) =>
    completedLectureIdSet.has(String(lecture._id)),
  ).length;
  const progress = totalLessons
    ? Math.round((completedLessons / totalLessons) * 100)
    : 0;
  const courseModules = groupLecturesByModule(lectures);
  const progressMessage =
    progress === 100 && totalLessons > 0
      ? "Amazing work! You have completed this course."
      : progress >= 50
        ? "You're doing great! Keep up the momentum."
        : "Every lesson brings you closer to your goal.";
  const courseOwnerId =
    typeof course?.createdBy === "object"
      ? course.createdBy?._id
      : course?.createdBy;
  const isCourseOwner =
    Boolean(user?.id) && String(courseOwnerId) === String(user.id);
  const canAccessAssignments = isEnrolled || isCourseOwner;
  const canSubmitAssignments = isEnrolled && user?.role === "student";
  const assignmentsKey = `${courseId}:${isEnrolled}:${isCourseOwner}`;
  const assignmentsLoading =
    canAccessAssignments && loadedAssignmentsKey !== assignmentsKey;
  const assignmentCountLabel = assignmentsLoading
    ? "Loading"
    : canAccessAssignments
      ? `${assignments.length} Assignments`
      : "Enrolled learners";

  useEffect(() => {
    if (
      !course ||
      String(course._id) !== courseId ||
      !canAccessAssignments
    ) {
      return;
    }

    let active = true;
    getCourseAssignments(courseId)
      .then((result) => {
        if (active) {
          setAssignments(result);
          setAssignmentsError("");
          setLoadedAssignmentsKey(assignmentsKey);
        }
      })
      .catch((loadError) => {
        if (active) {
          setAssignmentsError(
            loadError.response?.data?.message ||
              loadError.message ||
              "Unable to load course assignments.",
          );
          setLoadedAssignmentsKey(assignmentsKey);
        }
      });

    return () => {
      active = false;
    };
  }, [course, courseId, canAccessAssignments, assignmentsKey]);

  const showToast = (message) => {
    setToast(message);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(""), 3000);
  };

  const openLesson = (lessonIndex = 0) => {
    navigate(`/lesson-player?course=${courseId}&lesson=${lessonIndex}`);
  };

  const handleEnroll = async () => {
    setIsEnrolling(true);
    setError("");

    try {
      const result = await enrollInCourse(courseId);
      setIsEnrolled(true);
      setLectures(await getCourseLectures(courseId));
      setCompletedLectureIds([]);
      showToast(result.message || "Enrolled successfully.");
    } catch (enrollError) {
      setError(
        enrollError.response?.data?.message ||
          enrollError.message ||
          "Unable to enroll in this course.",
      );
    } finally {
      setIsEnrolling(false);
    }
  };

  const handleUnenroll = async () => {
    setIsUnenrolling(true);
    setError("");

    try {
      const result = await unenrollFromCourse(courseId);
      setIsEnrolled(false);
      setLectures([]);
      setCompletedLectureIds([]);
      showToast(result.message || "You have been unenrolled.");
    } catch (unenrollError) {
      setError(
        unenrollError.response?.data?.message ||
          unenrollError.message ||
          "Unable to unenroll from this course.",
      );
    } finally {
      setIsUnenrolling(false);
    }
  };

  const handleAssignmentSubmissionSaved = (assignmentId, submission) => {
    setAssignments((current) =>
      current.map((assignment) =>
        assignment._id === assignmentId
          ? { ...assignment, submission }
          : assignment,
      ),
    );
    showToast("Assignment submitted successfully.");
  };

  if (loading) {
    return (
      <main className="course-page">
        <p className="course-state" role="status">
          Loading course...
        </p>
      </main>
    );
  }

  if (!course) {
    return (
      <main className="course-page">
        <p className="course-state course-state-error" role="alert">
          {error || "Course not found."}
        </p>
        <Link to="/student" className="back-link">
          ← Back to Dashboard
        </Link>
      </main>
    );
  }

  const setModuleOpen = (moduleIndex, isOpen) => {
    setOpenModules((current) => {
      const next = new Set(current);
      if (isOpen) {
        next.add(moduleIndex);
      } else {
        next.delete(moduleIndex);
      }
      return next;
    });
  };

  return (
    <div className="course-page">
      <header className="course-topbar">
        <Link to="/student" className="course-brand">
          <span className="course-brand-icon">M</span>
          MonCourse<span className="gold">.</span>
        </Link>
        <div className="course-topbar-right">
          <span className="student-badge">✦ STUDENT LEARNING SPACE</span>
          <Link to="/student" className="back-link">
            ← Back to Dashboard
          </Link>
        </div>
      </header>

      <main className="course-container">
        <nav className="breadcrumb" aria-label="Breadcrumb">
          <Link to="/student">Dashboard</Link>
          <span>/</span>
          <Link to="/student">My Courses</Link>
          <span>/</span>
          <strong>{course.title}</strong>
        </nav>

        <section className="course-hero">
          <div className="hero-content">
            <span className="category">{course.category}</span>
            <h1>{course.title}</h1>
            <p>{course.description}</p>
            <div className="course-meta">
              <span>👨‍🏫 {course.createdBy?.name || "MonCourse Instructor"}</span>
              <span>⏱ {totalLessons} Lessons</span>
              <span>
                {Number(course.price) === 0 ? "Free" : `₹${course.price}`}
              </span>
            </div>
            <div className="hero-actions">
              {isEnrolled ? (
                <>
                  <button
                    type="button"
                    className="primary-btn"
                    disabled={!totalLessons}
                    onClick={() => openLesson()}
                  >
                    ▶ Continue Learning
                  </button>
                  <button
                    type="button"
                    className="secondary-btn"
                    disabled={isUnenrolling}
                    onClick={handleUnenroll}
                  >
                    {isUnenrolling ? "Unenrolling..." : "Unenroll"}
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  className="primary-btn"
                  disabled={isEnrolling}
                  onClick={handleEnroll}
                >
                  {isEnrolling ? "Enrolling..." : "Enroll in Course"}
                </button>
              )}
              <a href="#curriculumSection" className="secondary-btn">
                Explore Curriculum ↓
              </a>
              <a href="#assignmentsSection" className="secondary-btn">
                View Assignments ↓
              </a>
            </div>
            {error && (
              <p className="course-inline-error" role="alert">
                {error}
              </p>
            )}
          </div>

          <div className="hero-art" aria-hidden="true">
            <div className="art-circle outer-circle" />
            <div className="art-circle inner-circle" />
            <div className="floating-icon icon-one">💻</div>
            <div className="floating-icon icon-two">📚</div>
            <div className="floating-icon icon-three">✦</div>
            <div className="hero-center">
              <span>LEARN</span>
              <strong>GROW</strong>
              <span>ACHIEVE</span>
            </div>
          </div>
        </section>

        <div className="content-grid">
          <div className="main-column">
            <section className="panel about-panel">
              <div className="section-heading">
                <div>
                  <span className="eyebrow">COURSE OVERVIEW</span>
                  <h2>About This Course</h2>
                </div>
                <span className="section-icon" aria-hidden="true">
                  ✦
                </span>
              </div>
              <p>{course.description}</p>
              <div className="learning-highlights">
                {[
                  "Structured Lessons",
                  "Practical Learning",
                  "Self-Paced Study",
                ].map((highlight) => (
                  <div className="highlight" key={highlight}>
                    <span className="highlight-icon" aria-hidden="true">
                      ✓
                    </span>
                    <span>{highlight}</span>
                  </div>
                ))}
              </div>
            </section>

            <section
              className="panel curriculum-panel"
              id="curriculumSection"
            >
              <div className="section-heading">
                <div>
                  <span className="eyebrow">YOUR LEARNING PATH</span>
                  <h2>Course Curriculum</h2>
                </div>
                <span className="lesson-count">
                  {totalLessons} Lessons
                </span>
              </div>
              <p className="section-description">
                Follow your learning journey one lesson at a time. Expand a
                module to explore its lessons.
              </p>
              {!isEnrolled ? (
                <p className="course-state">
                  Enroll in this course to access its lectures.
                </p>
              ) : lectures.length ? (
                courseModules.map((module, moduleIndex) => (
                  <details
                    className="module"
                    key={module.title}
                    open={openModules.has(moduleIndex)}
                    onToggle={(event) =>
                      setModuleOpen(moduleIndex, event.currentTarget.open)
                    }
                  >
                    <summary className="module-header">{module.title}</summary>
                    {module.lessons.map((lecture) => (
                      <div className="lesson" key={lecture._id}>
                        <span className="lesson-title">
                          {lecture.lessonIndex + 1}. {lecture.title}
                        </span>
                        <button
                          type="button"
                          onClick={() => openLesson(lecture.lessonIndex)}
                        >
                          View Lesson
                        </button>
                      </div>
                    ))}
                  </details>
                ))
              ) : (
                <p className="course-state">
                  This course does not have any lectures yet.
                </p>
              )}
            </section>

            <section
              className="panel course-assignments-panel"
              id="assignmentsSection"
              aria-labelledby="course-assignments-heading"
            >
              <div className="section-heading">
                <div>
                  <span className="eyebrow">PRACTICE & SUBMIT</span>
                  <h2 id="course-assignments-heading">Course Assignments</h2>
                </div>
                <span className="lesson-count">
                  {assignmentCountLabel}
                </span>
              </div>
              {!canAccessAssignments ? (
                <p className="section-description">
                  Enroll in this course to view and submit assignments.
                </p>
              ) : assignmentsLoading ? (
                <p className="course-state" role="status">
                  Loading course assignments...
                </p>
              ) : assignmentsError ? (
                <p className="course-inline-error" role="alert">
                  {assignmentsError}
                </p>
              ) : assignments.length ? (
                <div className="course-assignment-list">
                  {assignments.map((assignment) => (
                    <CourseAssignmentCard
                      assignment={assignment}
                      courseId={courseId}
                      isLearner={canSubmitAssignments}
                      isCourseOwner={isCourseOwner}
                      key={assignment._id}
                      onSubmissionSaved={handleAssignmentSubmissionSaved}
                    />
                  ))}
                </div>
              ) : (
                <p className="course-state">
                  No assignments have been posted for this course yet.
                </p>
              )}
            </section>

            <section className="panel resources-panel" id="resourcesSection">
              <div className="section-heading">
                <div>
                  <span className="eyebrow">EXTRA LEARNING</span>
                  <h2>Learning Resources</h2>
                </div>
              </div>
              <div className="resource-grid">
                {[
                  {
                    icon: "📖",
                    title: "Study Notes",
                    description:
                      "Review important concepts and explanations.",
                  },
                  {
                    icon: "📝",
                    title: "Practice Exercises",
                    description: "Strengthen your knowledge with practice.",
                  },
                  {
                    icon: "🏆",
                    title: "Course Quiz",
                    description: "Test what you have learned so far.",
                  },
                ].map((resource) => (
                  <article className="resource-card" key={resource.title}>
                    <div className="resource-icon" aria-hidden="true">
                      {resource.icon}
                    </div>
                    <h3>{resource.title}</h3>
                    <p>{resource.description}</p>
                    <button
                      type="button"
                      className="resource-btn"
                      onClick={() =>
                        showToast(`${resource.title} will be available soon.`)
                      }
                    >
                      Explore →
                    </button>
                  </article>
                ))}
              </div>
            </section>
          </div>

          <aside className="side-column" aria-label="Course information">
            <section className="panel progress-panel">
              <span className="eyebrow">YOUR JOURNEY</span>
              <h2>Course Progress</h2>
              <div
                className="progress-circle"
                style={{
                  background: `conic-gradient(var(--gold) 0 ${progress}%, #f0eadb ${progress}% 100%)`,
                }}
                role="img"
                aria-label={`${progress}% of this course completed`}
              >
                <div className="circle-inner">
                  <strong>{progress}%</strong>
                  <small>Completed</small>
                </div>
              </div>
              <p>{progressMessage}</p>
              <div
                className="progress-track"
                role="progressbar"
                aria-label="Course progress"
                aria-valuemin="0"
                aria-valuemax="100"
                aria-valuenow={progress}
              >
                <div className="progress-fill" style={{ width: `${progress}%` }} />
              </div>
              <div className="progress-stats">
                <div>
                  <strong>{completedLessons}</strong>
                  <span>Completed</span>
                </div>
                <div>
                  <strong>{totalLessons}</strong>
                  <span>Total Lessons</span>
                </div>
              </div>
            </section>

            <section className="panel motivation-panel">
              <div className="motivation-icon" aria-hidden="true">
                ✨
              </div>
              <span className="eyebrow">DAILY MOTIVATION</span>
              <h3>Small steps lead to big achievements.</h3>
              <p>
                Dedicate a little time every day to learning. Your future self
                will thank you!
              </p>
              <div className="motivation-footer">KEEP GROWING ✦</div>
            </section>

            <section className="panel quick-actions">
              <span className="eyebrow">QUICK ACCESS</span>
              <h3>Learning Shortcuts</h3>
              <Link to="/student">
                🏠 Student Dashboard <span>→</span>
              </Link>
              <a href="#curriculumSection">
                📚 Course Curriculum <span>→</span>
              </a>
              <a href="#resourcesSection">
                📝 Learning Resources <span>→</span>
              </a>
              <a href="#assignmentsSection">
                ✎ Course Assignments <span>→</span>
              </a>
            </section>
          </aside>
        </div>
      </main>

      <div className={`toast${toast ? " show" : ""}`} role="status" aria-live="polite">
        {toast}
      </div>
    </div>
  );
}

export default CourseDetails;
