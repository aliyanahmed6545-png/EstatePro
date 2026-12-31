import { useEffect, useState } from "react";
import useAuth from "../../hooks/useAuth.js";
import { listUsers, setUserStatus, deleteUser } from "../../services/userService.js";
import { getErrorMessage } from "../../services/api.js";
import { formatPhone } from "../../utils/phone.js";
import { formatDateTime } from "../../utils/format.js";
import { handOverText } from "../../utils/agent.js";
import PageHeader from "../../components/ui/PageHeader.jsx";
import Button from "../../components/ui/Button.jsx";
import Badge from "../../components/ui/Badge.jsx";
import Alert from "../../components/ui/Alert.jsx";
import Spinner from "../../components/ui/Spinner.jsx";
import ConfirmDialog from "../../components/ui/ConfirmDialog.jsx";
import UserFormModal from "../../components/users/UserFormModal.jsx";
import DeactivateAgentDialog from "../../components/agents/DeactivateAgentDialog.jsx";

const PAGE_SIZE = 20;
const filterClass = "min-h-11 min-w-0 flex-[1_1_140px] rounded-md border border-field bg-white px-3 text-sm text-ink sm:flex-none";

// Admin → Admins: the agency's admin accounts (agents are managed on the Agents page, Module 5).
// Same /api/users endpoints, always filtered to role=admin.
export default function UsersPage() {
  const { user: currentUser } = useAuth();

  // Filters
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState(""); // searchInput, applied 300 ms after typing stops
  const role = "admin";
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);

  // Data
  const [result, setResult] = useState({ users: [], pagination: null });
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [notice, setNotice] = useState("");

  // Pop-ups
  const [form, setForm] = useState({ open: false, user: null });
  const [statusTarget, setStatusTargetRaw] = useState(null);
  const [agentToDeactivate, setAgentToDeactivate] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null); // admins: simple confirm; agents: listing question
  const [deleteState, setDeleteState] = useState({ saving: false, error: "" });
  const openDelete = (u) => {
    setDeleteState({ saving: false, error: "" });
    setDeleteTarget(u);
  };
  const afterDelete = (name, moved = 0, movedLeads = 0, movedVisits = 0) => {
    setDeleteTarget(null);
    setNotice(`${name} was deleted.${handOverText(moved, movedLeads, movedVisits)}`);
    setReloadKey((key) => key + 1);
  };
  const confirmDeleteAdmin = async () => {
    setDeleteState({ saving: true, error: "" });
    try {
      await deleteUser(deleteTarget._id);
      setDeleteState({ saving: false, error: "" });
      afterDelete(deleteTarget.name);
    } catch (error) {
      setDeleteState({ saving: false, error: getErrorMessage(error) });
    }
  };
  // Module 5: deactivating an AGENT asks what happens to their listings (DeactivateAgentDialog)
  const setStatusTarget = (u) => (u && u.role === "agent" && u.isActive ? setAgentToDeactivate(u) : setStatusTargetRaw(u));
  const [statusSaving, setStatusSaving] = useState(false);
  const [statusError, setStatusError] = useState("");

  // Wait until typing stops before searching (fewer requests to the server)
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  // Load the list whenever a filter or the page changes
  useEffect(() => {
    const controller = new AbortController(); // cancels an older request if a newer one starts
    setLoading(true);
    setLoadError("");

    listUsers({ search, role, status, page, limit: PAGE_SIZE }, { signal: controller.signal })
      .then((data) => setResult(data))
      .catch((error) => {
        if (error.name !== "CanceledError") setLoadError(getErrorMessage(error));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [search, role, status, page, reloadKey]);

  const changeFilter = (setter) => (event) => {
    setter(event.target.value);
    setPage(1);
  };

  const handleSaved = (saved, wasEdit) => {
    setForm({ open: false, user: null });
    setNotice(wasEdit ? `${saved.name} was updated.` : `${saved.name} was added.`);
    setReloadKey((key) => key + 1);
  };

  const confirmStatusChange = async () => {
    setStatusSaving(true);
    setStatusError("");
    try {
      const updated = await setUserStatus(statusTarget._id, !statusTarget.isActive);
      setResult((current) => ({
        ...current,
        users: current.users.map((u) => (u._id === updated._id ? updated : u)),
      }));
      setNotice(`${updated.name} was ${updated.isActive ? "activated" : "deactivated"}.`);
      setStatusTarget(null);
    } catch (error) {
      setStatusError(getErrorMessage(error));
    } finally {
      setStatusSaving(false);
    }
  };

  const { users, pagination } = result;
  const hasFilters = Boolean(search || status);

  return (
    <>
      <PageHeader
        title="Admins"
        subtitle="People with full access to the dashboard. Agents are managed on the Agents page."
        actions={<Button onClick={() => setForm({ open: true, user: null })}>+ Add admin</Button>}
      />

      <Alert tone="success" className="mb-4">
        {notice}
      </Alert>

      {/* Filters */}
      <div className="mb-4 flex flex-wrap gap-2.5">
        <label className="flex min-h-11 basis-full items-center sm:flex-[1_1_260px] gap-2 rounded-md border border-field bg-white px-3 text-muted">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
          <span className="sr-only">Search admins</span>
          <input
            type="search"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            placeholder="Search name, email or phone"
            className="w-full border-0 bg-transparent text-ink outline-none"
          />
        </label>

        <select aria-label="Filter by status" value={status} onChange={changeFilter(setStatus)} className={filterClass}>
          <option value="">Active and inactive</option>
          <option value="active">Active only</option>
          <option value="inactive">Inactive only</option>
        </select>
      </div>

      {/* Table */}
      <section className="overflow-hidden rounded-[10px] border border-line bg-white">
        {loadError ? (
          <div className="flex flex-col items-start gap-3 p-6">
            <Alert>{loadError}</Alert>
            <Button variant="secondary" onClick={() => setReloadKey((key) => key + 1)}>
              Try again
            </Button>
          </div>
        ) : loading && users.length === 0 ? (
          <p className="flex items-center gap-2 p-6 text-muted" role="status">
            <Spinner size={18} /> Loading admins…
          </p>
        ) : users.length === 0 ? (
          <div className="p-8 text-center">
            <p className="font-semibold">{hasFilters ? "No admins match these filters" : "No admins yet"}</p>
            <p className="mt-1 text-muted">
              {hasFilters ? "Try a different search or clear the filters." : "Add an admin to share the work."}
            </p>
          </div>
        ) : (
          <>
          {/* Phones: one card per user */}
          <ul className={`divide-y divide-line-soft md:hidden ${loading ? "opacity-60" : ""}`} aria-busy={loading} data-testid="user-cards">
            {users.map((u) => {
              const isSelf = u._id === currentUser._id;
              return (
                <li key={u._id} className="p-4 text-[13px]">
                  <p className="break-words text-[14px] font-semibold text-ink">
                    {u.name} {isSelf && <span className="font-normal text-muted">(you)</span>}
                  </p>
                  <p className="break-all text-muted">{u.email}</p>
                  <p className="tabular-nums text-ink-soft">{formatPhone(u.phone) || "No phone"}</p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    <Badge tone={u.isActive ? "green" : "brass"}>{u.isActive ? "Active" : "Inactive"}</Badge>
                  </div>
                  <p className="mt-2 text-muted">Last login: {u.lastLoginAt ? formatDateTime(u.lastLoginAt) : "Never"}</p>
                  <div className="mt-3 flex gap-2">
                    <Button variant="secondary" className="flex-1" onClick={() => setForm({ open: true, user: u })}>
                      Edit
                    </Button>
                    {!isSelf && (
                      <Button
                        variant="secondary"
                        className={`flex-1 ${u.isActive ? "!text-error" : ""}`}
                        onClick={() => {
                          setStatusError("");
                          setStatusTarget(u);
                        }}
                      >
                        {u.isActive ? "Deactivate" : "Activate"}
                      </Button>
                    )}
                    {!isSelf && (
                      <Button variant="danger" className="flex-1" onClick={() => openDelete(u)}>
                        Delete
                      </Button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>

          {/* Tablets and computers: table */}
          {/* relative: keeps the hidden "Actions" label inside this scroll box */}
          <div className={`relative hidden overflow-x-auto md:block ${loading ? "opacity-60" : ""}`} aria-busy={loading}>
            <table className="w-full border-collapse text-[13px]">
              <thead className="bg-subtle text-[11px] uppercase tracking-[0.05em] text-muted">
                <tr>
                  {["Admin", "Phone", "Status", "Last login", ""].map((heading, i) => (
                    <th key={i} scope="col" className="whitespace-nowrap border-b border-line-soft px-4 py-3 text-left font-semibold">
                      {heading || <span className="sr-only">Actions</span>}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {users.map((u) => {
                  const isSelf = u._id === currentUser._id;
                  return (
                    <tr key={u._id} className="border-b border-line-soft last:border-0">
                      <td className="px-4 py-3">
                        <p className="font-semibold text-ink">
                          {u.name} {isSelf && <span className="font-normal text-muted">(you)</span>}
                        </p>
                        <p className="text-muted">{u.email}</p>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 tabular-nums">{formatPhone(u.phone) || "—"}</td>

                      <td className="px-4 py-3">
                        <Badge tone={u.isActive ? "green" : "brass"}>{u.isActive ? "Active" : "Inactive"}</Badge>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-ink-soft">
                        {u.lastLoginAt ? formatDateTime(u.lastLoginAt) : "Never"}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2 text-right">
                        <Button variant="link" onClick={() => setForm({ open: true, user: u })}>
                          Edit
                        </Button>
                        {!isSelf && (
                          <Button
                            variant="link"
                            className={u.isActive ? "!text-error" : ""}
                            onClick={() => {
                              setStatusError("");
                              setStatusTarget(u);
                            }}
                          >
                            {u.isActive ? "Deactivate" : "Activate"}
                          </Button>
                        )}
                        {!isSelf && (
                          <Button variant="link" className="!text-error" onClick={() => openDelete(u)}>
                            Delete
                          </Button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          </>
        )}
      </section>

      {/* Pagination */}
      {pagination && pagination.total > 0 && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-muted">
          <p>
            Showing {(pagination.page - 1) * pagination.limit + 1}–
            {Math.min(pagination.page * pagination.limit, pagination.total)} of {pagination.total}
          </p>
          <div className="flex gap-2">
            <Button variant="secondary" disabled={page <= 1 || loading} onClick={() => setPage((p) => p - 1)}>
              Previous
            </Button>
            <Button
              variant="secondary"
              disabled={page >= pagination.totalPages || loading}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      )}

      <UserFormModal
        key={form.user?._id ?? "new"} // a fresh form (with the right rules) for "add" vs each "edit"
        open={form.open}
        user={form.user}
        currentUserId={currentUser._id}
        adminOnly
        onClose={() => setForm({ open: false, user: null })}
        onSaved={handleSaved}
      />

      <DeactivateAgentDialog
        mode="delete"
        agent={deleteTarget?.role === "agent" ? deleteTarget : null}
        onClose={() => setDeleteTarget(null)}
        onDone={({ agent, moved, movedLeads, movedVisits }) => afterDelete(agent.name, moved, movedLeads, movedVisits)}
      />
      <ConfirmDialog
        open={deleteTarget?.role === "admin"}
        title="Delete admin permanently?"
        message={`${deleteTarget?.name}'s account will be deleted for good. This cannot be undone.`}
        confirmLabel="Delete permanently"
        danger
        loading={deleteState.saving}
        error={deleteState.error}
        onConfirm={confirmDeleteAdmin}
        onClose={() => !deleteState.saving && setDeleteTarget(null)}
      />

      <DeactivateAgentDialog
        agent={agentToDeactivate}
        onClose={() => setAgentToDeactivate(null)}
        onDone={({ agent, moved, movedLeads, movedVisits }) => {
          setAgentToDeactivate(null);
          setNotice(`${agent.name} was deactivated.${handOverText(moved, movedLeads, movedVisits)}`);
          setReloadKey((key) => key + 1);
        }}
      />

      <ConfirmDialog
        open={Boolean(statusTarget)}
        title={statusTarget?.isActive ? "Deactivate admin?" : "Activate admin?"}
        message={
          statusTarget?.isActive
            ? `${statusTarget?.name} will be logged out immediately and won't be able to log in until reactivated.`
            : `${statusTarget?.name} will be able to log in again.`
        }
        confirmLabel={statusTarget?.isActive ? "Deactivate" : "Activate"}
        danger={statusTarget?.isActive}
        loading={statusSaving}
        error={statusError}
        onConfirm={confirmStatusChange}
        onClose={() => !statusSaving && setStatusTarget(null)}
      />
    </>
  );
}
