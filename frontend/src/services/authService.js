import api from "./api.js";

// Each function calls one backend endpoint and returns just the useful data.

export const login = async ({ email, password, rememberMe }) => {
  const { data } = await api.post("/auth/login", { email, password, rememberMe });
  return data.user;
};

export const logout = async () => {
  await api.post("/auth/logout");
};

export const getMe = async () => {
  const { data } = await api.get("/auth/me");
  return data.user;
};

export const updateMe = async (changes) => {
  const { data } = await api.patch("/auth/me", changes);
  return data.user;
};

// My profile photo (admins and agents)
export const uploadMyPhoto = async (file) => {
  const form = new FormData();
  form.append("avatar", file);
  const { data } = await api.post("/auth/me/avatar", form, { timeout: 120000 });
  return data.user;
};

export const removeMyPhoto = async () => {
  const { data } = await api.delete("/auth/me/avatar");
  return data.user;
};

// Admin only: change my login email (the current password is checked by the server)
export const changeEmail = async ({ newEmail, currentPassword }) => {
  const { data } = await api.patch("/auth/me/email", { newEmail, currentPassword });
  return data.user;
};

export const changePassword = async ({ currentPassword, newPassword }) => {
  await api.patch("/auth/me/password", { currentPassword, newPassword });
};
