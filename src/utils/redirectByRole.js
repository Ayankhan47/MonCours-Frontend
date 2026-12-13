
const redirectByRole = (role) => {
  const routes = {
    student: "/student",
    instructor: "/instructor",
    pending_instructor: "/pending-instructor",
    admin: "/admin",
  };

  return routes[role] || "/login";
};

export default redirectByRole;
