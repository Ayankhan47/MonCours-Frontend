import { useEffect, useRef, useState } from "react";
import {
  Link,
  Navigate,
  useSearchParams,
} from "react-router-dom";
import {
  getCourseById,
  getCourseLectures,
  getEnrolledCourses,
  groupLecturesByModule,
  markLectureComplete,
} from "../../services/courseService.js";
import "./LessonPlayer.css";

const lessonQuizzes = {
  1: {
    0: {
      question: "Which statement about Java is correct?",
      options: [
        "Java is only used for designing websites",
        "Java is a programming language",
        "Java cannot use classes",
        "Java does not support loops",
      ],
      answer: 1,
      explanation: "Java is a general-purpose programming language.",
    },
    1: {
      question: "Which tool is used to write and run Java code?",
      options: ["Eclipse IDE", "Paint", "Calculator", "Notepad only"],
      answer: 0,
      explanation: "Eclipse is an IDE commonly used for Java development.",
    },
    2: {
      question: "Which data type stores whole numbers in Java?",
      options: ["boolean", "String", "int", "char"],
      answer: 2,
      explanation: "The int data type stores integer values.",
    },
    3: {
      question: "Which operator is used for addition in Java?",
      options: ["*", "+", "%", "&&"],
      answer: 1,
      explanation: "The + operator performs addition on numeric values.",
    },
  },
  2: {
    0: {
      question: "What does HTML stand for?",
      options: [
        "Hyper Text Markup Language",
        "High Text Machine Language",
        "Hyper Tool Multi Language",
        "Home Text Markup Language",
      ],
      answer: 0,
      explanation: "HTML stands for Hyper Text Markup Language.",
    },
    4: {
      question: "What is CSS mainly used for?",
      options: [
        "Storing database records",
        "Styling web pages",
        "Compiling Java",
        "Running SQL queries",
      ],
      answer: 1,
      explanation: "CSS controls the appearance and layout of web pages.",
    },
    8: {
      question: "Which language adds interactivity to websites?",
      options: ["HTML", "CSS", "JavaScript", "SQL"],
      answer: 2,
      explanation: "JavaScript enables interactive website behavior.",
    },
  },
  3: {
    0: {
      question: "Which statement about Python is correct?",
      options: [
        "Python is a programming language",
        "Python is only a database",
        "Python cannot use functions",
        "Python is a CSS framework",
      ],
      answer: 0,
      explanation: "Python is a high-level programming language.",
    },
  },
  4: {
    0: {
      question: "What does DBMS stand for?",
      options: [
        "Database Management System",
        "Data Browser Main Server",
        "Digital Backup Memory System",
        "Database Machine Software",
      ],
      answer: 0,
      explanation: "DBMS stands for Database Management System.",
    },
    4: {
      question: "What is SQL used for?",
      options: [
        "Editing images",
        "Managing and querying relational data",
        "Styling websites",
        "Playing videos",
      ],
      answer: 1,
      explanation: "SQL is used to work with relational databases.",
    },
  },
};

function getLessons(course, lectures) {
  const moduleIndexes = new Map(
    course.modules.map((module, index) => [module.title, index]),
  );
  return lectures.map((lecture) => ({
    title: lecture.title,
    moduleIndex: moduleIndexes.get(lecture.moduleTitle) ?? 0,
    moduleTitle: lecture.moduleTitle,
    description:
      lecture.description ||
      `In this lesson, you will explore ${lecture.title.toLowerCase()} through structured explanations and practical learning.`,
  }));
}

function readStoredArray(key) {
  try {
    const stored = localStorage.getItem(key);
    if (!stored) return [];
    const parsed = JSON.parse(stored);
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    console.warn(`Unable to read ${key} from browser storage.`, error);
    return [];
  }
}

function getCompletedLessonIndexes(lectures, completedLectureIds) {
  const completedIds = new Set(completedLectureIds.map(String));
  return lectures.reduce((indexes, lecture, index) => {
    if (completedIds.has(String(lecture._id))) indexes.push(index);
    return indexes;
  }, []);
}

function getLectureVideoSource(lecture) {
  const src = lecture?.videoURL?.trim();
  if (!src) return null;

  return {
    type: getYouTubeVideoId(src) ? "youtube" : "mp4",
    src,
  };
}

function readVideoSource(courseId, lessonIndex, lectures) {
  try {
    const stored = localStorage.getItem(
      `moncourseVideoSource_${courseId}_${lessonIndex}`,
    );
    if (stored) {
      const source = JSON.parse(stored);
      if (
        source &&
        ["youtube", "mp4"].includes(source.type) &&
        typeof source.src === "string"
      ) {
        return source;
      }
    }
  } catch (error) {
    console.warn("Unable to read the saved lecture source.", error);
  }

  return getLectureVideoSource(lectures[lessonIndex]);
}

