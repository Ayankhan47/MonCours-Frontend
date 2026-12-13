import api from "./api";

export const getCourses = async () => {
  const courses = [];
  let page = 1;
  let totalPages = 1;

  do {
    const response = await api.get("/courses/getcourses", {
      params: { page, limit: 50 },
    });
    const pageCourses = response.data?.data;

    if (!Array.isArray(pageCourses)) {
      throw new Error("The server returned an invalid course list.");
    }

    courses.push(...pageCourses);
    totalPages = Number(response.data.totalpages);
    if (!Number.isInteger(totalPages) || totalPages < 0) {
      throw new Error("The server returned invalid course pagination data.");
    }
    page += 1;
  } while (page <= totalPages);

  return courses;
};

export const getCourseById = async (courseId) => {
  const courses = await getCourses();
  return courses.find((course) => course._id === courseId) || null;
};

export const getEnrolledCourses = async () => {
  const response = await api.get("/courses/enrolledcourses");
  const enrollments = response.data?.data;

  if (!Array.isArray(enrollments)) {
    throw new Error("The server returned an invalid enrollment list.");
  }

  return enrollments;
};

export const enrollInCourse = async (courseId) => {
  const response = await api.post(
    `/courses/enroll/${encodeURIComponent(courseId)}`,
  );
  return response.data;
};

export const unenrollFromCourse = async (courseId) => {
  const response = await api.delete(
    `/courses/unenroll/${encodeURIComponent(courseId)}`,
  );
  return response.data;
};

export const markLectureComplete = async (courseId, lectureId) => {
  const response = await api.post(
    `/courses/${encodeURIComponent(courseId)}/lectures/${encodeURIComponent(lectureId)}/complete`,
  );
  const progress = response.data?.data;

  if (!progress || !Array.isArray(progress.completedLectureIds)) {
    throw new Error("The server returned invalid lesson progress data.");
  }

  return progress;
};

export const getCourseLectures = async (courseId) => {
  const response = await api.get(
    `/courses/${encodeURIComponent(courseId)}/getlectures`,
  );
  const lectures = response.data?.Lectures;

  if (!Array.isArray(lectures)) {
    throw new Error("The server returned an invalid lecture list.");
  }

  return lectures;
};

export const groupLecturesByModule = (lectures) => {
  const modules = new Map();

  lectures.forEach((lecture) => {
    const title =
      typeof lecture.moduleTitle === "string" && lecture.moduleTitle.trim()
        ? lecture.moduleTitle.trim()
        : "Course Lectures";
    if (!modules.has(title)) {
      modules.set(title, { title, lessons: [] });
    }
    modules.get(title).lessons.push(lecture);
  });

  let lessonIndex = 0;
  return Array.from(modules.values()).map((module) => ({
    ...module,
    lessons: module.lessons.map((lecture) => ({
      ...lecture,
      moduleTitle: module.title,
      lessonIndex: lessonIndex++,
    })),
  }));
};

export const createCourse = async (courseData) => {
  const response = await api.post("/courses/createcourse", courseData);
  return response.data;
};

export const updateCourse = async (courseId, courseData) => {
  const response = await api.patch(
    `/courses/updatecourse/${encodeURIComponent(courseId)}`,
    courseData,
  );
  return response.data;
};

export const deleteCourse = async (courseId) => {
  const response = await api.delete(
    `/courses/deletecourse/${encodeURIComponent(courseId)}`,
  );
  return response.data;
};

export const createLecture = async (courseId, lectureData) => {
  const response = await api.post(
    `/courses/${encodeURIComponent(courseId)}/createlecture`,
    lectureData,
  );
  return response.data;
};

export const updateLecture = async (courseId, lectureId, lectureData) => {
  const response = await api.patch(
    `/courses/${encodeURIComponent(courseId)}/updatelecture/${encodeURIComponent(lectureId)}`,
    lectureData,
  );
  return response.data;
};

export const deleteLecture = async (courseId, lectureId) => {
  const response = await api.delete(
    `/courses/${encodeURIComponent(courseId)}/deletelecture/${encodeURIComponent(lectureId)}`,
  );
  return response.data;
};
