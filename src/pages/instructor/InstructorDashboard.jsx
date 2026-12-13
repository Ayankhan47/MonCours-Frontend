import { useCallback, useContext, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { AuthContext } from "../../context/AuthContext.jsx";
import LogoutButton from "../../components/LogoutButton.jsx";
import ProfilePhoto from "../../components/ProfilePhoto.jsx";
import {
  createCourse,
  createLecture,
  deleteCourse,
  deleteLecture,
  enrollInCourse,
  getCourseLectures,
  getCourses,
  getEnrolledCourses,
  updateCourse,
  updateLecture,
} from "../../services/courseService.js";
import {
  createCourseAssignment,
  getAssignmentSubmissions,
  getCourseAssignments,
  reviewAssignmentSubmission,
} from "../../services/assignmentService.js";
import "./InstructorDashboard.css";

const emptyCourse = {
  title: "",
  description: "",
  category: "",
  price: 0,
  thumbnail: "",
};

const emptyLecture = {
  title: "",
  moduleTitle: "Course Lectures",
  description: "",
  videoURL: "",
};

const getErrorMessage = (error) =>
  error.response?.data?.message || error.message || "The request failed.";

function CourseArtwork({ course }) {
  return (
    <div className="instructor-course-art">
      {course.thumbnail ? (
        <img src={course.thumbnail} alt="" />
      ) : (
        <span aria-hidden="true">▤</span>
      )}
      <small>{course.category || "COURSE"}</small>
    </div>
  );
}

function TeachingCourseCard({ course, onManage }) {
  return (
    <article className="instructor-course-card">
      <CourseArtwork course={course} />
      <div className="instructor-course-card-body">
        <h3>{course.title}</h3>
        <p>{course.description || "No course description added yet."}</p>
        <div className="instructor-course-metrics">
          <span>
            <strong>{course.lessonCount || 0}</strong> Lessons
          </span>
          <span>
            <strong>{course.studentCount || 0}</strong> Students
          </span>
          <span>
            <strong>
              {Number(course.price) === 0 ? "Free" : `₹${course.price}`}
            </strong>
          </span>
        </div>
        <button type="button" className="instructor-card-link" onClick={onManage}>
          Manage course <span aria-hidden="true">→</span>
        </button>
      </div>
    </article>
  );
}

function LearnerCourseCard({ course }) {
  return (
    <article className="instructor-course-card">
      <CourseArtwork course={course} />
      <div className="instructor-course-card-body">
        <h3>{course.title}</h3>
        <p>
          {course.createdBy?.name
            ? `By ${course.createdBy.name}`
            : course.category || "Enrolled course"}
        </p>
        <div className="instructor-course-metrics">
          <span>{course.category || "Course"}</span>
          <span>
            {course.enrolledAt
              ? `Enrolled ${new Date(course.enrolledAt).toLocaleDateString()}`
              : "Enrolled"}
          </span>
        </div>
        <div className="instructor-learning-progress">
          <div>
            <span>Course progress</span>
            <strong>{course.progress}%</strong>
          </div>
          <div
            className="instructor-progress-track"
            role="progressbar"
            aria-label={`${course.title} progress`}
            aria-valuemin="0"
            aria-valuemax="100"
            aria-valuenow={course.progress}
          >
            <span style={{ width: `${course.progress}%` }} />
          </div>
          <small>
            {course.completedLessons} of {course.lessonCount} lessons completed
          </small>
        </div>
        <Link
          className="instructor-card-link"
          to={`/course-details?id=${course._id}`}
        >
          Continue learning <span aria-hidden="true">→</span>
        </Link>
      </div>
    </article>
  );
}

function SubmissionReviewForm({ courseId, assignment, submission, onReviewed }) {
  const [grade, setGrade] = useState(
    submission.grade === null ? "" : String(submission.grade),
  );
  const [feedback, setFeedback] = useState(submission.feedback || "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const handleReview = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      const result = await reviewAssignmentSubmission(
        courseId,
        assignment._id,
        submission._id,
        { grade: Number(grade), feedback },
      );
      onReviewed(result.data);
    } catch (reviewError) {
      setError(getErrorMessage(reviewError));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form className="assignment-review-form" onSubmit={handleReview}>
      <div className="assignment-submission-copy">
        <strong>{submission.studentId?.name || "Student"}</strong>
        <span>{submission.studentId?.email}</span>
        <p>{submission.content}</p>
        <small>
          Submitted {new Date(submission.submittedAt).toLocaleString()}
          {submission.late ? " · Late" : ""}
        </small>
      </div>
      <label>
        Score (out of {assignment.points})
        <input
          type="number"
          min="0"
          max={assignment.points}
          step="any"
          required
          value={grade}
          onChange={(event) => setGrade(event.target.value)}
        />
      </label>
      <label>
        Feedback
        <textarea
          rows={2}
          maxLength={5000}
          value={feedback}
          onChange={(event) => setFeedback(event.target.value)}
        />
      </label>
      {error && <p className="assignment-manager-error" role="alert">{error}</p>}
      <button type="submit" disabled={saving}>
        {saving ? "Saving..." : submission.gradedAt ? "Update review" : "Save review"}
      </button>
    </form>
  );
}

