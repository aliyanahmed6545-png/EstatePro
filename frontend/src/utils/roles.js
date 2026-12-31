// Where each role lands after logging in
export const dashboardPath = (role) => (role === "admin" ? "/admin" : "/agent");
