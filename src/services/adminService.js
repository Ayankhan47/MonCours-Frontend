import api from "./api";

export const getAdminOverview = async () => {
  const response = await api.get("/admin/overview");
  const overview = response.data?.data;

  if (!overview || typeof overview !== "object") {
    throw new Error("The server returned invalid admin overview data.");
  }

  return overview;
};

export const getAdminUsers = async ({ page = 1, limit = 20, role, search } = {}) => {
  const response = await api.get("/admin/users", {
    params: { page, limit, role, search },
  });
  const users = response.data?.data;

  if (!Array.isArray(users)) {
    throw new Error("The server returned an invalid user list.");
  }

  return {
    users,
    currentPage: response.data.currentPage,
    totalPages: response.data.totalPages,
  };
};

export const getPendingInstructors = async () => {
  const response = await api.get("/admin/instructors/pending");
  const instructors = response.data?.data;

  if (!Array.isArray(instructors)) {
    throw new Error("The server returned an invalid pending-instructors list.");
  }

  return instructors;
};

export const approveInstructor = async (userId) => {
  const response = await api.patch(`/admin/instructors/${encodeURIComponent(userId)}/approve`);
  return response.data;
};

export const rejectInstructor = async (userId) => {
  const response = await api.patch(`/admin/instructors/${encodeURIComponent(userId)}/reject`);
  return response.data;
};