function CourseAssignmentsManager({ course }) {
  const [assignments, setAssignments] = useState([]);
  const [submissionsByAssignment, setSubmissionsByAssignment] = useState({});
  const [submissionErrors, setSubmissionErrors] = useState({});
  const [openAssignmentId, setOpenAssignmentId] = useState("");
  const [form, setForm] = useState({
    title: "",
    description: "",
    dueAt: "",
    points: "100",
  });
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [reviewLoadingId, setReviewLoadingId] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;
    getCourseAssignments(course._id)
      .then((result) => {
        if (active) {
          setAssignments(result);
          setError("");
        }
      })
      .catch((loadError) => {
        if (active) setError(getErrorMessage(loadError));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [course._id]);

  const handleCreate = async (event) => {
    event.preventDefault();
    setProcessing(true);
    setError("");
    setNotice("");
    try {
      const dueAt = form.dueAt
        ? new Date(form.dueAt).toISOString()
        : null;
      const result = await createCourseAssignment(course._id, {
        ...form,
        dueAt,
        points: Number(form.points),
      });
      setNotice(result.message || "Assignment created successfully.");
      setForm({ title: "", description: "", dueAt: "", points: "100" });
      setAssignments(await getCourseAssignments(course._id));
    } catch (createError) {
      setError(getErrorMessage(createError));
    } finally {
      setProcessing(false);
    }
  };

  const toggleSubmissions = async (assignment) => {
    if (openAssignmentId === assignment._id) {
      setOpenAssignmentId("");
      return;
    }

    setOpenAssignmentId(assignment._id);
    setReviewLoadingId(assignment._id);
    setSubmissionErrors((current) => ({
      ...current,
      [assignment._id]: "",
    }));
    setError("");
    try {
      const submissions = await getAssignmentSubmissions(
        course._id,
        assignment._id,
      );
      setSubmissionsByAssignment((current) => ({
        ...current,
        [assignment._id]: submissions,
      }));
    } catch (loadError) {
      setSubmissionErrors((current) => ({
        ...current,
        [assignment._id]: getErrorMessage(loadError),
      }));
    } finally {
      setReviewLoadingId("");
    }
  };

  const updateSubmission = (assignmentId, submission) => {
    setSubmissionsByAssignment((current) => ({
      ...current,
      [assignmentId]: (current[assignmentId] || []).map((item) =>
        item._id === submission._id
          ? { ...item, ...submission, studentId: item.studentId }
          : item,
      ),
    }));
  };

  return (
    <section className="course-assignment-manager">
      <div className="course-assignment-heading">
        <div>
          <span className="instructor-eyebrow">ASSESSMENT</span>
          <h3>Assignments</h3>
          <p>Create course work and review learner submissions.</p>
        </div>
        <span className="instructor-result-count">{assignments.length} assignments</span>
      </div>
      {notice && <p className="instructor-notice" role="status">{notice}</p>}
      {error && <p className="assignment-manager-error" role="alert">{error}</p>}

      <form className="course-assignment-form" onSubmit={handleCreate}>
        <label>
          Assignment title
          <input
            required
            maxLength={140}
            value={form.title}
            onChange={(event) => setForm({ ...form, title: event.target.value })}
          />
        </label>
        <label>
          Points
          <input
            required
            type="number"
            min="0"
            value={form.points}
            onChange={(event) => setForm({ ...form, points: event.target.value })}
          />
        </label>
        <label className="assignment-form-wide">
          Instructions
          <textarea
            required
            rows={3}
            maxLength={5000}
            value={form.description}
            onChange={(event) =>
              setForm({ ...form, description: event.target.value })
            }
          />
        </label>
        <label>
          Due date (optional)
          <input
            type="datetime-local"
            value={form.dueAt}
            onChange={(event) => setForm({ ...form, dueAt: event.target.value })}
          />
        </label>
        <button type="submit" disabled={processing}>
          {processing ? "Creating..." : "Create assignment"}
        </button>
      </form>

      {loading ? (
        <p className="instructor-state" role="status">Loading assignments...</p>
      ) : assignments.length ? (
        <div className="course-assignment-list">
          {assignments.map((assignment) => (
            <article className="course-assignment-item" key={assignment._id}>
              <div className="course-assignment-item-header">
                <div>
                  <h4>{assignment.title}</h4>
                  <p>
                    {assignment.points} points ·{" "}
                    {assignment.dueAt
                      ? `Due ${new Date(assignment.dueAt).toLocaleString()}`
                      : "No due date"}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => toggleSubmissions(assignment)}
                  disabled={Boolean(reviewLoadingId)}
                >
                  {openAssignmentId === assignment._id
                    ? "Hide submissions"
                    : `Review submissions (${assignment.submissionCount || 0})`}
                </button>
              </div>
              {openAssignmentId === assignment._id && (
                <div className="course-submissions">
                  {reviewLoadingId === assignment._id ? (
                    <p role="status">Loading submissions...</p>
                  ) : submissionErrors[assignment._id] ? (
                    <p role="alert">{submissionErrors[assignment._id]}</p>
                  ) : submissionsByAssignment[assignment._id]?.length ? (
                    submissionsByAssignment[assignment._id].map((submission) => (
                      <SubmissionReviewForm
                        key={submission._id}
                        courseId={course._id}
                        assignment={assignment}
                        submission={submission}
                        onReviewed={(updated) =>
                          updateSubmission(assignment._id, updated)
                        }
                      />
                    ))
                  ) : (
                    <p>No learner submissions yet.</p>
                  )}
                </div>
              )}
            </article>
          ))}
        </div>
      ) : error ? null : (
        <p className="instructor-empty">No assignments have been created for this course yet.</p>
      )}
    </section>
  );
}

