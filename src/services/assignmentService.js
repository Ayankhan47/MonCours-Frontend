import api from "./api";

const readAssignmentList = (response, label) => {
  const assignments = response.data?.data;
  if (!Array.isArray(assignments)) {
    throw new Error(`The server returned an invalid ${label} list.`);
  }
  return assignments;
};

export const getMyAssignments = async () => {
  const response = await api.get("/assignments/mine");
  return readAssignmentList(response, "assignment");
};

export const getCourseAssignments = async (courseId) => {
  const response = await api.get(
    `/assignments/courses/${encodeURIComponent(courseId)}`,
  );
  return readAssignmentList(response, "course assignment");
};

export const createCourseAssignment = async (courseId, assignment) => {
  const response = await api.post(
    `/assignments/courses/${encodeURIComponent(courseId)}`,
    assignment,
  );
  return response.data;
};

export const submitCourseAssignment = async (
  courseId,
  assignmentId,
  content,
) => {
  const response = await api.post(
    `/assignments/courses/${encodeURIComponent(courseId)}/${encodeURIComponent(assignmentId)}/submission`,
    { content },
  );
  return response.data;
};

export const getAssignmentSubmissions = async (courseId, assignmentId) => {
  const response = await api.get(
    `/assignments/courses/${encodeURIComponent(courseId)}/${encodeURIComponent(assignmentId)}/submissions`,
  );
  const submissions = response.data?.data;
  if (!Array.isArray(submissions)) {
    throw new Error("The server returned an invalid submission list.");
  }
  return submissions;
};

export const reviewAssignmentSubmission = async (
  courseId,
  assignmentId,
  submissionId,
  review,
) => {
  const response = await api.patch(
    `/assignments/courses/${encodeURIComponent(courseId)}/${encodeURIComponent(assignmentId)}/submissions/${encodeURIComponent(submissionId)}`,
    review,
  );
  return response.data;
};
