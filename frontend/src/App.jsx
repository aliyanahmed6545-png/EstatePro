import { Navigate, Route, Routes } from "react-router";
import PublicLayout from "./layouts/PublicLayout.jsx";
import DashboardLayout from "./layouts/DashboardLayout.jsx";
import ProtectedRoute from "./routes/ProtectedRoute.jsx";
import RoleRoute from "./routes/RoleRoute.jsx";
import HomePage from "./pages/public/HomePage.jsx";
import ListingsPage from "./pages/public/ListingsPage.jsx";
import PropertyDetailPage from "./pages/public/PropertyDetailPage.jsx";
import ProjectsListPage from "./pages/public/ProjectsListPage.jsx";
import ProjectPublicPage from "./pages/public/ProjectPublicPage.jsx";
import UnitPublicPage from "./pages/public/UnitPublicPage.jsx";
import { AgentsListPage, AgentProfilePage } from "./pages/public/AgentsPublicPage.jsx";
import ConstructionPage from "./pages/public/ConstructionPage.jsx";
import SellPropertyPage from "./pages/public/SellPropertyPage.jsx";
import { AboutPage, ContactPage, PrivacyPage } from "./pages/public/InfoPages.jsx";
import StaffLoginPage from "./pages/auth/StaffLoginPage.jsx";
import AdminDashboardPage from "./pages/admin/AdminDashboardPage.jsx";
import UsersPage from "./pages/admin/UsersPage.jsx";
import LocationsPage from "./pages/admin/LocationsPage.jsx";
import AgentDashboardPage from "./pages/agent/AgentDashboardPage.jsx";
import ProfilePage from "./pages/account/ProfilePage.jsx";
import PropertiesPage from "./pages/properties/PropertiesPage.jsx";
import PropertyFormPage from "./pages/properties/PropertyFormPage.jsx";
import PropertyViewPage from "./pages/properties/PropertyViewPage.jsx";
import PlotsPage from "./pages/properties/PlotsPage.jsx";
import AgentsPage from "./pages/agents/AgentsPage.jsx";
import AgentFormPage from "./pages/agents/AgentFormPage.jsx";
import AgentDetailPage from "./pages/agents/AgentDetailPage.jsx";
import LeadsPage from "./pages/leads/LeadsPage.jsx";
import LeadDetailPage from "./pages/leads/LeadDetailPage.jsx";
import LeadFormPage from "./pages/leads/LeadFormPage.jsx";
import AppointmentsPage from "./pages/appointments/AppointmentsPage.jsx";
import AppointmentDetailPage from "./pages/appointments/AppointmentDetailPage.jsx";
import ScheduleVisitPage from "./pages/appointments/ScheduleVisitPage.jsx";
import ProjectsPage from "./pages/projects/ProjectsPage.jsx";
import ProjectFormPage from "./pages/projects/ProjectFormPage.jsx";
import ProjectDetailPage from "./pages/projects/ProjectDetailPage.jsx";
import UnitFormPage from "./pages/projects/UnitFormPage.jsx";
import UnitViewPage from "./pages/projects/UnitViewPage.jsx";
import MyUnitsPage from "./pages/projects/MyUnitsPage.jsx";
import PortfolioPage from "./pages/portfolio/PortfolioPage.jsx";
import PortfolioFormPage from "./pages/portfolio/PortfolioFormPage.jsx";
import ReportsPage from "./pages/admin/ReportsPage.jsx";
import SettingsPage from "./pages/admin/SettingsPage.jsx";
import TestimonialsPage from "./pages/admin/TestimonialsPage.jsx";
import ActivityLogPage from "./pages/admin/ActivityLogPage.jsx";
import NotFoundPage from "./pages/NotFoundPage.jsx";