function getYouTubeVideoId(input) {
  if (!input) return null;
  const value = input.trim();
  if (/^[\w-]{11}$/.test(value)) return value;

  try {
    const url = new URL(value);
    const host = url.hostname.toLowerCase();
    let videoId = null;

    if (
      ["youtube.com", "www.youtube.com", "m.youtube.com"].includes(host)
    ) {
      if (url.pathname === "/watch") {
        videoId = url.searchParams.get("v");
      } else {
        const [type, id] = url.pathname.split("/").filter(Boolean);
        if (["embed", "shorts", "live"].includes(type)) videoId = id;
      }
    } else if (["youtu.be", "www.youtu.be"].includes(host)) {
      videoId = url.pathname.split("/").filter(Boolean)[0];
    }

    return videoId && /^[\w-]{11}$/.test(videoId) ? videoId : null;
  } catch {
    return null;
  }
}

function formatTime(seconds) {
  const total = Math.floor(Number.isFinite(seconds) ? seconds : 0);
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(
    total % 60,
  ).padStart(2, "0")}`;
}

function LessonPlayerContent({
  course,
  lectures,
  initialCompletedLectureIds,
}) {
  const [searchParams, setSearchParams] = useSearchParams();
  const courseId = searchParams.get("course") || "";
  const lessons = getLessons(course, lectures);
  const requestedIndex = Number(searchParams.get("lesson") || 0);
  const currentLessonIndex =
    Number.isInteger(requestedIndex) &&
    requestedIndex >= 0 &&
    requestedIndex < lessons.length
      ? requestedIndex
      : 0;
  const lesson = lessons[currentLessonIndex];
  const lessonTitle = lesson?.title;
  const quiz = lessonQuizzes[courseId]?.[currentLessonIndex] || null;

  const [completedLessons, setCompletedLessons] = useState(() =>
    getCompletedLessonIndexes(lectures, initialCompletedLectureIds),
  );
  const [isSavingCompletion, setIsSavingCompletion] = useState(false);
  const [bookmarkedLessons, setBookmarkedLessons] = useState(() =>
    readStoredArray(`moncourseBookmarks_${courseId}`).filter(
      (index) =>
        Number.isInteger(index) && index >= 0 && index < lessons.length,
    ),
  );
  const [openModules, setOpenModules] = useState(
    () => new Set([lesson?.moduleIndex ?? 0]),
  );
  const [activeTab, setActiveTab] = useState("overview");
  const [toast, setToast] = useState("");
  const [sessionSeconds, setSessionSeconds] = useState(0);
  const [notes, setNotes] = useState(() =>
    localStorage.getItem(`moncourseNotes_${courseId}_${currentLessonIndex}`) ||
    "",
  );
  const [notesStatus, setNotesStatus] = useState(
    "Your notes are saved automatically.",
  );
  const [savedMoments, setSavedMoments] = useState(() =>
    readStoredArray(`moncourseMoments_${courseId}_${currentLessonIndex}`),
  );
  const [resourceContent, setResourceContent] = useState("");
  const [selectedOption, setSelectedOption] = useState(null);
  const [quizFeedback, setQuizFeedback] = useState(null);
  const [showAchievement, setShowAchievement] = useState(false);
  const [achievement, setAchievement] = useState({
    title: "Lesson Completed!",
    message: "Excellent progress! Keep moving forward.",
  });
  const [streakCount] = useState(
    () => localStorage.getItem("moncourseStreak") || "1",
  );
  const [videoSource, setVideoSource] = useState(() =>
    readVideoSource(courseId, currentLessonIndex, lectures),
  );
  const [sourceType, setSourceType] = useState(
    () =>
      readVideoSource(courseId, currentLessonIndex, lectures)?.type ||
      "youtube",
  );
  const [sourceInput, setSourceInput] = useState(
    () => readVideoSource(courseId, currentLessonIndex, lectures)?.src || "",
  );
  const [videoStatus, setVideoStatus] = useState(
    () =>
      readVideoSource(courseId, currentLessonIndex, lectures)?.type ===
      "youtube"
        ? "Video moments are available for MP4 lectures."
        : "",
  );
  const videoRef = useRef(null);
  const previewUrlRef = useRef(null);
  const toastTimer = useRef(null);
  const completionPercentage = lessons.length
    ? Math.round((completedLessons.length / lessons.length) * 100)
    : 0;
  const isCompleted = completedLessons.includes(currentLessonIndex);
  const isBookmarked = bookmarkedLessons.includes(currentLessonIndex);
  const isFirstLesson = currentLessonIndex === 0;
  const isLastLesson = currentLessonIndex === lessons.length - 1;

  useEffect(() => {
    document.title = lessonTitle ? `${lessonTitle} | MonCourse` : "MonCourse";
    return () => {
      document.title = "MonCourse | Learn Today. Lead Tomorrow.";
      window.clearTimeout(toastTimer.current);
      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current);
        previewUrlRef.current = null;
      }
    };
  }, [lessonTitle]);

  useEffect(() => {
    const timerId = window.setInterval(
      () => setSessionSeconds((seconds) => seconds + 1),
      1000,
    );
    return () => window.clearInterval(timerId);
  }, []);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      localStorage.setItem(
        `moncourseNotes_${courseId}_${currentLessonIndex}`,
        notes,
      );
      setNotesStatus("Your notes are saved automatically.");
    }, 600);
    return () => window.clearTimeout(timeoutId);
  }, [courseId, currentLessonIndex, notes]);

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === "Escape") setShowAchievement(false);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  if (!course) {
    return <Navigate to="/student" replace />;
  }

  const showToast = (message) => {
    setToast(message);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(""), 3000);
  };

  const persistArray = (key, value) => {
    localStorage.setItem(key, JSON.stringify(value));
  };

  const navigateToLesson = (index) => {
    if (!Number.isInteger(index) || index < 0 || index >= lessons.length) {
      return;
    }

    localStorage.setItem(
      `moncourseNotes_${courseId}_${currentLessonIndex}`,
      notes,
    );
    setSearchParams(
      { course: courseId, lesson: String(index) },
      { replace: true },
    );
    setOpenModules((current) => {
      const next = new Set(current);
      next.add(lessons[index].moduleIndex);
      return next;
    });
    setNotes(
      localStorage.getItem(`moncourseNotes_${courseId}_${index}`) || "",
    );
    setNotesStatus("Your notes are saved automatically.");
    setSavedMoments(
      readStoredArray(`moncourseMoments_${courseId}_${index}`),
    );
    setResourceContent("");
    setSelectedOption(null);
    setQuizFeedback(null);
    setActiveTab("overview");
    setShowAchievement(false);
    const source = readVideoSource(courseId, index, lectures);
    setVideoSource(source);
    setSourceType(source?.type || "youtube");
    setSourceInput(source?.src || "");
    setVideoStatus(
      source?.type === "youtube"
        ? "Video moments are available for MP4 lectures."
        : "",
    );
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const toggleModule = (moduleIndex, isOpen) => {
    setOpenModules((current) => {
      const next = new Set(current);
      if (isOpen) next.add(moduleIndex);
      else next.delete(moduleIndex);
      return next;
    });
  };

  const toggleBookmark = () => {
    const updated = isBookmarked
      ? bookmarkedLessons.filter((index) => index !== currentLessonIndex)
      : [...bookmarkedLessons, currentLessonIndex];
    setBookmarkedLessons(updated);
    persistArray(`moncourseBookmarks_${courseId}`, updated);
    showToast(isBookmarked ? "Bookmark removed." : "Lesson bookmarked.");
  };

  const markLessonCompleted = async () => {
    if (isCompleted) {
      showToast("You have already completed this lesson.");
      return;
    }

    const currentLecture = lectures[currentLessonIndex];
    if (!currentLecture?._id) {
      showToast("This lesson cannot be saved right now.");
      return;
    }

    setIsSavingCompletion(true);
    try {
      const progress = await markLectureComplete(courseId, currentLecture._id);
      const updated = getCompletedLessonIndexes(
        lectures,
        progress.completedLectureIds,
      );
      setCompletedLessons(updated);

      if (progress.progress === 100) {
        setAchievement({
          title: "Course Completed! 🏆",
          message: "Congratulations! You have completed every lesson.",
        });
      } else if (progress.progress >= 50) {
        setAchievement({
          title: "Halfway Hero! 🌟",
          message: "You've reached an important learning milestone.",
        });
      } else {
        setAchievement({
          title: "Lesson Completed! 🎉",
          message: "Excellent progress! Keep moving forward.",
        });
      }
      setShowAchievement(true);
    } catch (completionError) {
      showToast(
        completionError.response?.data?.message ||
          completionError.message ||
          "Unable to save lesson progress.",
      );
    } finally {
      setIsSavingCompletion(false);
    }
  };

  const toggleVideoMoment = () => {
    if (videoSource?.type !== "mp4") {
      showToast("Video moments work with MP4 lectures.");
      return;
    }
    const time = Math.floor(videoRef.current?.currentTime || 0);
    if (savedMoments.some((moment) => Math.abs(moment.time - time) < 2)) {
      showToast("This video moment is already saved.");
      return;
    }
    const updated = [...savedMoments, { time }].sort(
      (first, second) => first.time - second.time,
    );
    setSavedMoments(updated);
    persistArray(`moncourseMoments_${courseId}_${currentLessonIndex}`, updated);
    showToast("Video moment saved!");
  };

  const jumpToMoment = (time) => {
    if (videoSource?.type !== "mp4" || !videoRef.current) {
      showToast("Open the MP4 lecture to use this moment.");
      return;
    }
    videoRef.current.currentTime = time;
    videoRef.current.play().catch(() => {
      showToast("Press play to continue watching.");
    });
  };

  const removeMoment = (momentIndex) => {
    const updated = savedMoments.filter((_, index) => index !== momentIndex);
    setSavedMoments(updated);
    persistArray(`moncourseMoments_${courseId}_${currentLessonIndex}`, updated);
    showToast("Video moment removed.");
  };

  const applyVideoSource = () => {
    const src = sourceInput.trim();
    if (!src) {
      showToast("Please enter a video URL or file path.");
      return;
    }
    if (sourceType === "youtube" && !getYouTubeVideoId(src)) {
      showToast("Please enter a valid YouTube link.");
      return;
    }
    if (
      sourceType === "mp4" &&
      (!/^[\w./% -]+\.(mp4|webm)(\?.*)?$/i.test(src) ||
        src.includes("..") ||
        src.startsWith("/") ||
        src.includes("://"))
    ) {
      showToast("Use a project path such as videos/lesson.mp4.");
      return;
    }

    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
    const source = { type: sourceType, src };
    setVideoSource(source);
    localStorage.setItem(
      `moncourseVideoSource_${courseId}_${currentLessonIndex}`,
      JSON.stringify(source),
    );
    setVideoStatus(
      sourceType === "youtube"
        ? "Video moments are available for MP4 lectures."
        : "",
    );
    showToast("Lecture source updated successfully!");
  };

  const clearVideoSource = () => {
    localStorage.removeItem(
      `moncourseVideoSource_${courseId}_${currentLessonIndex}`,
    );
    const source = getLectureVideoSource(lectures[currentLessonIndex]);
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
    setVideoSource(source);
    setSourceType(source?.type || "youtube");
    setSourceInput(source?.src || "");
    setVideoStatus(
      source?.type === "youtube"
        ? "Video moments are available for MP4 lectures."
        : "",
    );
    showToast("Custom video source removed.");
  };

  const previewLocalVideo = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!["video/mp4", "video/webm"].includes(file.type)) {
      showToast("Please select an MP4 or WebM video.");
      return;
    }
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    const src = URL.createObjectURL(file);
    previewUrlRef.current = src;
    setVideoSource({ type: "preview", src });
    setVideoStatus("Preview only — add this file to your videos folder.");
    showToast("Local video preview loaded.");
  };

  const submitQuiz = () => {
    if (selectedOption === null) {
      showToast("Please select an answer first.");
      return;
    }
    const correct = selectedOption === quiz.answer;
    setQuizFeedback({ correct, explanation: quiz.explanation });
    localStorage.setItem(
      `moncourseQuiz_${courseId}_${currentLessonIndex}`,
      JSON.stringify({ selected: selectedOption, correct }),
    );
    showToast(correct ? "Great job! Correct answer." : "Keep practicing!");
  };

  const resetQuiz = () => {
    setSelectedOption(null);
    setQuizFeedback(null);
    localStorage.removeItem(`moncourseQuiz_${courseId}_${currentLessonIndex}`);
    showToast("Quiz reset. Try again!");
  };

  const saveNotes = () => {
    localStorage.setItem(
      `moncourseNotes_${courseId}_${currentLessonIndex}`,
      notes,
    );
    setNotesStatus("✓ Notes saved successfully");
    showToast("Your study notes have been saved!");
  };

  const downloadFile = (filename, content) => {
    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const downloadNotes = () => {
    const content = `MONCOURSE STUDY NOTES\n\nCourse: ${course.title}\nLesson: ${lesson.title}\n\n${notes.trim()}`;
    if (!notes.trim()) {
      showToast("Write some notes before exporting.");
      return;
    }
    downloadFile(
      `MonCourse-Notes-${courseId}-${currentLessonIndex + 1}.txt`,
      content,
    );
    showToast("Study notes downloaded!");
  };

  const showResource = (resource) => {
    const resourceContent = {
      summary: `LESSON SUMMARY\n\nTopic: ${lesson.title}\n\n${lesson.description}`,
      practice:
        "PRACTICE EXERCISE\n\n1. Write down three important concepts from this lesson.\n2. Explain the topic in your own words.\n3. Create a small practical example.",
      revision:
        "QUICK REVISION\n\n• Review your lesson notes.\n• Identify the most important concepts.\n• Explain the topic without looking at notes.\n• Attempt the lesson quiz if available.",
    };
    setResourceContent(resourceContent[resource]);
  };

  const downloadSummary = () => {
    const content = `MONCOURSE LESSON SUMMARY\n\nCourse: ${course.title}\nLesson: ${lesson.title}\n\n${lesson.description}\n\nREVISION CHECKLIST\n1. Understand the key concepts.\n2. Practice the examples.\n3. Review your study notes.\n`;
    downloadFile(
      `MonCourse-Summary-${courseId}-${currentLessonIndex + 1}.txt`,
      content,
    );
    showToast("Lesson summary downloaded!");
  };

  const moduleOffsets = [];
  let runningLessonIndex = 0;
  course.modules.forEach((module) => {
    moduleOffsets.push(runningLessonIndex);
    runningLessonIndex += module.lessons.length;
  });

  const elapsedMinutes = Math.floor(sessionSeconds / 60);
  const elapsedSeconds = sessionSeconds % 60;
  const videoId =
    videoSource?.type === "youtube"
      ? getYouTubeVideoId(videoSource.src)
      : null;

  return (
    <div className="lesson-player">
      <header className="lesson-topbar">
        <Link to="/student" className="lesson-brand">
          <span className="lesson-brand-icon">M</span>
          MonCourse<span className="lesson-gold">.</span>
        </Link>
        <div className="lesson-top-actions">
          <span className="session-badge">
            ⏱ {String(elapsedMinutes).padStart(2, "0")}:
            {String(elapsedSeconds).padStart(2, "0")}
          </span>
          <span className="streak-badge">🔥 {streakCount} Day Streak</span>
          <Link
            to={`/course-details?id=${courseId}`}
            className="back-btn"
          >
            ← Back to Course
          </Link>
        </div>
      </header>

      <div className="learning-layout">
        <main className="learning-main">
          <nav className="breadcrumb" aria-label="Breadcrumb">
            <Link to="/student">Dashboard</Link>
            <span>/</span>
            <Link to={`/course-details?id=${courseId}`}>{course.title}</Link>
            <span>/</span>
            <strong>{lesson.title}</strong>
          </nav>

          <section className="lesson-header">
            <div>
              <span className="eyebrow">YOUR LEARNING SPACE ✦</span>
              <h1>{lesson.title}</h1>
              <p>
                Module {lesson.moduleIndex + 1} • Lesson{" "}
                {currentLessonIndex + 1}
              </p>
            </div>
            <button
              type="button"
              className={`bookmark-btn${isBookmarked ? " active" : ""}`}
              aria-pressed={isBookmarked}
              onClick={toggleBookmark}
            >
              {isBookmarked ? "★ Bookmarked" : "☆ Bookmark"}
            </button>
          </section>

          <section className="video-section">
            <div className="video-container">
              {videoId && (
                <iframe
                  src={`https://www.youtube-nocookie.com/embed/${videoId}?rel=0`}
                  title={`${lesson.title} lecture`}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  referrerPolicy="strict-origin-when-cross-origin"
                  allowFullScreen
                />
              )}
              {(videoSource?.type === "mp4" ||
                videoSource?.type === "preview") && (
                <video
                  ref={videoRef}
                  src={videoSource.src}
                  controls
                  preload="metadata"
                  playsInline
                  onError={() => {
                    setVideoStatus(
                      "Video could not be loaded. Check the MP4 path.",
                    );
                    showToast("Video not found. Check your videos folder.");
                  }}
                  onEnded={() => setVideoStatus("✓ Video finished!")}
                >
                  Your browser does not support HTML5 video.
                </video>
              )}
              {!videoId &&
                videoSource?.type !== "mp4" &&
                videoSource?.type !== "preview" && (
                  <div className="video-placeholder">
                    <div className="play-decoration" aria-hidden="true">
                      ▶
                    </div>
                    <h2>Ready to Learn?</h2>
                    <p>
                      {videoSource
                        ? "Please enter a valid YouTube video link."
                        : `Video lecture for ${lesson.title} will be available soon.`}
                    </p>
                    <span className="video-label">
                      MONCOURSE LEARNING EXPERIENCE
                    </span>
                  </div>
                )}
            </div>

            <div className="video-bottom">
              <div className="lesson-meta">
                <span>📚 {course.title}</span>
                <span>
                  🎓 Lesson {currentLessonIndex + 1} of {lessons.length}
                </span>
                <span>
                  {videoSource?.type === "youtube"
                    ? "▶ YouTube Lecture"
                    : videoSource?.type === "mp4"
                      ? "🎥 MP4 Lecture"
                      : videoSource?.type === "preview"
                        ? "🎥 Local Video Preview"
                        : "🎬 Lecture not configured"}
                </span>
              </div>
              <button
                type="button"
                className={`complete-btn${isCompleted ? " completed" : ""}`}
                disabled={isSavingCompletion || isCompleted}
                onClick={markLessonCompleted}
              >
                {isSavingCompletion
                  ? "Saving progress..."
                  : isCompleted
                    ? "✓ Completed"
                    : "✓ Mark as Completed"}
              </button>
            </div>

            <div className="video-tools">
              <button
                type="button"
                className="secondary-btn"
                disabled={videoSource?.type !== "mp4"}
                onClick={toggleVideoMoment}
              >
                🔖 Save Video Moment
              </button>
              <span aria-live="polite">{videoStatus}</span>
            </div>

            <details className="source-config">
              <summary>⚙️ Set Lecture Source (Demo / Instructor Setup)</summary>
              <p>
                Choose YouTube or a video stored inside your MonCourse project.
              </p>
              <div className="source-row">
                <select
                  aria-label="Video source"
                  value={sourceType}
                  onChange={(event) => setSourceType(event.target.value)}
                >
                  <option value="youtube">YouTube</option>
                  <option value="mp4">Project MP4</option>
                </select>
                <input
                  type="text"
                  aria-label="Video URL or project path"
                  placeholder="YouTube link or videos/lesson.mp4"
                  value={sourceInput}
                  onChange={(event) => setSourceInput(event.target.value)}
                />
                <button
                  type="button"
                  className="primary-btn"
                  onClick={applyVideoSource}
                >
                  Apply
                </button>
                <button
                  type="button"
                  className="secondary-btn"
                  onClick={clearVideoSource}
                >
                  Clear
                </button>
              </div>
              <label className="file-picker">
                Preview an MP4 from this device
                <input
                  type="file"
                  accept="video/mp4,video/webm"
                  onChange={previewLocalVideo}
                />
              </label>
              <small>
                Local video previews are temporary. Use a videos/ path for a
                permanent project video.
              </small>
            </details>
          </section>

          <section className="lesson-progress-card">
            <div className="progress-heading">
              <div>
                <span className="eyebrow">YOUR PROGRESS</span>
                <h3>Keep the momentum going!</h3>
              </div>
              <strong>{completionPercentage}%</strong>
            </div>
            <div
              className="progress-track"
              role="progressbar"
              aria-label="Course completion"
              aria-valuemin="0"
              aria-valuemax="100"
              aria-valuenow={completionPercentage}
            >
              <div
                className="progress-fill"
                style={{ width: `${completionPercentage}%` }}
              />
            </div>
            <p>
              {completedLessons.length} of {lessons.length} lessons completed.
            </p>
          </section>

          <section className="content-panel">
            <div className="lesson-tabs" role="tablist" aria-label="Lesson tools">
              {[
                ["overview", "📖 Overview"],
                ["notes", "📝 My Notes"],
                ["quiz", "🧠 Quick Quiz"],
                ["resources", "📂 Resources"],
              ].map(([tab, label]) => (
                <button
                  type="button"
                  role="tab"
                  id={`lesson-tab-${tab}`}
                  aria-controls={`lesson-panel-${tab}`}
                  aria-selected={activeTab === tab}
                  className={`lesson-tab${activeTab === tab ? " active" : ""}`}
                  key={tab}
                  onClick={() => setActiveTab(tab)}
                >
                  {label}
                </button>
              ))}
            </div>

            <div
              className={`tab-content${activeTab === "overview" ? " active" : ""}`}
              id="lesson-panel-overview"
              role="tabpanel"
              aria-labelledby="lesson-tab-overview"
              hidden={activeTab !== "overview"}
            >
              <span className="eyebrow">LESSON OVERVIEW</span>
              <h2>What You'll Learn</h2>
              <p>{lesson.description}</p>
              <div className="learning-points">
                <div>✓ Understand key concepts</div>
                <div>✓ Learn through structured explanations</div>
                <div>✓ Strengthen your practical knowledge</div>
              </div>
              <div className="moments">
                <h3>🔖 Saved Video Moments</h3>
                {savedMoments.length === 0 ? (
                  <p>
                    No moments saved yet. Save important timestamps while
                    watching an MP4 lecture.
                  </p>
                ) : (
                  <div className="saved-moments">
                    {savedMoments.map((moment, index) => (
                      <div className="moment-item" key={`${moment.time}-${index}`}>
                        <span>🔖 {formatTime(moment.time)}</span>
                        <div>
                          <button
                            type="button"
                            onClick={() => jumpToMoment(moment.time)}
                          >
                            ▶ Jump
                          </button>
                          <button
                            type="button"
                            aria-label="Remove saved video moment"
                            onClick={() => removeMoment(index)}
                          >
                            ✕
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div
              className={`tab-content${activeTab === "notes" ? " active" : ""}`}
              id="lesson-panel-notes"
              role="tabpanel"
              aria-labelledby="lesson-tab-notes"
              hidden={activeTab !== "notes"}
            >
              <span className="eyebrow">PERSONAL LEARNING JOURNAL</span>
              <h2>My Study Notes</h2>
              <p>
                Write down important concepts, examples and questions while
                studying.
              </p>
              <textarea
                value={notes}
                onChange={(event) => {
                  setNotes(event.target.value);
                  setNotesStatus("Saving...");
                }}
                placeholder="Start writing your notes here..."
                aria-label="Study notes"
              />
              <div className="notes-footer">
                <span aria-live="polite">{notesStatus}</span>
                <div className="notes-buttons">
                  <button
                    type="button"
                    className="secondary-btn"
                    onClick={downloadNotes}
                  >
                    ↓ Export Notes
                  </button>
                  <button
                    type="button"
                    className="primary-btn"
                    onClick={saveNotes}
                  >
                    Save Notes
                  </button>
                </div>
              </div>
            </div>

            <div
              className={`tab-content${activeTab === "quiz" ? " active" : ""}`}
              id="lesson-panel-quiz"
              role="tabpanel"
              aria-labelledby="lesson-tab-quiz"
              hidden={activeTab !== "quiz"}
            >
              <span className="eyebrow">CHECK YOUR UNDERSTANDING</span>
              <h2>🧠 Knowledge Check</h2>
              <p>Answer a short question and get instant feedback.</p>
              {quiz ? (
                <div className="quiz-card">
                  <h3>{quiz.question}</h3>
                  <div className="quiz-options">
                    {quiz.options.map((option, index) => {
                      const correct = quizFeedback?.correct && index === quiz.answer;
                      const incorrect =
                        quizFeedback &&
                        !quizFeedback.correct &&
                        selectedOption === index;
                      return (
                        <label
                          className={`quiz-option${selectedOption === index ? " selected" : ""}${correct ? " correct" : ""}${incorrect ? " incorrect" : ""}`}
                          key={option}
                        >
                          <input
                            type="radio"
                            name="lesson-quiz"
                            checked={selectedOption === index}
                            onChange={() => {
                              setSelectedOption(index);
                              setQuizFeedback(null);
                            }}
                          />
                          <span>{option}</span>
                        </label>
                      );
                    })}
                  </div>
                  <div className="quiz-actions">
                    <button
                      type="button"
                      className="primary-btn"
                      onClick={submitQuiz}
                    >
                      Check Answer
                    </button>
                    <button
                      type="button"
                      className="secondary-btn"
                      onClick={resetQuiz}
                    >
                      Try Again
                    </button>
                  </div>
                  {quizFeedback && (
                    <div
                      className={`quiz-feedback${quizFeedback.correct ? " success" : " error"}`}
                      role="status"
                    >
                      {quizFeedback.correct ? "✓ Correct! " : "✕ Not quite. "}
                      {quizFeedback.explanation}
                    </div>
                  )}
                </div>
              ) : (
                <div className="quiz-empty">
                  Quiz questions for this lesson have not been added yet. You
                  can continue learning, take notes, and complete the lesson.
                </div>
              )}
            </div>

            <div
              className={`tab-content${activeTab === "resources" ? " active" : ""}`}
              id="lesson-panel-resources"
              role="tabpanel"
              aria-labelledby="lesson-tab-resources"
              hidden={activeTab !== "resources"}
            >
              <span className="eyebrow">LEARNING MATERIALS</span>
              <h2>Lesson Resources</h2>
              <div className="resource-list">
                {[
                  ["summary", "📘 Lesson Summary", "View"],
                  ["practice", "📝 Practice Exercise", "Explore"],
                  ["revision", "💡 Quick Revision", "Review"],
                ].map(([resource, title, action]) => (
                  <div className="resource-item" key={resource}>
                    <span>{title}</span>
                    <button
                      type="button"
                      className="resource-action"
                      onClick={() => showResource(resource)}
                    >
                      {action}
                    </button>
                  </div>
                ))}
              </div>
              {resourceContent && (
                <div className="resource-content" role="status">
                  {resourceContent}
                </div>
              )}
              <button
                type="button"
                className="secondary-btn download-summary"
                onClick={downloadSummary}
              >
                ↓ Download Lesson Summary
              </button>
            </div>
          </section>

          <div className="lesson-navigation">
            <button
              type="button"
              className="secondary-btn"
              disabled={isFirstLesson}
              onClick={() => navigateToLesson(currentLessonIndex - 1)}
            >
              ← Previous Lesson
            </button>
            <button
              type="button"
              className="primary-btn"
              disabled={isLastLesson}
              onClick={() => navigateToLesson(currentLessonIndex + 1)}
            >
              Next Lesson →
            </button>
          </div>
        </main>

        <aside className="curriculum-sidebar">
          <div className="sidebar-heading">
            <span className="eyebrow">COURSE CONTENT</span>
            <h2>{course.title}</h2>
            <p>{lessons.length} Lessons</p>
          </div>
          <div className="sidebar-progress">
            <div className="sidebar-progress-info">
              <span>Course Completion</span>
              <strong>{completionPercentage}%</strong>
            </div>
            <div className="progress-track">
              <div
                className="progress-fill"
                style={{ width: `${completionPercentage}%` }}
              />
            </div>
          </div>
          <div className="curriculum-list">
            {course.modules.map((module, moduleIndex) => (
              <details
                className="curriculum-module"
                key={module.title}
                open={openModules.has(moduleIndex)}
                onToggle={(event) =>
                  toggleModule(moduleIndex, event.currentTarget.open)
                }
              >
                <summary>
                  Module {moduleIndex + 1}:{" "}
                  {module.title.replace(/^Module \d+:\s*/, "")}
                </summary>
                {module.lessons.map((lesson, localIndex) => {
                  const index = moduleOffsets[moduleIndex] + localIndex;
                  return (
                    <button
                      type="button"
                      className={`curriculum-lesson${index === currentLessonIndex ? " active" : ""}`}
                      key={lesson._id}
                      aria-current={index === currentLessonIndex ? "page" : undefined}
                      onClick={() => navigateToLesson(index)}
                    >
                      <span className="lesson-status" aria-hidden="true">
                        {completedLessons.includes(index) ? "✓" : "○"}
                      </span>
                      <span>{lesson.title}</span>
                    </button>
                  );
                })}
              </details>
            ))}
          </div>
          <div className="sidebar-footer">
            <div className="achievement-icon" aria-hidden="true">
              🏆
            </div>
            <h3>Every lesson counts!</h3>
            <p>Stay consistent and reach your learning goals.</p>
          </div>
        </aside>
      </div>

      <div
        className={`modal-overlay${showAchievement ? " show" : ""}`}
        role="presentation"
        onClick={(event) => {
          if (event.target === event.currentTarget) {
            setShowAchievement(false);
          }
        }}
      >
        <div
          className="achievement-modal"
          role="dialog"
          aria-modal="true"
          aria-labelledby="achievementTitle"
          aria-describedby="achievementMessage"
        >
          <div className="modal-icon" aria-hidden="true">
            🏆
          </div>
          <span className="eyebrow">LEARNING ACHIEVEMENT</span>
          <h2 id="achievementTitle">{achievement.title}</h2>
          <p id="achievementMessage">{achievement.message}</p>
          <button
            type="button"
            className="primary-btn"
            onClick={() => setShowAchievement(false)}
          >
            Continue Learning →
          </button>
        </div>
      </div>

      <div className={`lesson-toast${toast ? " show" : ""}`} role="status">
        {toast}
      </div>
    </div>
  );
}

function LessonPlayer() {
  const [searchParams] = useSearchParams();
  const courseId = searchParams.get("course") || "";
  const [course, setCourse] = useState(null);
  const [lectures, setLectures] = useState([]);
  const [completedLectureIds, setCompletedLectureIds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    const loadCourse = async () => {
      try {
        const [selectedCourse, enrollments] = await Promise.all([
          getCourseById(courseId),
          getEnrolledCourses(),
        ]);

        if (!selectedCourse) {
          throw new Error("Course not found.");
        }

        const enrolled = enrollments.some(
          (enrollment) => enrollment.courseId?._id === courseId,
        );
        if (!enrolled) {
          throw new Error("Enroll in this course to access its lectures.");
        }

        const courseLectures = await getCourseLectures(courseId);
        const modules = groupLecturesByModule(courseLectures);
        const orderedLectures = modules.flatMap((module) => module.lessons);
        if (active) {
          setCourse({
            ...selectedCourse,
            modules,
          });
          setLectures(orderedLectures);
          const enrollment = enrollments.find(
            (item) => item.courseId?._id === courseId,
          );
          setCompletedLectureIds(
            (enrollment?.completedLectureIds || []).map(String),
          );
        }
      } catch (loadError) {
        if (active) {
          setError(
            loadError.response?.data?.message ||
              loadError.message ||
              "Unable to load this lesson.",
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

  if (loading) {
    return (
      <main className="lesson-player lesson-state" role="status">
        Loading lecture...
      </main>
    );
  }

  if (error || !course) {
    return (
      <main className="lesson-player lesson-state">
        <p role="alert">{error || "Course not found."}</p>
        <Link to={`/course-details?id=${courseId}`}>Back to course</Link>
      </main>
    );
  }

  if (!lectures.length) {
    return (
      <main className="lesson-player lesson-state">
        <p>This course does not have any lectures yet.</p>
        <Link to={`/course-details?id=${courseId}`}>Back to course</Link>
      </main>
    );
  }

  return (
    <LessonPlayerContent
      key={courseId}
      course={course}
      lectures={lectures}
      initialCompletedLectureIds={completedLectureIds}
    />
  );
}

export default LessonPlayer;
