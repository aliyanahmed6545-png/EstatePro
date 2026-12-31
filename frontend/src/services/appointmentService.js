import api from "./api.js";

// Module 7 — appointment (property visit) endpoints.
// Times are sent as Pakistan time "YYYY-MM-DDTHH:mm"; the server stores UTC.

const withoutEmpty = (params) =>
  Object.fromEntries(Object.entries(params).filter(([, value]) => value !== "" && value != null));

export const listAppointments = async (params = {}, { signal } = {}) => {
  const { data } = await api.get("/appointments", { params: withoutEmpty(params), signal });
  return { appointments: data.appointments, statusCounts: data.statusCounts, pagination: data.pagination };
};

export const getAppointment = async (id, { signal } = {}) => (await api.get(`/appointments/${id}`, { signal })).data.appointment;

export const listLeadAppointments = async (leadId, { signal } = {}) => (await api.get(`/leads/${leadId}/appointments`, { signal })).data.appointments;

export const createAppointment = async (body) => (await api.post("/appointments", body)).data;

export const updateAppointment = async (id, changes) => (await api.patch(`/appointments/${id}`, changes)).data.appointment;

export const confirmAppointment = async (id, note) => (await api.patch(`/appointments/${id}/confirm`, note ? { note } : {})).data.appointment;

export const rescheduleAppointment = async (id, body) => (await api.patch(`/appointments/${id}/reschedule`, body)).data.appointment;

export const cancelAppointment = async (id, reason) => (await api.patch(`/appointments/${id}/cancel`, { reason })).data.appointment;

export const completeAppointment = async (id, body) => (await api.patch(`/appointments/${id}/complete`, body)).data.appointment;

export const addAppointmentNote = async (id, text) => (await api.post(`/appointments/${id}/notes`, { text })).data.appointment;

// A clash warning is a 409 with code "CLASH": the page shows the clashes and offers "Schedule anyway"
export const isClash = (error) => error.response?.status === 409 && error.response?.data?.code === "CLASH";
export const clashList = (error) => (error.response?.data?.details ?? []).map((d) => d.message);
