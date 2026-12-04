"use client";

// C5: generate a report for a day, week, month or custom range, preview it, then download
// (PDF, Excel) or print. Counts and words only, no names (backend docs/reports.md).

import { useState } from "react";
import toast from "react-hot-toast";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { DoorOpen, FileSpreadsheet, FileText, Inbox, Printer } from "lucide-react";
import { LevelTotals, RiskBadge, TopWords } from "@/components/dashboard/parts";
import { SectionError } from "@/components/dashboard/RoomDashboard";
import { useLoad } from "@/components/dashboard/useLoad";
import { Button, EmptyState, LoadingRows, Note, Page, PageHeader, Panel, inputClass, labelClass, selectClass } from "@/components/ui";
import { accessRoleOf } from "@/lib/access";
import { ApiError, downloadReportFile, getReportSummary, getRoomRisk } from "@/lib/api";
import { useCurrentUser } from "@/lib/auth";
import { rangeFor, rangeQuery, rankRooms } from "@/lib/dashboard";
import {
  PERIOD_OPTIONS,
  categoryLabel,
  defaultPeriodInput,
  falseAlertRateText,
  formatGenerated,
  periodProblem,
  reportFilename,
  reportQuery,
  scopeOptionsFor,
  trendHeading,
  type PeriodInput,
  type ReportFormat,
  type ReportSummary,
} from "@/lib/reports";