// Route map. Nested routes run their parents first, so for /admin/users React checks:
// ProtectedRoute (logged in?) → RoleRoute (admin?) → DashboardLayout (sidebar) → UsersPage
export default function App() {
  return (
    <Routes>
      {/* Module 1: public website (no login; only published records) */}
      <Route element={<PublicLayout />}>
        <Route index element={<HomePage />} />
        {/* key= makes React start the page fresh when switching between /properties and /plots */}
        <Route path="properties" element={<ListingsPage mode="properties" key="properties" />} />
        <Route path="properties/:slug" element={<PropertyDetailPage mode="properties" />} />
        <Route path="plots" element={<ListingsPage mode="plots" key="plots" />} />
        <Route path="plots/:slug" element={<PropertyDetailPage mode="plots" />} />
        <Route path="projects" element={<ProjectsListPage />} />
        <Route path="projects/:slug" element={<ProjectPublicPage />} />
        <Route path="units/:slug" element={<UnitPublicPage />} />
        <Route path="agents" element={<AgentsListPage />} />
        <Route path="agents/:slug" element={<AgentProfilePage />} />
        <Route path="construction" element={<ConstructionPage />} />
        <Route path="sell" element={<SellPropertyPage />} />
        <Route path="about" element={<AboutPage />} />
        <Route path="contact" element={<ContactPage />} />
        <Route path="privacy" element={<PrivacyPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>

      <Route path="staff/login" element={<StaffLoginPage />} />

      {/* Staff dashboard: must be logged in */}
      <Route element={<ProtectedRoute />}>
        <Route element={<RoleRoute roles={["admin"]} />}>
          <Route path="admin" element={<DashboardLayout />}>
            <Route index element={<AdminDashboardPage />} />
            <Route path="properties" element={<PropertiesPage />} />
            <Route path="properties/new" element={<PropertyFormPage />} />
            <Route path="properties/:id" element={<PropertyViewPage />} />
            <Route path="properties/:id/edit" element={<PropertyFormPage />} />
            {/* Module 4: plots reuse the property form and view pages */}
            <Route path="plots" element={<PlotsPage />} />
            <Route path="plots/new" element={<PropertyFormPage />} />
            <Route path="plots/:id" element={<PropertyViewPage />} />
            <Route path="plots/:id/edit" element={<PropertyFormPage />} />
            {/* Module 5: agents (users with role "agent") */}
            <Route path="agents" element={<AgentsPage />} />
            <Route path="agents/new" element={<AgentFormPage />} />
            <Route path="agents/:id" element={<AgentDetailPage />} />
            <Route path="agents/:id/edit" element={<AgentFormPage />} />
            {/* Module 6: leads ("requests" must come before ":id") */}
            <Route path="leads" element={<LeadsPage />} />
            <Route path="leads/requests" element={<LeadsPage mode="requests" key="requests" />} />
            <Route path="leads/new" element={<LeadFormPage />} />
            <Route path="leads/:id" element={<LeadDetailPage />} />
            <Route path="leads/:id/edit" element={<LeadFormPage />} />
            {/* Module 7: appointments ("new" must come before ":id") */}
            <Route path="appointments" element={<AppointmentsPage />} />
            <Route path="appointments/new" element={<ScheduleVisitPage />} />
            <Route path="appointments/:id" element={<AppointmentDetailPage />} />
            {/* Module 10: construction inquiries (leads) and portfolio */}
            <Route path="leads/construction" element={<LeadsPage mode="construction" key="construction" />} />
            <Route path="portfolio" element={<PortfolioPage />} />
            <Route path="portfolio/new" element={<PortfolioFormPage />} />
            <Route path="portfolio/:id" element={<PortfolioFormPage />} />
            {/* Module 9: projects and their units */}
            <Route path="projects" element={<ProjectsPage />} />
            <Route path="projects/new" element={<ProjectFormPage />} />
            <Route path="projects/:id" element={<ProjectDetailPage />} />
            <Route path="projects/:id/edit" element={<ProjectFormPage />} />
            <Route path="projects/:projectId/units/new" element={<UnitFormPage />} />
            <Route path="units/:id" element={<UnitViewPage />} />
            <Route path="units/:id/edit" element={<UnitFormPage />} />
            {/* Admin accounts only; agents are on the Agents page. Old /admin/users links still work. */}
            <Route path="admins" element={<UsersPage />} />
            <Route path="users" element={<Navigate to="/admin/admins" replace />} />
            <Route path="settings/locations" element={<LocationsPage />} />
            {/* Module 8: reports, settings (tabs), testimonials, activity log */}
            <Route path="reports" element={<ReportsPage />} />
            <Route path="settings" element={<SettingsPage />} />
            <Route path="testimonials" element={<TestimonialsPage />} />
            <Route path="activity" element={<ActivityLogPage />} />
            <Route path="profile" element={<ProfilePage />} />
          </Route>
        </Route>

        <Route element={<RoleRoute roles={["agent"]} />}>
          <Route path="agent" element={<DashboardLayout />}>
            <Route index element={<AgentDashboardPage />} />
            {/* No "new" route: only an Admin can add properties */}
            <Route path="properties" element={<PropertiesPage />} />
            <Route path="properties/:id" element={<PropertyViewPage />} />
            <Route path="properties/:id/edit" element={<PropertyFormPage />} />
            <Route path="plots" element={<PlotsPage />} />
            <Route path="plots/:id" element={<PropertyViewPage />} />
            <Route path="plots/:id/edit" element={<PropertyFormPage />} />
            <Route path="leads" element={<LeadsPage />} />
            <Route path="leads/new" element={<LeadFormPage />} />
            <Route path="leads/:id" element={<LeadDetailPage />} />
            <Route path="leads/:id/edit" element={<LeadFormPage />} />
            {/* No "new" route: only an Admin schedules visits */}
            <Route path="appointments" element={<AppointmentsPage />} />
            <Route path="appointments/:id" element={<AppointmentDetailPage />} />
            {/* Module 9: units assigned to this agent (read + availability/description) */}
            <Route path="units" element={<MyUnitsPage />} />
            <Route path="units/:id" element={<UnitViewPage />} />
            <Route path="profile" element={<ProfilePage />} />
          </Route>
        </Route>
      </Route>
    </Routes>
  );
}
