import { request, hasToken } from "./client";

export const authApi = {
  register: (body) => request("/auth/register", { method: "POST", body }),
  login: (body) => request("/auth/login", { method: "POST", body }),
  me: () => request("/auth/me"),
  updateMe: (body) => request("/auth/me", { method: "PATCH", body }),
};

// Logged-out visitors browse doctors through the read-only public routes (no email/phone exposed).
const doctorsBase = () => (hasToken() ? "/doctors" : "/public/doctors");

export const doctorsApi = {
  list: (query) => request(doctorsBase(), { query }),
  get: (id) => request(`${doctorsBase()}/${id}`),
  slots: (id, date) => request(`${doctorsBase()}/${id}/slots`, { query: { date } }),
  myAvailability: () => request("/doctors/me/availability"),
  saveAvailability: (body) => request("/doctors/me/availability", { method: "PUT", body }),
  myLeaves: () => request("/doctors/me/leaves"),
  addLeave: (body) => request("/doctors/me/leaves", { method: "POST", body }),
  deleteLeave: (id) => request(`/doctors/me/leaves/${id}`, { method: "DELETE" }),
};

export const appointmentsApi = {
  book: (body) => request("/appointments", { method: "POST", body }),
  mine: (query) => request("/appointments/my", { query }),
  cancel: (id) => request(`/appointments/${id}/cancel`, { method: "PATCH" }),
  forDoctor: (query) => request("/appointments/doctor", { query }),
  doctorStats: () => request("/appointments/doctor/stats"),
  setStatus: (id, status) => request(`/appointments/${id}/status`, { method: "PATCH", body: { status } }),
};

export const recordsApi = {
  create: (body) => request("/records", { method: "POST", body }),
  update: (id, body) => request(`/records/${id}`, { method: "PATCH", body }),
  mine: () => request("/records/my"),
  forPatient: (patientId) => request(`/records/patient/${patientId}`),
  prescriptionHtml: (id) => request(`/records/${id}/prescription`, { asText: true }),
};

export const notificationsApi = {
  list: (query) => request("/notifications", { query }),
  read: (id) => request(`/notifications/${id}/read`, { method: "PATCH" }),
  readAll: () => request("/notifications/read-all", { method: "PATCH" }),
};

export const adminApi = {
  users: (query) => request("/admin/users", { query }),
  addDoctor: (body) => request("/admin/doctors", { method: "POST", body }),
  deleteUser: (id) => request(`/admin/users/${id}`, { method: "DELETE" }),
  setUserStatus: (id, isActive) => request(`/admin/users/${id}/status`, { method: "PATCH", body: { isActive } }),
  appointments: (query) => request("/admin/appointments", { query }),
  stats: () => request("/admin/stats"),
};