export default function ReportsPage() {
  const user = useCurrentUser();
  const role = accessRoleOf(user);
  const isTeacher = role === "staff";
  const [input, setInput] = useState<PeriodInput>(() => defaultPeriodInput());
  const [picked, setPicked] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);
  const [report, setReport] = useState<{ data: ReportSummary; query: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [downloading, setDownloading] = useState<ReportFormat | "print" | null>(null);

  // Rooms for the picker: a teacher's own rooms, or every room in the school.
  const roomsQuery = rangeQuery(rangeFor("this_week"));
  const rooms = useLoad(role ? `report-rooms:${roomsQuery}` : null, () => getRoomRisk(roomsQuery));
  const options = scopeOptionsFor(role, rooms.data?.rooms ?? []);
  const scope = options.find((option) => option.value === picked) ?? options[0] ?? null;

  const generate = async (event: React.FormEvent) => {
    event.preventDefault();
    const problem = periodProblem(input);
    if (problem) {
      setError(problem);
      return;
    }
    const query = reportQuery(input, scope?.value || null);
    setGenerating(true);
    setError(null);
    try {
      setReport({ data: await getReportSummary(query), query });
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "The report couldn't be made. Try again.");
    } finally {
      setGenerating(false);
    }
  };

  const download = async (format: ReportFormat, print = false) => {
    if (!report) return;
    // Open the tab now, while the click still counts, so the browser doesn't block it.
    const tab = print ? window.open("", "_blank") : null;
    setDownloading(print ? "print" : format);
    try {
      const { blob, disposition } = await downloadReportFile(report.query, format);
      const url = URL.createObjectURL(blob);
      if (tab) {
        tab.location.href = url;
      } else {
        const link = document.createElement("a");
        link.href = url;
        link.download = reportFilename(disposition, report.data, format);
        document.body.appendChild(link);
        link.click();
        link.remove();
      }
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (caught) {
      tab?.close();
      toast.error(caught instanceof ApiError ? caught.message : "The file couldn't be downloaded. Try again.");
    } finally {
      setDownloading(null);
    }
  };

  const noRooms = isTeacher && !rooms.loading && rooms.errorStatus === null && options.length === 0;

  return (
    <Page>
      <PageHeader
        title="Reports"
        description="Make a report of alert counts for a period, then download or print it. Reports show counts and words only, never names."
      />

      {noRooms ? (
        <Panel bodyClassName="">
          <EmptyState title="No classroom assigned to you" icon={DoorOpen}>
            Ask your school admin to assign your classroom. Your reports appear here after that.
          </EmptyState>
        </Panel>
      ) : (
        <Panel bodyClassName="p-4 sm:p-5">
          <form onSubmit={generate} className="flex flex-wrap items-end gap-x-4 gap-y-3">
            <div>
              <p className={labelClass} id="period-label">
                Period
              </p>
              <div role="group" aria-labelledby="period-label" className="mt-1.5 inline-flex flex-wrap rounded-control border border-line-strong bg-bg p-0.5">
                {PERIOD_OPTIONS.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={input.period === option.value}
                    onClick={() => setInput({ ...input, period: option.value })}
                    className={`min-h-10 rounded-[6px] px-3 text-body font-medium ${
                      input.period === option.value ? "bg-ink text-bg" : "text-muted hover:text-ink"
                    }`}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </div>

            <PeriodFields input={input} onChange={setInput} />

            <div className="w-full sm:w-56">
              <label htmlFor="report-scope" className={labelClass}>
                {isTeacher ? "Classroom" : "Report for"}
              </label>
              <select
                id="report-scope"
                value={scope?.value ?? ""}
                disabled={rooms.loading || options.length < 2}
                onChange={(e) => setPicked(e.target.value)}
                className={selectClass}
              >
                {rooms.loading && options.length === 0 && <option>Loading classrooms…</option>}
                {options.map((option) => (
                  <option key={option.value || "school"} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>

            <Button type="submit" variant="primary" icon={FileText} pending={generating} disabled={isTeacher && !scope}>
              Generate report
            </Button>
          </form>
          {error && (
            <p role="alert" className="mt-3 text-body text-danger">
              {error}
            </p>
          )}
        </Panel>
      )}

      <div className="mt-6">
        {generating && !report ? (
          <Panel bodyClassName="">
            <LoadingRows rows={4} label="Making the report" />
          </Panel>
        ) : report ? (
          <ReportPreview
            report={report.data}
            downloading={downloading}
            onDownload={(format) => void download(format)}
            onPrint={() => void download("pdf", true)}
          />
        ) : !noRooms && rooms.errorStatus !== null ? (
          <SectionError status={rooms.errorStatus} onRetry={rooms.reload} />
        ) : null}
      </div>
    </Page>
  );
}

function PeriodFields({ input, onChange }: { input: PeriodInput; onChange: (input: PeriodInput) => void }) {
  const field = (id: string, label: string, type: "date" | "week" | "month", key: keyof PeriodInput, extra?: { min?: string; max?: string }) => (
    <div>
      <label htmlFor={id} className={labelClass}>
        {label}
      </label>
      <input
        id={id}
        type={type}
        value={input[key]}
        {...extra}
        onChange={(e) => onChange({ ...input, [key]: e.target.value })}
        className={`${inputClass} w-44`}
      />
    </div>
  );
  if (input.period === "daily") return field("report-day", "Day", "date", "day");
  if (input.period === "weekly") return field("report-week", "Week", "week", "week");
  if (input.period === "monthly") return field("report-month", "Month", "month", "month");
  return (
    <>
      {field("report-from", "From", "date", "from", { max: input.to || undefined })}
      {field("report-to", "To", "date", "to", { min: input.from || undefined })}
    </>
  );
}

function ReportPreview({
  report,
  downloading,
  onDownload,
  onPrint,
}: {
  report: ReportSummary;
  downloading: ReportFormat | "print" | null;
  onDownload: (format: ReportFormat) => void;
  onPrint: () => void;
}) {
  const t = report.totals;
  const busy = downloading !== null;
  const categories = Object.entries(report.categories ?? {}).sort((a, b) => b[1] - a[1]);
  const perRoom = report.audience === "school" ? rankRooms(report.per_room ?? []) : [];
  const empty = t.total === 0;

  return (
    <article aria-labelledby="report-title" className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-4 rounded-panel border border-line bg-bg p-4 sm:p-5">
        <div className="min-w-0">
          <h2 id="report-title" className="text-title font-semibold text-ink">
            {report.title}
          </h2>
          <p className="mt-1 text-body text-muted">
            {report.scope_label} · {report.date_range_label}
          </p>
          <p className="num mt-3 text-body-lg font-semibold text-ink">
            {report.scope_label} as of {report.date_range_label}: {report.summary_line}
          </p>
          {report.generated_at && (
            <p className="mt-1 text-small text-muted">Generated {formatGenerated(report.generated_at)} (Philippine time)</p>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button icon={FileText} pending={downloading === "pdf"} disabled={busy} onClick={() => onDownload("pdf")}>
            Download PDF
          </Button>
          <Button icon={FileSpreadsheet} pending={downloading === "xlsx"} disabled={busy} onClick={() => onDownload("xlsx")}>
            Download Excel
          </Button>
          <Button icon={Printer} pending={downloading === "print"} disabled={busy} onClick={onPrint}>
            Print
          </Button>
        </div>
      </div>

      {empty && <Note icon={Inbox}>No alerts in this period.</Note>}

      <LevelTotals
        totals={{ low: t.low, medium: t.medium, high: t.high, total: t.total, actionNeeded: t.action_needed }}
      />

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Risk level" description="From the points of every alert in this period">
          <RiskBadge
            room={{ level: t.risk_level, level_label: t.risk_level_label, score: t.score, action_needed: t.action_needed, trend: t.trend }}
          />
        </Panel>
        <Panel title="Action needed" description="Serious alerts and whether someone has handled them">
          <dl className="grid grid-cols-3 gap-3">
            {[
              { label: "Need action", value: t.action_needed, tone: t.action_needed > 0 ? "text-sev-high" : "text-ink" },
              { label: "Acknowledged", value: t.acknowledged, tone: "text-ink" },
              { label: "Still open", value: t.open, tone: "text-ink" },
            ].map((item) => (
              <div key={item.label}>
                <dt className="text-small text-muted">{item.label}</dt>
                <dd className={`num text-figure font-semibold ${item.tone}`}>{item.value}</dd>
              </div>
            ))}
          </dl>
        </Panel>
      </div>

      {report.review_results && (
        <Panel title="Teacher review results" description="How often the system was wrong, based on teacher reviews.">
          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            {[
              { label: "Confirmed", value: report.review_results.confirmed },
              { label: "False alert", value: report.review_results.false_alert },
              { label: "Joking", value: report.review_results.joking },
              { label: "Misheard", value: report.review_results.misheard },
              { label: "Not reviewed", value: report.review_results.not_reviewed },
            ].map((item) => (
              <div key={item.label}>
                <dt className="text-small text-muted">{item.label}</dt>
                <dd className="num text-figure font-semibold text-ink">{item.value}</dd>
              </div>
            ))}
          </dl>
          <p className="num mt-4 text-body font-semibold text-ink">{falseAlertRateText(report.review_results.false_alert_rate)}</p>
        </Panel>
      )}

      <Panel title={trendHeading(report.trend_granularity)} description="High, Medium and Low alerts" bodyClassName="p-4 sm:p-5">
        {report.trend.length === 0 ? (
          <p className="text-body text-muted">No alerts in this period.</p>
        ) : (
          <TrendChart report={report} />
        )}
      </Panel>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Words heard most" description="Top 10, by level" bodyClassName="">
          {report.top_words.length === 0 ? (
            <p className="p-4 text-body text-muted sm:p-5">No words heard in this period.</p>
          ) : (
            <TopWords words={report.top_words} limit={10} />
          )}
        </Panel>
        <Panel title="Types of concern" bodyClassName="">
          {categories.length === 0 ? (
            <p className="p-4 text-body text-muted sm:p-5">No types of concern recorded in this period.</p>
          ) : (
            <ul className="divide-y divide-line">
              {categories.map(([name, count]) => (
                <li key={name} className="flex items-center justify-between px-4 py-2.5 text-body sm:px-5">
                  <span className="text-ink">{categoryLabel(name)}</span>
                  <span className="num font-semibold text-ink">{count}</span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      {report.audience === "school" && (
        <Panel title="Classrooms by risk" description="Riskiest first" bodyClassName="">
          {perRoom.length === 0 ? (
            <p className="p-4 text-body text-muted sm:p-5">No classrooms in this report.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-body">
                <thead className="border-b border-line text-small text-muted">
                  <tr>
                    <th scope="col" className="px-4 py-2.5 font-normal sm:px-5">Classroom</th>
                    <th scope="col" className="px-4 py-2.5 font-normal">Risk</th>
                    <th scope="col" className="px-4 py-2.5 text-right font-normal">High</th>
                    <th scope="col" className="px-4 py-2.5 text-right font-normal">Medium</th>
                    <th scope="col" className="px-4 py-2.5 text-right font-normal">Low</th>
                    <th scope="col" className="px-4 py-2.5 text-right font-normal">Need action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {perRoom.map((room) => (
                    <tr key={room.classroom_id}>
                      <th scope="row" className="px-4 py-3 font-medium text-ink sm:px-5">{room.classroom_name}</th>
                      <td className="px-4 py-3">
                        <RiskBadge room={{ ...room, trend: null }} />
                      </td>
                      <td className="num px-4 py-3 text-right text-ink">{room.high}</td>
                      <td className="num px-4 py-3 text-right text-ink">{room.medium}</td>
                      <td className="num px-4 py-3 text-right text-ink">{room.low}</td>
                      <td className={`num px-4 py-3 text-right ${room.action_needed > 0 ? "font-semibold text-sev-high" : "text-ink"}`}>
                        {room.action_needed}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
      )}
    </article>
  );
}

function TrendChart({ report }: { report: ReportSummary }) {
  const data = report.trend.map((point) => ({
    label: point.label.replace(/, \d{4}$/, ""),
    High: point.high,
    Medium: point.medium,
    Low: point.low,
  }));
  return (
    <figure>
      <figcaption className="sr-only">
        {trendHeading(report.trend_granularity)}: {report.trend.map((p) => `${p.label} ${p.total}`).join(", ")}
      </figcaption>
      <div className="h-64" aria-hidden="true">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 4, right: 4, left: -24, bottom: 0 }} barCategoryGap={8}>
            <CartesianGrid vertical={false} stroke="var(--line)" />
            <XAxis dataKey="label" tick={{ fill: "var(--muted)", fontSize: 12 }} axisLine={false} tickLine={false} />
            <YAxis allowDecimals={false} tick={{ fill: "var(--muted)", fontSize: 12 }} axisLine={false} tickLine={false} />
            <Tooltip
              cursor={{ fill: "var(--surface)" }}
              contentStyle={{ background: "var(--bg)", border: "1px solid var(--line)", borderRadius: 8, color: "var(--ink)" }}
            />
            <Bar dataKey="High" stackId="level" fill="var(--sev-high)" maxBarSize={36} />
            <Bar dataKey="Medium" stackId="level" fill="var(--sev-medium)" maxBarSize={36} />
            <Bar dataKey="Low" stackId="level" fill="var(--sev-low)" radius={[4, 4, 0, 0]} maxBarSize={36} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <p className="mt-2 flex gap-4 text-small text-muted" aria-hidden="true">
        <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-sev-high" />High</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-sev-medium" />Medium</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-sev-low" />Low</span>
      </p>
    </figure>
  );
}
