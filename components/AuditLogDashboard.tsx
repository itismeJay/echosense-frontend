"use client";

import {
  useCallback,
  useEffect,
  useState,
} from "react";
import {
  usePathname,
  useRouter,
  useSearchParams,
} from "next/navigation";
import {
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Download,
  RefreshCw,
  Search,
  X,
} from "lucide-react";
import AccessibleDialog from "@/components/AccessibleDialog";
import {
  auditFiltersFromSearchParams,
  auditFiltersToSearchParams,
  DEFAULT_AUDIT_FILTERS,
  auditItemName,
  formatAuditAction,
  formatAuditRole,
  sanitizeAuditMetadata,
} from "@/lib/audit-log";
import {
  ApiError,
  exportAuditLogs,
  getAuditLogs,
} from "@/lib/api";
import { formatTimestamp } from "@/lib/format";
import { plainLabel } from "@/lib/labels";
import { usePeopleNames } from "@/lib/usePeopleNames";
import type {
  AuditLog,
  AuditLogFilters,
  AuditLogListResponse,
  AuditLogStatus,
} from "@/lib/types";

function AuditTimestamp({
  value,
  recordId,
}: {
  value: string | null;
  recordId: string;
}) {
  const timestamp =
    value && !Number.isNaN(Date.parse(value)) ? Date.parse(value) : null;
  const label = formatTimestamp(value, {
    recordId,
    field: "done_at",
  });

  if (timestamp === null) {
    return (
      <span className="font-semibold text-sev-medium">
        {label}
      </span>
    );
  }

  return <time dateTime={new Date(timestamp).toISOString()}>{label}</time>;
}

function StatusBadge({ status }: { status: AuditLogStatus | null }) {
  if (status === "SUCCESS") {
    return (
      <span className="inline-flex rounded-tag border border-line-strong bg-surface px-2.5 py-1 text-xs font-semibold text-ink">
        Success
      </span>
    );
  }
  if (status === "FAILURE") {
    return (
      <span className="inline-flex rounded-tag border border-danger/40 bg-danger-bg px-2.5 py-1 text-xs font-semibold text-danger">
        Failure
      </span>
    );
  }
  return (
    <span className="inline-flex rounded-tag border border-line bg-surface px-2.5 py-1 text-xs font-semibold text-muted">
      Status unavailable
    </span>
  );
}

function DetailItem({
  label,
  children,
  fullWidth = false,
}: {
  label: string;
  children: React.ReactNode;
  fullWidth?: boolean;
}) {
  return (
    <div
      className={`rounded-control border border-line bg-surface p-3   ${
        fullWidth ? "sm:col-span-2" : ""
      }`}
    >
      <dt className="text-xs font-semibold text-muted">
        {label}
      </dt>
      <dd className="mt-1 break-words text-sm text-ink">
        {children}
      </dd>
    </div>
  );
}