function InstructorAssignmentsView({ courses }) {
  const [assignments, setAssignments] = useState([]);
  const [submissionsByAssignment, setSubmissionsByAssignment] = useState({});
  const [submissionErrors, setSubmissionErrors] = useState({});
  const [openAssignmentId, setOpenAssignmentId] = useState("");
  const [reviewLoadingId, setReviewLoadingId] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all(
      courses.map(async (course) => {
        const courseAssignments = await getCourseAssignments(course._id);
        return courseAssignments.map((assignment) => ({
          ...assignment,
          courseId: course._id,
          courseTitle: course.title,
        }));
      }),
    )
      .then((results) => {
        if (active) {
          setAssignments(
            results
              .flat()
              .sort(
                (first, second) =>
                  new Date(second.createdAt).getTime() -
                  new Date(first.createdAt).getTime(),
              ),
          );
        }
      })
      .catch((loadError) => {
        if (active) setError(getErrorMessage(loadError));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [courses]);

  const toggleSubmissions = async (assignment) => {
    if (openAssignmentId === assignment._id) {
      setOpenAssignmentId("");
      return;
    }

    setOpenAssignmentId(assignment._id);
    setReviewLoadingId(assignment._id);
    setSubmissionErrors((current) => ({
      ...current,
      [assignment._id]: "",
    }));
    try {
      const submissions = await getAssignmentSubmissions(
        assignment.courseId,
        assignment._id,
      );
      setSubmissionsByAssignment((current) => ({
        ...current,
        [assignment._id]: submissions,
      }));
    } catch (loadError) {
      setSubmissionErrors((current) => ({
        ...current,
        [assignment._id]: getErrorMessage(loadError),
      }));
    } finally {
      setReviewLoadingId("");
    }
  };

  const updateSubmission = (assignmentId, submission) => {
    setSubmissionsByAssignment((current) => ({
      ...current,
      [assignmentId]: (current[assignmentId] || []).map((item) =>
        item._id === submission._id
          ? { ...item, ...submission, studentId: item.studentId }
          : item,
      ),
    }));
  };

  const searchTerm = search.trim().toLowerCase();
  const visibleAssignments = assignments.filter((assignment) =>
    [assignment.title, assignment.description, assignment.courseTitle]
      .filter(Boolean)
      .some((value) => value.toLowerCase().includes(searchTerm)),
  );

  return (
    <section className="instructor-section">
      <div className="instructor-section-heading assignment-center-heading">
        <div>
          <span className="instructor-eyebrow">ASSESSMENT WORKSPACE</span>
          <h2>All assignments</h2>
          <p>Review and grade submissions across your teaching courses.</p>
        </div>
        <input
          type="search"
          aria-label="Search assignments"
          placeholder="Search assignments or courses"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
      </div>

      {error && <p className="instructor-error" role="alert">{error}</p>}
      {loading ? (
        <p className="instructor-state" role="status">Loading assignments...</p>
      ) : visibleAssignments.length ? (
        <div className="course-assignment-list">
          {visibleAssignments.map((assignment) => (
            <article className="course-assignment-item" key={assignment._id}>
              <div className="course-assignment-item-header">
                <div>
                  <span className="assignment-center-course">
                    {assignment.courseTitle}
                  </span>
                  <h4>{assignment.title}</h4>
                  <p>
                    {assignment.points} points ·{" "}
                    {assignment.dueAt
                      ? `Due ${new Date(assignment.dueAt).toLocaleString()}`
                      : "No due date"}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => toggleSubmissions(assignment)}
                  disabled={Boolean(reviewLoadingId)}
                >
                  {openAssignmentId === assignment._id
                    ? "Hide submissions"
                    : `Review submissions (${assignment.submissionCount || 0})`}
                </button>
              </div>
              <p className="assignment-center-description">
                {assignment.description}
              </p>
              {openAssignmentId === assignment._id && (
                <div className="course-submissions">
                  {reviewLoadingId === assignment._id ? (
                    <p role="status">Loading submissions...</p>
                  ) : submissionErrors[assignment._id] ? (
                    <p role="alert">{submissionErrors[assignment._id]}</p>
                  ) : submissionsByAssignment[assignment._id]?.length ? (
                    submissionsByAssignment[assignment._id].map((submission) => (
                      <SubmissionReviewForm
                        key={submission._id}
                        courseId={assignment.courseId}
                        assignment={assignment}
                        submission={submission}
                        onReviewed={(updated) =>
                          updateSubmission(assignment._id, updated)
                        }
                      />
                    ))
                  ) : (
                    <p>No learner submissions yet.</p>
                  )}
                </div>
              )}
            </article>
          ))}
        </div>
      ) : error ? null : (
        <p className="instructor-empty">
          {searchTerm
            ? "No assignments match your search."
            : "No assignments have been created for your courses yet."}
        </p>
      )}
      {!loading && assignments.length > 0 && (
        <p className="assignment-center-hint">
          Create or edit course content in Courses I Teach → Manage Content.
        </p>
      )}
    </section>
  );
}