function MetadataDetails({
  metadata,
}: {
  metadata: Record<string, unknown> | null;
}) {
  if (!metadata || Object.keys(metadata).length === 0) {
    return (
      <p className="text-sm text-muted">
        No metadata is available.
      </p>
    );
  }

  const safeMetadata = sanitizeAuditMetadata(metadata) as Record<
    string,
    unknown
  >;

  return (
    <div>
      <dl className="space-y-2">
        {Object.entries(safeMetadata).map(([key, value]) => (
          <div
            key={key}
            className="rounded-control border border-line bg-bg p-3"
          >
            <dt className="break-all text-xs font-semibold text-muted">
              {key}
            </dt>
            <dd className="mt-1">
              <pre className="whitespace-pre-wrap break-all font-mono text-xs leading-5 text-ink">
                {typeof value === "string"
                  ? value
                  : JSON.stringify(value, null, 2)}
              </pre>
            </dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 text-xs text-muted">
        Sensitive metadata keys are redacted in this view and in CSV exports.
      </p>
    </div>
  );
}

function AuditLogSkeleton() {
  return (
    <div role="status" aria-label="Loading audit history" className="space-y-3">
      <span className="sr-only">Loading audit history</span>
      {[0, 1, 2, 3, 4].map((item) => (
        <div
          key={item}
          className="h-20 animate-pulse rounded-panel border border-line bg-bg"
        />
      ))}
    </div>
  );
}

function hasSelectedFilters(filters: AuditLogFilters): boolean {
  return (
    Boolean(filters.search) ||
    Boolean(filters.done_by_email) ||
    Boolean(filters.done_by_role) ||
    Boolean(filters.action_done) ||
    Boolean(filters.affected_item_type) ||
    Boolean(filters.result) ||
    Boolean(filters.date_from) ||
    Boolean(filters.date_to) ||
    filters.sort_order !== "desc"
  );
}

export default function AuditLogDashboard() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const personName = usePeopleNames();
  const [page, setPage] = useState<AuditLogListResponse | null>(null);
  const [filters, setFilters] = useState<AuditLogFilters>(() =>
    auditFiltersFromSearchParams(searchParams)
  );
  const [searchInput, setSearchInput] = useState(filters.search);
  const [loading, setLoading] = useState(true);
  const [errorStatus, setErrorStatus] = useState<number | null>(null);
  const [selectedLog, setSelectedLog] = useState<AuditLog | null>(null);
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState(false);


  const replaceFilterUrl = useCallback(
    (nextFilters: AuditLogFilters) => {
      const query = auditFiltersToSearchParams(nextFilters).toString();
      router.replace(query ? `${pathname}?${query}` : pathname, {
        scroll: false,
      });
    },
    [pathname, router]
  );

  const updateFilters = useCallback(
    (
      patch: Partial<AuditLogFilters>,
      options: { resetPage?: boolean } = { resetPage: true }
    ) => {
      const nextFilters = {
        ...filters,
        ...patch,
        page: options.resetPage === false ? patch.page ?? filters.page : 1,
      };
      setFilters(nextFilters);
      replaceFilterUrl(nextFilters);
    },
    [filters, replaceFilterUrl]
  );

  useEffect(() => {
    if (searchInput === filters.search) return;
    const timer = setTimeout(() => {
      updateFilters({ search: searchInput });
    }, 400);
    return () => clearTimeout(timer);
  }, [filters.search, searchInput, updateFilters]);

  const loadLogs = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setErrorStatus(null);
    try {
      const response = await getAuditLogs(filters, signal);
      setPage(response);
      setLastUpdated(new Date().toISOString());
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      setPage(null);
      setErrorStatus(error instanceof ApiError ? error.status : 500);
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => {
      void loadLogs(controller.signal);
    }, 0);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [loadLogs]);

  const activeFilters = hasSelectedFilters(filters);
  const records = page?.items ?? [];

  const resetFilters = () => {
    setSearchInput("");
    setFilters(DEFAULT_AUDIT_FILTERS);
    replaceFilterUrl(DEFAULT_AUDIT_FILTERS);
  };

  const handleExport = async () => {
    if (exporting || !page || page.total === 0) return;
    setExporting(true);
    setExportError(false);
    try {
      const { blob, filename } = await exportAuditLogs(filters);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download =
        filename ??
        `echosense-audit-history-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 0);
    } catch {
      setExportError(true);
    } finally {
      setExporting(false);
    }
  };


  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p id="audit-export-help" className="max-w-2xl text-body text-muted">
          Sign-ins, account changes and setting changes. This history can&apos;t be edited. Download CSV includes every
          record matching the filters, not only this page.
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void loadLogs()}
            disabled={loading}
            className="inline-flex min-h-11 items-center gap-2 rounded-control border border-line-strong bg-bg px-4 text-body font-medium text-ink hover:bg-surface disabled:cursor-not-allowed disabled:opacity-50"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} aria-hidden="true" />
            Refresh
          </button>
          <button
            type="button"
            onClick={() => void handleExport()}
            disabled={loading || exporting || !page || page.total === 0}
            aria-describedby="audit-export-help"
            className="inline-flex min-h-11 items-center gap-2 rounded-control border border-line-strong bg-bg px-4 text-body font-medium text-ink hover:bg-surface disabled:cursor-not-allowed disabled:opacity-50"
          >
            {exporting ? (
              <RefreshCw className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Download className="h-4 w-4" aria-hidden="true" />
            )}
            {exporting ? "Preparing…" : "Download CSV"}
          </button>
        </div>
      </div>
      {exportError && (
        <p role="alert" className="mb-4 text-body font-medium text-danger">
          The CSV couldn&apos;t be prepared. Try again, or narrow the filters.
        </p>
      )}

      <section
        aria-labelledby="audit-filters-heading"
        className="rounded-panel border border-line bg-bg p-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2
            id="audit-filters-heading"
            className="text-base font-semibold text-ink"
          >
            Filters
          </h2>
          {activeFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex min-h-11 items-center gap-2 rounded-control px-3 py-2 text-sm font-semibold text-link hover:bg-surface"
            >
              <X className="h-4 w-4" aria-hidden="true" />
              Reset filters
            </button>
          )}
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <div className="sm:col-span-2">
            <label
              htmlFor="audit-search"
              className="mb-1.5 block text-sm font-semibold text-ink"
            >
              Search
            </label>
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
                aria-hidden="true"
              />
              <input
                id="audit-search"
                type="search"
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                placeholder="Search email, action, affected item"
                className="min-h-11 w-full rounded-control border border-line-strong bg-bg py-2 pl-10 pr-11 text-sm text-ink placeholder:text-muted"
              />
              {searchInput && (
                <button
                  type="button"
                  onClick={() => setSearchInput("")}
                  aria-label="Clear audit history search"
                  className="absolute right-0 top-1/2 flex min-h-11 min-w-11 -translate-y-1/2 items-center justify-center rounded-control text-muted hover:text-ink"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </div>
            <p className="mt-1.5 text-xs text-muted">
              Search updates after a short pause and resets to page 1.
            </p>
          </div>

          <div>
            <label
              htmlFor="audit-date-from"
              className="mb-1.5 block text-sm font-semibold text-ink"
            >
              Date from
            </label>
            <input
              id="audit-date-from"
              type="date"
              value={filters.date_from}
              max={filters.date_to || undefined}
              onChange={(event) =>
                updateFilters({ date_from: event.target.value })
              }
              className="min-h-11 w-full rounded-control border border-line-strong bg-bg px-3 py-2 text-sm text-ink"
            />
          </div>

          <div>
            <label
              htmlFor="audit-date-to"
              className="mb-1.5 block text-sm font-semibold text-ink"
            >
              Date to
            </label>
            <input
              id="audit-date-to"
              type="date"
              value={filters.date_to}
              min={filters.date_from || undefined}
              onChange={(event) =>
                updateFilters({ date_to: event.target.value })
              }
              className="min-h-11 w-full rounded-control border border-line-strong bg-bg px-3 py-2 text-sm text-ink"
            />
          </div>

          <div>
            <label
              htmlFor="audit-role"
              className="mb-1.5 block text-sm font-semibold text-ink"
            >
              Role
            </label>
            <select
              id="audit-role"
              value={filters.done_by_role}
              onChange={(event) =>
                updateFilters({ done_by_role: event.target.value })
              }
              className="min-h-11 w-full rounded-control border border-line-strong bg-bg px-3 py-2 text-sm text-ink"
            >
              <option value="">All roles</option>
              <option value="admin">School administrator</option>
              <option value="staff">Teacher</option>
              <option value="counselor">Guidance counselor</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="audit-status"
              className="mb-1.5 block text-sm font-semibold text-ink"
            >
              Result
            </label>
            <select
              id="audit-status"
              value={filters.result}
              onChange={(event) =>
                updateFilters({
                  result: event.target.value as AuditLogStatus | "",
                })
              }
              className="min-h-11 w-full rounded-control border border-line-strong bg-bg px-3 py-2 text-sm text-ink"
            >
              <option value="">All statuses</option>
              <option value="SUCCESS">Success</option>
              <option value="FAILURE">Failure</option>
            </select>
          </div>
        </div>

        <details
          className="group mt-4 border-t border-line pt-3"
          open={Boolean(filters.done_by_email || filters.action_done || filters.affected_item_type || filters.sort_order !== "desc")}
        >
          <summary className="inline-flex min-h-11 cursor-pointer items-center gap-1 rounded-control px-1 text-body font-medium text-ink">
            <ChevronRight className="h-4 w-4 transition-transform group-open:rotate-90" aria-hidden="true" />
            More filters
          </summary>
          <div className="mt-3 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div>
              <label
                htmlFor="audit-user"
                className="mb-1.5 block text-sm font-semibold text-ink"
              >
                Done by (email)
              </label>
              <input
                id="audit-user"
                type="text"
                value={filters.done_by_email}
                onChange={(event) =>
                  updateFilters({ done_by_email: event.target.value })
                }
                placeholder="admin@school.edu"
                className="min-h-11 w-full rounded-control border border-line-strong bg-bg px-3 py-2 text-sm text-ink"
              />
            </div>

            <div>
              <label
                htmlFor="audit-action"
                className="mb-1.5 block text-sm font-semibold text-ink"
              >
                Action
              </label>
              <input
                id="audit-action"
                type="text"
                value={filters.action_done}
                onChange={(event) =>
                  updateFilters({ action_done: event.target.value })
                }
                placeholder="Part of the action name"
                className="min-h-11 w-full rounded-control border border-line-strong bg-bg px-3 py-2 text-sm text-ink"
              />
            </div>

            <div>
              <label
                htmlFor="audit-resource"
                className="mb-1.5 block text-sm font-semibold text-ink"
              >
                Affected item
              </label>
              <input
                id="audit-resource"
                type="text"
                value={filters.affected_item_type}
                onChange={(event) =>
                  updateFilters({ affected_item_type: event.target.value })
                }
                placeholder="For example, classroom"
                className="min-h-11 w-full rounded-control border border-line-strong bg-bg px-3 py-2 text-sm text-ink"
              />
            </div>

            <div>
              <label
                htmlFor="audit-sort"
                className="mb-1.5 block text-sm font-semibold text-ink"
              >
                Sort order
              </label>
              <select
                id="audit-sort"
                value={filters.sort_order}
                onChange={(event) =>
                  updateFilters({
                    sort_order: event.target.value as "asc" | "desc",
                  })
                }
                className="min-h-11 w-full rounded-control border border-line-strong bg-bg px-3 py-2 text-sm text-ink"
              >
                <option value="desc">Newest first</option>
                <option value="asc">Oldest first</option>
              </select>
            </div>

          </div>
        </details>
      </section>

      <section className="mt-5" aria-labelledby="audit-results-heading">
        <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2
              id="audit-results-heading"
              className="font-semibold text-ink"
            >
              Recorded activity
            </h2>
            <p
              className="mt-1 text-sm text-muted"
              aria-live="polite"
            >
              {loading
                ? "Loading records…"
                : `${page?.total ?? 0} matching record${
                    page?.total === 1 ? "" : "s"
                  }`}
            </p>
          </div>
          {lastUpdated && !loading && (
            <p className="text-xs text-muted">
              Refreshed {formatTimestamp(lastUpdated)}
            </p>
          )}
        </div>

        {loading ? (
          <AuditLogSkeleton />
        ) : errorStatus !== null ? (
          <div
            role="alert"
            className="rounded-panel border border-danger/40 bg-danger-bg p-6"
          >
            <h3 className="font-semibold text-ink">
              {errorStatus === 403
                ? "You do not have permission to view audit history."
                : "We couldn't load audit history."}
            </h3>
            <p className="mt-2 text-sm text-danger">
              {errorStatus === 403
                ? "Sign in with an administrator account."
                : "Check the connection and try again."}
            </p>
            <button
              type="button"
              onClick={() => void loadLogs()}
              className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-control bg-danger px-4 py-2.5 text-sm font-semibold text-danger-ink hover:opacity-90 focus-visible:ring-offset-2"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Retry
            </button>
          </div>
        ) : records.length === 0 ? (
          <div className="rounded-panel border border-line bg-bg p-8 text-center">
            <ClipboardList
              className="mx-auto h-8 w-8 text-muted"
              aria-hidden="true"
            />
            <h3 className="mt-3 font-semibold text-ink">
              {activeFilters
                ? "No audit activity was found for the selected filters."
                : "No audit activity has been recorded yet."}
            </h3>
          </div>
        ) : (
          <>
            <div className="hidden rounded-panel border border-line bg-bg xl:block">
              <table className="w-full table-fixed border-collapse text-left text-small">
                <caption className="sr-only">
                  Administrative audit history with a dedicated details action
                  for each record.
                </caption>
                <thead className="sticky top-14 z-10 bg-surface text-ink [&_th:first-child]:rounded-tl-panel [&_th:last-child]:rounded-tr-panel">
                  <tr>
                    <th scope="col" className="w-44 px-3 py-2.5 font-medium">
                      Date and time
                    </th>
                    <th scope="col" className="w-60 px-3 py-2.5 font-medium">
                      Done by
                    </th>
                    <th
                      scope="col"
                      className="hidden w-32 px-3 py-2.5 font-medium xl:table-cell"
                    >
                      Role
                    </th>
                    <th scope="col" className="w-32 px-3 py-2.5 font-medium">
                      Action
                    </th>
                    <th scope="col" className="w-40 px-3 py-2.5 font-medium">
                      Affected item
                    </th>
                    <th scope="col" className="w-28 px-3 py-2.5 font-medium">
                      Result
                    </th>
                    <th scope="col" className="w-24 px-3 py-2.5 font-medium">
                      <span className="sr-only">Details</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line [&>tr:nth-child(even)]:bg-surface/50">
                  {records.map((log) => (
                    <tr
                      key={log.id}
                      className="align-top hover:bg-surface"
                    >
                      <td className="px-3 py-2.5 text-ink">
                        <AuditTimestamp
                          value={log.done_at}
                          recordId={log.id}
                        />
                      </td>
                      <td className="truncate px-3 py-2.5 font-medium text-ink" title={log.done_by_email ?? undefined}>
                        {personName(log.done_by_email) ?? log.done_by_email ?? "Unknown user"}
                      </td>
                      <td className="hidden px-3 py-2.5 text-ink xl:table-cell">
                        {formatAuditRole(log.done_by_role)}
                      </td>
                      <td className="px-3 py-2.5">
                        <span className="font-medium text-ink">
                          {formatAuditAction(log.action_done)}
                        </span>
                      </td>
                      <td className="break-words px-3 py-2.5 text-ink">
                        {plainLabel(log.affected_item_type)}
                        {auditItemName(plainLabel(log.affected_item_type), log.affected_item_name) ? (
                          <span className="block text-muted">
                            {auditItemName(plainLabel(log.affected_item_type), log.affected_item_name)}
                          </span>
                        ) : null}
                      </td>
                      <td className="px-3 py-2.5">
                        <StatusBadge status={log.result} />
                      </td>
                      <td className="px-3 py-2.5">
                        <button
                          type="button"
                          onClick={() => setSelectedLog(log)}
                          className="inline-flex min-h-11 items-center gap-1 rounded-control px-3 py-2 font-semibold text-link hover:bg-surface"
                          aria-label={`View details for ${formatAuditAction(
                            log.action_done
                          )} audit record ${log.id}`}
                        >
                          View
                          <ChevronRight
                            className="h-4 w-4"
                            aria-hidden="true"
                          />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="grid gap-3 xl:hidden" aria-label="Audit records">
              {records.map((log) => (
                <article
                  key={log.id}
                  className="rounded-panel border border-line bg-bg p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <span className="inline-flex rounded-full bg-surface px-2.5 py-1 text-xs font-semibold text-ink">
                        {formatAuditAction(log.action_done)}
                      </span>
                      <h3 className="mt-3 break-words font-semibold text-ink">
                        {plainLabel(log.affected_item_type)}
                      </h3>
                    </div>
                    <StatusBadge status={log.result} />
                  </div>
                  <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
                    <div>
                      <dt className="text-xs font-semibold text-muted">
                        Date and time
                      </dt>
                      <dd className="mt-1 text-ink">
                        <AuditTimestamp
                          value={log.done_at}
                          recordId={log.id}
                        />
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs font-semibold text-muted">
                        Done by
                      </dt>
                      <dd className="mt-1 break-words text-ink">
                        {personName(log.done_by_email) ?? log.done_by_email ?? "Unknown user"}
                      </dd>
                    </div>
                  </dl>
                  <button
                    type="button"
                    onClick={() => setSelectedLog(log)}
                    className="mt-4 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-control border border-line px-4 py-2 text-sm font-semibold text-link hover:bg-surface"
                  >
                    View details
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </article>
              ))}
            </div>

            <nav
              aria-label="Audit history pagination"
              className="mt-4 flex flex-col gap-3 rounded-panel border border-line bg-bg p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="text-sm text-muted">
                Page <strong>{page?.page ?? 1}</strong> of{" "}
                <strong>{Math.max(1, page?.total_pages ?? 0)}</strong> ·{" "}
                <strong>{page?.total ?? 0}</strong> matching record
                {page?.total === 1 ? "" : "s"}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <label
                  htmlFor="audit-page-size"
                  className="text-sm font-semibold text-ink"
                >
                  Per page
                </label>
                <select
                  id="audit-page-size"
                  value={filters.page_size}
                  onChange={(event) =>
                    updateFilters({
                      page_size: Number(event.target.value),
                    })
                  }
                  className="min-h-11 rounded-control border border-line-strong bg-bg px-3 py-2 text-sm text-ink"
                >
                  <option value={10}>10</option>
                  <option value={25}>25</option>
                  <option value={50}>50</option>
                </select>
                <button
                  type="button"
                  onClick={() =>
                    updateFilters(
                      { page: (page?.page ?? 1) - 1 },
                      { resetPage: false }
                    )
                  }
                  disabled={!page || page.page === 1}
                  aria-label="Go to previous audit history page"
                  className="inline-flex min-h-11 items-center gap-1 rounded-control border border-line-strong px-3 py-2 text-sm font-semibold text-ink hover:bg-surface disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  Previous
                </button>
                <button
                  type="button"
                  onClick={() =>
                    updateFilters(
                      { page: (page?.page ?? 1) + 1 },
                      { resetPage: false }
                    )
                  }
                  disabled={
                    !page ||
                    page.total_pages === 0 ||
                    page.page >= page.total_pages
                  }
                  aria-label="Go to next audit history page"
                  className="inline-flex min-h-11 items-center gap-1 rounded-control border border-line-strong px-3 py-2 text-sm font-semibold text-ink hover:bg-surface disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Next
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </nav>
          </>
        )}
      </section>

      {selectedLog && (
        <AccessibleDialog
          title="Audit record details"
          description="This record can't be edited."
          onClose={() => setSelectedLog(null)}
          size="large"
        >
          <dl className="grid gap-3 sm:grid-cols-2">
            <DetailItem label="Date and time">
              <AuditTimestamp
                value={selectedLog.done_at}
                recordId={selectedLog.id}
              />
            </DetailItem>
            {personName(selectedLog.done_by_email) && (
              <DetailItem label="Done by">{personName(selectedLog.done_by_email)}</DetailItem>
            )}
            <DetailItem label="Done by (email)">
              {selectedLog.done_by_email ?? "Unknown user"}
            </DetailItem>
            <DetailItem label="Role">
              {formatAuditRole(selectedLog.done_by_role)}
            </DetailItem>
            <DetailItem label="Action">
              <span className="font-semibold">
                {formatAuditAction(selectedLog.action_done)}
              </span>
            </DetailItem>
            <DetailItem label="Affected item">{plainLabel(selectedLog.affected_item_type)}</DetailItem>
            <DetailItem label="Affected item name">
              {selectedLog.affected_item_name ?? "—"}
            </DetailItem>
            <DetailItem label="Result">
              <StatusBadge status={selectedLog.result} />
            </DetailItem>
            <DetailItem label="Details" fullWidth>
              {selectedLog.details ?? "No additional details"}
            </DetailItem>
          </dl>
          <details className="group mt-4">
            <summary className="inline-flex min-h-11 cursor-pointer items-center gap-1 rounded-control px-1 text-body font-medium text-ink">
              <ChevronRight className="h-4 w-4 transition-transform group-open:rotate-90" aria-hidden="true" />
              Technical details
            </summary>
            <dl className="mt-3 grid gap-3 sm:grid-cols-2">
              <DetailItem label="Action code">
                <span className="font-mono">{selectedLog.action_done}</span>
              </DetailItem>
              <DetailItem label="Date and time (UTC)">
                {selectedLog.done_at ?? "Not available"}
              </DetailItem>
              <DetailItem label="Done by (user ID)">
                {selectedLog.done_by_user_id ?? "Not available"}
              </DetailItem>
              <DetailItem label="Affected item ID">
                {selectedLog.affected_item_id ?? "Not available"}
              </DetailItem>
              <DetailItem label="IP address">
                {selectedLog.ip_address ?? "Not available"}
              </DetailItem>
              <DetailItem label="Request ID">
                {selectedLog.request_id ?? "Not available"}
              </DetailItem>
              <DetailItem label="Browser or app" fullWidth>
                {selectedLog.browser_or_app ?? "Not available"}
              </DetailItem>
              <DetailItem label="Saved at" fullWidth>
                {selectedLog.saved_at
                  ? formatTimestamp(selectedLog.saved_at, {
                      recordId: selectedLog.id,
                      field: "saved_at",
                    })
                  : "Not available"}
              </DetailItem>
              <DetailItem label="Extra details" fullWidth>
                <MetadataDetails metadata={selectedLog.extra_details} />
              </DetailItem>
            </dl>
          </details>
        </AccessibleDialog>
      )}
    </div>
  );
}