function AvailableCourseCard({ course, isEnrolling, onEnroll }) {
  const isPaid = Number(course.price) > 0;

  return (
    <article className="instructor-course-card">
      <CourseArtwork course={course} />
      <div className="instructor-course-card-body">
        <h3>{course.title}</h3>
        <p>{course.description || "Explore the lessons in this course."}</p>
        <div className="instructor-course-metrics">
          <span>
            <strong>{course.lessonCount || 0}</strong> Lessons
          </span>
          <span>
            <strong>{course.studentCount || 0}</strong> Students
          </span>
          <span>
            <strong>{isPaid ? `₹${course.price}` : "Free"}</strong>
          </span>
        </div>
        <button
          type="button"
          className="instructor-card-link"
          disabled={isEnrolling}
          onClick={onEnroll}
        >
          {isEnrolling ? "Enrolling..." : "Enroll in course"}
        </button>
      </div>
    </article>
  );
}

const viewTitles = {
  overview: "Overview",
  courses: "Courses I Teach",
  assignments: "Assignments",
  create: "Create Course",
  learning: "My Learning",
  available: "Explore Courses",
};

const InstructorDashboard = () => {
  const { user } = useContext(AuthContext);
  const [activeView, setActiveView] = useState("overview");
  const [searchTerm, setSearchTerm] = useState("");
  const [courses, setCourses] = useState([]);
  const [learnerCourses, setLearnerCourses] = useState([]);
  const [availableCourses, setAvailableCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [courseForm, setCourseForm] = useState(emptyCourse);
  const [editingCourseId, setEditingCourseId] = useState("");
  const [lectureForms, setLectureForms] = useState({});
  const [lectures, setLectures] = useState({});
  const [openCourseId, setOpenCourseId] = useState("");
  const [processingId, setProcessingId] = useState("");

  const fetchDashboardData = useCallback(async () => {
    if (!user?.id) {
      return { courses: [], learnerCourses: [], availableCourses: [] };
    }

    const [allCourses, enrollments] = await Promise.all([
      getCourses(),
      getEnrolledCourses(),
    ]);
    const ownedCourses = allCourses.filter((course) => {
      const ownerId =
        typeof course.createdBy === "object"
          ? course.createdBy?._id
          : course.createdBy;
      return ownerId === user.id;
    });
    const enrolledCourseIds = new Set(
      enrollments
        .map((enrollment) => enrollment.courseId?._id)
        .filter(Boolean)
        .map(String),
    );
    const ownedCourseIds = new Set(ownedCourses.map((course) => String(course._id)));

    return {
      courses: ownedCourses,
      learnerCourses: enrollments
        .filter((enrollment) => enrollment.courseId)
        .map((enrollment) => {
          const courseId = String(enrollment.courseId._id);
          const courseMetrics = allCourses.find(
            (course) => String(course._id) === courseId,
          );
          const completedLessons = (enrollment.completedLectureIds || []).length;
          const lessonCount = Number(courseMetrics?.lessonCount) || 0;
          return {
            ...enrollment.courseId,
            lessonCount,
            completedLessons,
            progress: lessonCount
              ? Math.round(
                  (Math.min(completedLessons, lessonCount) / lessonCount) * 100,
                )
              : 0,
            enrolledAt: enrollment.enrolledAt,
          };
        }),
      availableCourses: allCourses.filter(
        (course) =>
          !enrolledCourseIds.has(String(course._id)) &&
          !ownedCourseIds.has(String(course._id)),
      ),
    };
  }, [user]);

  const loadCourses = useCallback(async () => {
    try {
      const data = await fetchDashboardData();
      setError("");
      setCourses(data.courses);
      setLearnerCourses(data.learnerCourses);
      setAvailableCourses(data.availableCourses);
    } catch (loadError) {
      setError(getErrorMessage(loadError));
    } finally {
      setLoading(false);
    }
  }, [fetchDashboardData]);

  useEffect(() => {
    let active = true;

    fetchDashboardData()
      .then((data) => {
        if (active) {
          setCourses(data.courses);
          setLearnerCourses(data.learnerCourses);
          setAvailableCourses(data.availableCourses);
          setError("");
        }
      })
      .catch((loadError) => {
        if (active) {
          setError(getErrorMessage(loadError));
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [fetchDashboardData]);

  const openCourseEditor = (course = null) => {
    setEditingCourseId(course?._id || "");
    setCourseForm(
      course
        ? {
            title: course.title || "",
            description: course.description || "",
            category: course.category || "",
            price: course.price ?? 0,
            thumbnail: course.thumbnail || "",
          }
        : emptyCourse,
    );
    setActiveView("create");
  };

  const closeCourseEditor = () => {
    setEditingCourseId("");
    setCourseForm(emptyCourse);
    setActiveView("courses");
  };

  const handleCourseSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setNotice("");
    setProcessingId(editingCourseId || "new-course");
    try {
      if (editingCourseId) {
        await updateCourse(editingCourseId, {
          ...courseForm,
          price: Number(courseForm.price),
        });
        setNotice("Course updated successfully.");
      } else {
        await createCourse({
          ...courseForm,
          price: Number(courseForm.price),
        });
        setNotice("Course created successfully.");
      }
      setEditingCourseId("");
      setCourseForm(emptyCourse);
      setActiveView("courses");
      await loadCourses();
    } catch (submitError) {
      setError(getErrorMessage(submitError));
    } finally {
      setProcessingId("");
    }
  };

  const handleDeleteCourse = async (course) => {
    if (!window.confirm(`Delete "${course.title}" and its lectures?`)) return;
    setError("");
    setNotice("");
    setProcessingId(course._id);
    try {
      await deleteCourse(course._id);
      setNotice("Course deleted successfully.");
      await loadCourses();
    } catch (deleteError) {
      setError(getErrorMessage(deleteError));
    } finally {
      setProcessingId("");
    }
  };

  const toggleLectures = async (courseId) => {
    if (openCourseId === courseId) {
      setOpenCourseId("");
      return;
    }
    setOpenCourseId(courseId);
    setError("");
    try {
      const courseLectures = await getCourseLectures(courseId);
      setLectures((current) => ({
        ...current,
        [courseId]: courseLectures,
      }));
    } catch (loadError) {
      setError(getErrorMessage(loadError));
    }
  };

  const setLectureForm = (courseId, lectureId, field, value) => {
    const key = `${courseId}:${lectureId || "new"}`;
    const existingLecture = lectureId
      ? lectures[courseId]?.find((lecture) => lecture._id === lectureId)
      : null;
    setLectureForms((current) => ({
      ...current,
      [key]: {
        ...(current[key] || existingLecture || emptyLecture),
        [field]: value,
      },
    }));
  };

  const handleLectureSubmit = async (event, courseId, lecture = null) => {
    event.preventDefault();
    const key = `${courseId}:${lecture?._id || "new"}`;
    const lectureData = lectureForms[key] || emptyLecture;
    setError("");
    setNotice("");
    setProcessingId(lecture?._id || `${courseId}:new`);
    try {
      if (lecture) {
        await updateLecture(courseId, lecture._id, lectureData);
        setNotice("Lecture updated successfully.");
      } else {
        await createLecture(courseId, lectureData);
        setNotice("Lecture created successfully.");
      }
      setLectureForms((current) => ({ ...current, [key]: emptyLecture }));
      const updatedLectures = await getCourseLectures(courseId);
      setLectures((current) => ({
        ...current,
        [courseId]: updatedLectures,
      }));
    } catch (submitError) {
      setError(getErrorMessage(submitError));
    } finally {
      setProcessingId("");
    }
  };

  const handleDeleteLecture = async (courseId, lecture) => {
    if (!window.confirm(`Delete lecture "${lecture.title}"?`)) return;
    setError("");
    setNotice("");
    setProcessingId(lecture._id);
    try {
      await deleteLecture(courseId, lecture._id);
      setNotice("Lecture deleted successfully.");
      const updatedLectures = await getCourseLectures(courseId);
      setLectures((current) => ({
        ...current,
        [courseId]: updatedLectures,
      }));
    } catch (deleteError) {
      setError(getErrorMessage(deleteError));
    } finally {
      setProcessingId("");
    }
  };

  const handleEnrollCourse = async (course) => {
    setError("");
    setNotice("");
    setProcessingId(course._id);
    try {
      const result = await enrollInCourse(course._id);
      setNotice(result.message || "Enrolled successfully.");
      await loadCourses();
      setActiveView("learning");
    } catch (enrollError) {
      setError(getErrorMessage(enrollError));
    } finally {
      setProcessingId("");
    }
  };

  const search = searchTerm.trim().toLowerCase();
  const matchesSearch = (course) =>
    !search ||
    [course.title, course.category, course.description]
      .filter(Boolean)
      .some((value) => value.toLowerCase().includes(search));
  const visibleCourses = courses.filter(matchesSearch);
  const visibleLearnerCourses = learnerCourses.filter(matchesSearch);
  const visibleAvailableCourses = availableCourses.filter(matchesSearch);
  const totalStudents = courses.reduce(
    (total, course) => total + (Number(course.studentCount) || 0),
    0,
  );
  const totalLessons = courses.reduce(
    (total, course) => total + (Number(course.lessonCount) || 0),
    0,
  );
  const currentViewDescription = {
    overview: "A clear view of your courses, learners, and own study.",
    courses: "Create, update, and manage the courses you teach.",
    assignments: "Review and grade learner work across your courses.",
    create: "Set up a course for your learners.",
    learning: "Courses you are enrolled in as a learner.",
    available: "Browse courses you can join as a learner.",
  }[activeView];

  return (
    <div className="instructor-dashboard">
      <aside className="instructor-sidebar">
        <Link to="/instructor" className="instructor-brand">
          <span className="instructor-brand-icon">M</span>
          <span>MonCourse<span className="instructor-brand-dot">.</span></span>
        </Link>
        <p className="instructor-nav-label">YOUR WORKSPACE</p>
        <nav className="instructor-nav" aria-label="Instructor workspace">
          {[
            ["overview", "▦", "Overview"],
            ["courses", "▤", "Courses I Teach"],
            ["assignments", "✎", "Assignments"],
            ["create", "＋", "Create Course"],
            ["learning", "◷", "My Learning"],
            ["available", "⌕", "Explore Courses"],
          ].map(([view, icon, label]) => (
            <button
              type="button"
              key={view}
              className={`instructor-nav-item${activeView === view ? " active" : ""}`}
              aria-current={activeView === view ? "page" : undefined}
              onClick={() =>
                view === "create"
                  ? openCourseEditor()
                  : setActiveView(view)
              }
            >
              <span aria-hidden="true">{icon}</span>
              {label}
            </button>
          ))}
        </nav>
        <div className="instructor-sidebar-bottom">
          <div className="instructor-account">
            <ProfilePhoto
              name={user?.name || "Instructor"}
              editable
              avatarClassName="instructor-avatar"
            />
            <div>
              <strong>{user?.name || "Instructor"}</strong>
              <small>Instructor account</small>
            </div>
          </div>
          <LogoutButton className="instructor-logout">
            ↪ &nbsp; Back to Login
          </LogoutButton>
        </div>
      </aside>

      <div className="instructor-workspace">
        <header className="instructor-topbar">
          <div className="instructor-breadcrumb">
            Instructor Workspace <span>/</span>{" "}
            <strong>{viewTitles[activeView]}</strong>
          </div>
          <div className="instructor-top-actions">
            <label className="instructor-search">
              <span aria-hidden="true">⌕</span>
              <input
                type="search"
                value={searchTerm}
                onChange={(event) => setSearchTerm(event.target.value)}
                placeholder="Search your courses..."
                aria-label="Search your courses"
              />
            </label>
            <span className="instructor-top-profile">
              <ProfilePhoto
                name={user?.name || "Instructor"}
                className="profile-photo-control--inline"
                avatarClassName="instructor-avatar"
              />
              <span>
                <strong>{user?.name || "Instructor"}</strong>
                <small>Instructor</small>
              </span>
            </span>
          </div>
        </header>

        <main className="instructor-main">
          <header className="instructor-page-heading">
            <div>
              <p className="instructor-eyebrow">MONCOURSE EDUCATOR SPACE</p>
              <h1>{viewTitles[activeView]}</h1>
              <p>{currentViewDescription}</p>
            </div>
            {!["create", "learning", "available"].includes(activeView) && (
              <button
                type="button"
                className="instructor-primary-button"
                onClick={() => openCourseEditor()}
              >
                + Create course
              </button>
            )}
          </header>

          {notice && <p className="instructor-notice" role="status">{notice}</p>}
          {error && <p className="instructor-error" role="alert">{error}</p>}

          {activeView === "create" && (
            <section className="course-form-panel" aria-label="Course form">
              <h2>{editingCourseId ? "Edit course details" : "Course details"}</h2>
              <form onSubmit={handleCourseSubmit}>
                <label>
                  Title
                  <input
                    value={courseForm.title}
                    onChange={(event) =>
                      setCourseForm({ ...courseForm, title: event.target.value })
                    }
                    required
                  />
                </label>
                <label>
                  Description
                  <textarea
                    value={courseForm.description}
                    onChange={(event) =>
                      setCourseForm({ ...courseForm, description: event.target.value })
                    }
                    required
                  />
                </label>
                <label>
                  Category
                  <input
                    value={courseForm.category}
                    onChange={(event) =>
                      setCourseForm({ ...courseForm, category: event.target.value })
                    }
                    required
                  />
                </label>
                <label>
                  Price
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={courseForm.price}
                    onChange={(event) =>
                      setCourseForm({ ...courseForm, price: event.target.value })
                    }
                    required
                  />
                </label>
                <label>
                  Thumbnail URL
                  <input
                    type="url"
                    value={courseForm.thumbnail}
                    onChange={(event) =>
                      setCourseForm({ ...courseForm, thumbnail: event.target.value })
                    }
                  />
                </label>
                <div className="course-form-actions">
                  <button
                    type="button"
                    className="secondary"
                    onClick={closeCourseEditor}
                  >
                    Cancel
                  </button>
                  <button type="submit" disabled={Boolean(processingId)}>
                    {processingId
                      ? "Saving..."
                      : editingCourseId
                        ? "Save course"
                        : "Create course"}
                  </button>
                </div>
              </form>
            </section>
          )}

          {activeView === "overview" && (
            <>
              <section className="instructor-welcome">
                <div>
                  <span>YOUR TEACHING SPACE</span>
                  <h2>Welcome back, {user?.name || "Instructor"}.</h2>
                  <p>Build courses, support your learners, and keep growing.</p>
                </div>
              </section>

              <section className="instructor-stats" aria-label="Course overview">
                {[
                  ["Courses you teach", courses.length, "COURSE LIBRARY", "▤"],
                  ["Total learners", totalStudents, "ACROSS YOUR COURSES", "♙"],
                  ["Lessons published", totalLessons, "COURSE CONTENT", "▶"],
                  ["Courses you take", learnerCourses.length, "MY LEARNING", "◷"],
                ].map(([label, value, note, icon]) => (
                  <article className="instructor-stat-card" key={label}>
                    <span className="instructor-stat-icon" aria-hidden="true">
                      {icon}
                    </span>
                    <p>{label}</p>
                    <strong>{loading ? "—" : value}</strong>
                    <small>{note}</small>
                  </article>
                ))}
              </section>

              <section className="instructor-section">
                <div className="instructor-section-heading">
                  <div>
                    <span className="instructor-eyebrow">YOUR CONTENT</span>
                    <h2>Courses I Teach</h2>
                  </div>
                  <button type="button" onClick={() => setActiveView("courses")}>
                    View all courses →
                  </button>
                </div>
                {loading ? (
                  <p className="instructor-state" role="status">
                    Loading your courses...
                  </p>
                ) : visibleCourses.length ? (
                  <div className="instructor-course-grid">
                    {visibleCourses.slice(0, 3).map((course) => (
                      <TeachingCourseCard
                        key={course._id}
                        course={course}
                        onManage={() => setActiveView("courses")}
                      />
                    ))}
                  </div>
                ) : (
                  <p className="instructor-empty">
                    {searchTerm
                      ? "No teaching courses match your search."
                      : "You haven’t created a course yet. Create one to start building your teaching library."}
                  </p>
                )}
              </section>

              <section className="instructor-section">
                <div className="instructor-section-heading">
                  <div>
                    <span className="instructor-eyebrow">KEEP LEARNING</span>
                    <h2>Courses I’m Enrolled In</h2>
                  </div>
                  <button type="button" onClick={() => setActiveView("learning")}>
                    View my learning →
                  </button>
                </div>
                {visibleLearnerCourses.length ? (
                  <div className="instructor-course-grid">
                    {visibleLearnerCourses.slice(0, 3).map((course) => (
                      <LearnerCourseCard key={course._id} course={course} />
                    ))}
                  </div>
                ) : (
                  <p className="instructor-empty">
                    {searchTerm
                      ? "No enrolled courses match your search."
                      : "You haven’t enrolled in any courses yet."}
                  </p>
                )}
              </section>
            </>
          )}

          {activeView === "courses" && (
            <section className="instructor-section">
              <div className="instructor-section-heading">
                <div>
                  <span className="instructor-eyebrow">TEACHING LIBRARY</span>
                  <h2>Manage your courses</h2>
                </div>
                <span className="instructor-result-count">
                  {visibleCourses.length} courses
                </span>
              </div>
              {loading ? (
                <p className="instructor-state" role="status">
                  Loading your courses...
                </p>
              ) : visibleCourses.length ? (
                <div className="course-list" aria-label="Courses you teach">
                  {visibleCourses.map((course) => (
                    <article className="instructor-course" key={course._id}>
                      <div className="course-card-header">
                        <div className="managed-course-title">
                          <CourseArtwork course={course} />
                          <div>
                            <h2>{course.title}</h2>
                            <p>
                              {course.category} ·{" "}
                              {Number(course.price) === 0
                                ? "Free"
                                : `₹${course.price}`}
                            </p>
                            <div className="managed-course-stats">
                              <span>{course.lessonCount || 0} lessons</span>
                              <span>{course.studentCount || 0} learners</span>
                            </div>
                          </div>
                        </div>
                        <div className="course-actions">
                          <button
                            type="button"
                            onClick={() => toggleLectures(course._id)}
                          >
                            {openCourseId === course._id
                              ? "Hide content"
                              : "Manage content"}
                          </button>
                          <button
                            type="button"
                            onClick={() => openCourseEditor(course)}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            className="danger"
                            disabled={Boolean(processingId)}
                            onClick={() => handleDeleteCourse(course)}
                          >
                            Delete
                          </button>
                        </div>
                      </div>

                      {openCourseId === course._id && (
                        <div className="lecture-manager">
                          <h3>Course content</h3>
                          {(lectures[course._id] || []).map((lecture) => {
                            const key = `${course._id}:${lecture._id}`;
                            const form = lectureForms[key] || lecture;
                            return (
                              <form
                                className="lecture-row"
                                key={lecture._id}
                                onSubmit={(event) =>
                                  handleLectureSubmit(event, course._id, lecture)
                                }
                              >
                                <input
                                  aria-label="Lecture title"
                                  value={form.title || ""}
                                  onChange={(event) =>
                                    setLectureForm(
                                      course._id,
                                      lecture._id,
                                      "title",
                                      event.target.value,
                                    )
                                  }
                                  required
                                />
                                <input
                                  aria-label="Module title"
                                  value={form.moduleTitle ?? "Course Lectures"}
                                  onChange={(event) =>
                                    setLectureForm(
                                      course._id,
                                      lecture._id,
                                      "moduleTitle",
                                      event.target.value,
                                    )
                                  }
                                  required
                                />
                                <input
                                  aria-label="Lecture description"
                                  value={form.description || ""}
                                  onChange={(event) =>
                                    setLectureForm(
                                      course._id,
                                      lecture._id,
                                      "description",
                                      event.target.value,
                                    )
                                  }
                                  required
                                />
                                <input
                                  aria-label="Lecture video URL"
                                  value={form.videoURL || ""}
                                  onChange={(event) =>
                                    setLectureForm(
                                      course._id,
                                      lecture._id,
                                      "videoURL",
                                      event.target.value,
                                    )
                                  }
                                  required
                                />
                                <div className="lecture-actions">
                                  <button
                                    type="submit"
                                    disabled={Boolean(processingId)}
                                  >
                                    Save
                                  </button>
                                  <button
                                    type="button"
                                    className="danger"
                                    disabled={Boolean(processingId)}
                                    onClick={() =>
                                      handleDeleteLecture(course._id, lecture)
                                    }
                                  >
                                    Delete
                                  </button>
                                </div>
                              </form>
                            );
                          })}

                          <form
                            className="lecture-row lecture-create"
                            onSubmit={(event) =>
                              handleLectureSubmit(event, course._id)
                            }
                          >
                            <input
                              aria-label="New lecture title"
                              placeholder="New lecture title"
                              value={
                                lectureForms[`${course._id}:new`]?.title || ""
                              }
                              onChange={(event) =>
                                setLectureForm(
                                  course._id,
                                  null,
                                  "title",
                                  event.target.value,
                                )
                              }
                              required
                            />
                            <input
                              aria-label="New module title"
                              placeholder="Module title"
                              value={
                                lectureForms[`${course._id}:new`]?.moduleTitle ??
                                "Course Lectures"
                              }
                              onChange={(event) =>
                                setLectureForm(
                                  course._id,
                                  null,
                                  "moduleTitle",
                                  event.target.value,
                                )
                              }
                              required
                            />
                            <input
                              aria-label="New lecture description"
                              placeholder="Lecture description"
                              value={
                                lectureForms[`${course._id}:new`]?.description ||
                                ""
                              }
                              onChange={(event) =>
                                setLectureForm(
                                  course._id,
                                  null,
                                  "description",
                                  event.target.value,
                                )
                              }
                              required
                            />
                            <input
                              aria-label="New lecture video URL"
                              placeholder="Video URL"
                              value={
                                lectureForms[`${course._id}:new`]?.videoURL || ""
                              }
                              onChange={(event) =>
                                setLectureForm(
                                  course._id,
                                  null,
                                  "videoURL",
                                  event.target.value,
                                )
                              }
                              required
                            />
                            <button
                              type="submit"
                              disabled={Boolean(processingId)}
                            >
                              Add lesson
                            </button>
                          </form>
                          <CourseAssignmentsManager course={course} />
                        </div>
                      )}
                    </article>
                  ))}
                </div>
              ) : (
                <p className="instructor-empty">
                  {searchTerm
                    ? "No teaching courses match your search."
                    : "You haven’t created any courses yet. Create your first course to get started."}
                </p>
              )}
            </section>
          )}

          {activeView === "assignments" &&
            (loading ? (
              <p className="instructor-state" role="status">
                Loading your teaching courses...
              </p>
            ) : courses.length ? (
              <InstructorAssignmentsView courses={courses} />
            ) : error ? null : (
              <section className="instructor-section">
                <p className="instructor-empty">
                  Create a course before managing its assignments.
                </p>
              </section>
            ))}

          {activeView === "learning" && (
            <section className="instructor-section">
              <div className="instructor-section-heading">
                <div>
                  <span className="instructor-eyebrow">YOUR STUDY SPACE</span>
                  <h2>Courses I’m Enrolled In</h2>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveView("available")}
                >
                  Browse available courses →
                </button>
              </div>
              {loading ? (
                <p className="instructor-state" role="status">
                  Loading your enrolled courses...
                </p>
              ) : visibleLearnerCourses.length ? (
                <div className="instructor-course-grid">
                  {visibleLearnerCourses.map((course) => (
                    <LearnerCourseCard key={course._id} course={course} />
                  ))}
                </div>
              ) : (
                <p className="instructor-empty">
                  {searchTerm
                    ? "No enrolled courses match your search."
                    : "You are not enrolled in any courses yet."}
                </p>
              )}
            </section>
          )}

          {activeView === "available" && (
            <section className="instructor-section">
              <div className="instructor-section-heading">
                <div>
                  <span className="instructor-eyebrow">COURSE CATALOG</span>
                  <h2>Available Courses</h2>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveView("learning")}
                >
                  Back to My Learning
                </button>
              </div>
              {loading ? (
                <p className="instructor-state" role="status">
                  Loading available courses...
                </p>
              ) : visibleAvailableCourses.length ? (
                <div className="instructor-course-grid">
                  {visibleAvailableCourses.map((course) => (
                    <AvailableCourseCard
                      key={course._id}
                      course={course}
                      isEnrolling={processingId === course._id}
                      onEnroll={() => handleEnrollCourse(course)}
                    />
                  ))}
                </div>
              ) : (
                <p className="instructor-empty">
                  {searchTerm
                    ? "No available courses match your search."
                    : "There are no courses available to enroll in right now."}
                </p>
              )}
            </section>
          )}
        </main>
      </div>
    </div>
  );
};

export default InstructorDashboard;
