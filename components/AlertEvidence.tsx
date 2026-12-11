"use client";

import { useState } from "react";
import {
  Activity,
  BarChart2,
  ChevronDown,
  ChevronUp,
  Clock3,
  CircleHelp,
  Info,
  Tags,
  Volume2,
  Waves,
} from "lucide-react";
import type { Alert } from "@/lib/types";
import {
  exactTranscript,
  HISTORICAL_SEVERITY_EVIDENCE_MESSAGE,
  HUMAN_REVIEW_NOTE,
  matchedTermEvidenceLabel,
  monitoredTermSummary,
  NO_MATCHED_TERMS_MESSAGE,
  severityReasonLabel,
  storedTranscript,
  supportingEvidenceLabel,
  termCategoryEvidenceLabel,
  visibleSupportingEvidence,
  UNAVAILABLE_SEVERITY_EVIDENCE_MESSAGE,
  alertTerms,
  termSourceLabel,
  yamnetRanExplanation,
} from "@/lib/alert-presentation";
import {
  categoryBadgeColor,
  categoryLabel,
  emotionBadgeColor,
  formatLanguageConfidence,
} from "@/lib/format";
import DurationGateBadge from "./DurationGateBadge";
import LanguageBadge from "./LanguageBadge";
import WaveformDisplay from "./WaveformDisplay";
import StructuredEvidence from "./StructuredEvidence";

interface AlertEvidenceProps {
  alert: Alert;
  defaultExpanded?: boolean;
  hideToggle?: boolean;
  /** "summary": why it was flagged and the transcript; "technical": terms, sound evidence and models. */
  part?: "all" | "summary" | "technical";
  /** Leaves out the transcript (when the page already shows it); keeps the transcription status. */
  hideTranscript?: boolean;
}

function MetricBar({
  label,
  value,
  display,
  barClass,
  icon: Icon,
}: {
  label: string;
  value: number;
  display: string;
  barClass: string;
  icon: typeof Volume2;
}) {
  const percent = Math.max(0, Math.min(100, value));
  return (
    <div>
      <div className="mb-1 flex items-center justify-between gap-4">
        <span className="inline-flex items-center gap-1.5 text-sm text-ink">
          <Icon className="h-4 w-4" aria-hidden="true" />
          {label}
        </span>
        <span className="font-mono text-xs text-muted">{display}</span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-surface">
        <div className={`h-2 rounded-full ${barClass}`} style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}

export default function AlertEvidence({
  alert,
  defaultExpanded = false,
  hideToggle = false,
  part = "all",
  hideTranscript = false,
}: AlertEvidenceProps) {
  const showSummary = part !== "technical";
  const showTechnical = part !== "summary";
  const [open, setOpen] = useState(defaultExpanded);
  const isOpen = hideToggle || open;

  const hardHits = alert.hard_hits ?? [];
  const softHits = alert.soft_hits ?? [];
  const fallbackWords =
    hardHits.length === 0 && softHits.length === 0
      ? alert.detected_words ?? []
      : [];
  const categories = alert.categories ?? [];
  const matchedTerms = alertTerms(alert);
  const waveform = alert.waveform_snapshot ?? [];
  const languageConfidence = formatLanguageConfidence(
    alert.language_confidence
  );
  const yamnetExplanation = yamnetRanExplanation(alert.yamnet_ran);
  const severityEvidence = alert.severity_evidence;
  const severityReasons =
    alert.severity_reasons.length > 0
      ? alert.severity_reasons
      : severityEvidence?.reasons ?? [];
  const severityTermCategories = Object.entries(
    severityEvidence?.term_categories ?? {}
  );
  const supportingEvidence = visibleSupportingEvidence(alert, severityEvidence?.supporting_evidence ?? []);
  const transcript = storedTranscript(alert);

  return (
    <div>
      {!hideToggle && (
        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          aria-expanded={isOpen}
          className="inline-flex min-h-11 items-center gap-2 rounded-control border border-line bg-surface px-4 py-2 text-sm font-semibold text-link hover:bg-surface"
        >
          {isOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          {isOpen ? "Hide Details" : "View Details"}
        </button>
      )}

      {isOpen && (
        <div className={part === "technical" ? "space-y-6" : "space-y-6 rounded-panel border border-line bg-bg p-4 sm:p-5"}>
          {showSummary && (<>
          <section aria-labelledby={`severity-explanation-${alert.id}`}>
            <div className="flex items-start gap-3">
              <CircleHelp
                className="mt-0.5 h-5 w-5 shrink-0 text-link"
                aria-hidden="true"
              />
              <div>
                <h2
                  id={`severity-explanation-${alert.id}`}
                  className="text-base font-semibold text-ink"
                >
                  Why this alert received this severity
                </h2>
                <p className="mt-1 text-sm leading-6 text-muted">
                  Severity helps staff prioritize review. It does not verify
                  aggression or determine intent.
                </p>
              </div>
            </div>

            {severityEvidence || severityReasons.length > 0 ? (
              <div className="mt-4 space-y-5 rounded-control border border-line bg-surface p-4">
                <div>
                  <h3 className="text-sm font-semibold text-ink">
                    Primary reasons
                  </h3>
                  <ul className="mt-2 space-y-2 text-sm leading-6 text-ink">
                    {severityReasons.map((reason, index) => (
                      <li
                        key={`${reason}-${index}`}
                        className="flex items-start gap-2"
                      >
                        <span
                          className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-brand"
                          aria-hidden="true"
                        />
                        <span>{severityReasonLabel(reason)}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {severityTermCategories.length > 0 && (
                  <div>
                    <h3 className="text-sm font-semibold text-ink">
                      Matched evidence categories
                    </h3>
                    <div className="mt-2 space-y-3">
                      {severityTermCategories.map(([category, terms]) => (
                        <div
                          key={category}
                          className="rounded-control border border-line bg-bg p-3"
                        >
                          <p className="text-sm font-semibold text-ink">
                            {termCategoryEvidenceLabel(category)}
                          </p>
                          {terms.length > 0 && (
                            <ul className="mt-2 space-y-1 text-sm text-ink">
                              {terms.map((term, index) => (
                                <li
                                  key={`${category}-${term}-${index}`}
                                  className="break-words"
                                >
                                  Matched phrase: “{term}”
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {supportingEvidence.length > 0 && (
                  <div>
                    <h3 className="text-sm font-semibold text-ink">
                      Supporting acoustic or context evidence
                    </h3>
                    <ul className="mt-2 space-y-2 text-sm leading-6 text-ink">
                      {supportingEvidence.map((evidence, index) => (
                        <li
                          key={`${evidence}-${index}`}
                          className="flex items-start gap-2"
                        >
                          <span
                            className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-chart"
                            aria-hidden="true"
                          />
                          <span>{supportingEvidenceLabel(evidence)}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            ) : (
              <div className="mt-4 rounded-control bg-surface p-4 text-body text-muted">
                {severityEvidence === null
                  ? HISTORICAL_SEVERITY_EVIDENCE_MESSAGE
                  : UNAVAILABLE_SEVERITY_EVIDENCE_MESSAGE}
              </div>
            )}
          </section>

          {hideTranscript ? (
            <p className="text-sm text-ink">
              <span className="font-medium">Transcription status:</span>{" "}
              {alert.transcription_status ?? "Not recorded"}
            </p>
          ) : (
          <section aria-labelledby={`phrase-${alert.id}`}>
            <h2 id={`phrase-${alert.id}`} className="text-base font-semibold text-ink">
              Detected transcript
            </h2>
            {transcript ? (
              <div className="mt-3 rounded-control border border-line bg-surface p-4">
                <p className="select-text whitespace-pre-wrap break-words text-sm leading-6 text-ink">
                  {exactTranscript(alert)}
                </p>
              </div>
            ) : (
              <p className="mt-2 text-sm text-muted">
                {exactTranscript(alert)}
              </p>
            )}
            <p className="mt-3 flex gap-2 rounded-control bg-surface px-3 py-2.5 text-body text-muted">
              <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{HUMAN_REVIEW_NOTE}</span>
            </p>
            <p className="mt-3 text-sm text-ink">
              <span className="font-medium">Transcription status:</span>{" "}
              {alert.transcription_status ?? "Not recorded"}
            </p>
          </section>
          )}

          </>)}
          {showTechnical && (<>
          <section aria-labelledby={`matched-terms-${alert.id}`}>
            <h2
              id={`matched-terms-${alert.id}`}
              className="text-base font-semibold text-ink"
            >
              Detected monitored terms
            </h2>
            {matchedTerms.length > 0 ? (
              <ul className="mt-3 space-y-3">
                {matchedTerms.map((matchedTerm, index) => (
                  <li
                    key={`${matchedTerm.source}-${matchedTerm.term}-${matchedTerm.match_type}-${index}`}
                    className="rounded-control border border-line bg-surface p-4"
                  >
                    <div className="flex items-start gap-3">
                      <Tags
                        className="mt-0.5 h-5 w-5 shrink-0 text-link"
                        aria-hidden="true"
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-muted">
                          {matchedTermEvidenceLabel(matchedTerm.match_type)}
                        </p>
                        <p className="mt-1 break-words font-semibold text-ink">
                          {matchedTerm.term}
                        </p>
                        <div className="mt-2 flex flex-wrap items-center gap-2">
                          {matchedTerm.language && (
                            <LanguageBadge
                              language={matchedTerm.language}
                              size="md"
                            />
                          )}
                          {termSourceLabel(matchedTerm.source) && (
                            <span className="text-xs text-muted">
                              {termSourceLabel(matchedTerm.source)}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-sm text-muted">
                {NO_MATCHED_TERMS_MESSAGE}
              </p>
            )}
          </section>

          <section aria-labelledby={`finalized-terms-${alert.id}`}>
            <h2 id={`finalized-terms-${alert.id}`} className="text-base font-semibold text-ink">
              Finalized monitored-term evidence
            </h2>
            <p className="mt-2 text-sm text-ink">
              {monitoredTermSummary(alert)}
            </p>
            {alert.monitored_terms.length > 0 && (
              <StructuredEvidence
                evidence={{ monitored_terms: alert.monitored_terms }}
              />
            )}
            {alert.monitored_word_occurrences.length > 0 && (
              <div className="mt-3 space-y-3">
                {alert.monitored_word_occurrences.map((occurrence, index) => (
                  <div key={index}>
                    <p className="text-xs font-semibold text-muted">
                      Occurrence {index + 1}
                    </p>
                    <StructuredEvidence evidence={occurrence} />
                  </div>
                ))}
              </div>
            )}
          </section>

          {([
            ["Acoustic trigger evidence", alert.acoustic_trigger_evidence],
            ["Detailed acoustic evidence", alert.detailed_acoustic_evidence],
            ["Tone evidence", alert.tone_evidence],
            ["Repetition evidence", alert.repetition_evidence],
            ["Direct-address evidence", alert.direct_address_evidence],
            ["Laughter context", alert.laughter_context],
          ] as const).map(([label, evidence]) => (
            <section key={label} aria-label={label}>
              <h2 className="text-base font-semibold text-ink">{label}</h2>
              {evidence ? (
                <StructuredEvidence evidence={evidence} />
              ) : (
                <p className="mt-2 text-sm text-muted">No recorded details.</p>
              )}
            </section>
          ))}

          {(hardHits.length > 0 || softHits.length > 0 || fallbackWords.length > 0) && (
            <section aria-labelledby={`terms-${alert.id}`}>
              <h2 id={`terms-${alert.id}`} className="text-base font-semibold text-ink">
                Words the system may have detected
              </h2>
              <div className="mt-3 flex flex-wrap gap-2">
                {hardHits.map((word, index) => (
                  <span key={`hard-${word}-${index}`} className="rounded-tag border border-sev-high/40 bg-sev-high-bg px-2 py-1 text-body font-medium text-sev-high">
                    {word}
                  </span>
                ))}
                {softHits.map((word, index) => (
                  <span key={`soft-${word}-${index}`} className="rounded-tag border border-sev-medium/40 bg-sev-medium-bg px-2 py-1 text-body font-medium text-sev-medium">
                    {word}
                  </span>
                ))}
                {fallbackWords.map((word, index) => (
                  <span key={`word-${word}-${index}`} className="rounded-tag border border-line-strong bg-surface px-3 py-1.5 text-sm font-medium text-ink">
                    {word}
                  </span>
                ))}
              </div>
            </section>
          )}

          {categories.length > 0 && (
            <section aria-labelledby={`categories-${alert.id}`}>
              <h2 id={`categories-${alert.id}`} className="text-base font-semibold text-ink">
                Possible Concern Category
              </h2>
              <div className="mt-3 flex flex-wrap gap-2">
                {categories.map((category) => (
                  <span key={category} className={`rounded-tag border px-3 py-1.5 text-sm font-semibold ${categoryBadgeColor(category)}`}>
                    {categoryLabel(category)}
                  </span>
                ))}
              </div>
            </section>
          )}

          <section aria-labelledby={`language-${alert.id}`}>
            <h2 id={`language-${alert.id}`} className="text-base font-semibold text-ink">
              Language
            </h2>
            <div className="mt-3">
              <LanguageBadge language={alert.language} size="md" />
            </div>
            {languageConfidence && (
              <p className="mt-2 text-sm text-ink">
                <span className="font-medium">Language confidence:</span>{" "}
                {languageConfidence}
              </p>
            )}
          </section>

          <section aria-labelledby={`yamnet-ran-${alert.id}`}>
            <h2
              id={`yamnet-ran-${alert.id}`}
              className="text-base font-semibold text-ink"
            >
              Acoustic model (YAMNet)
            </h2>
            <p className="mt-2 text-sm leading-6 text-ink">
              {yamnetExplanation ??
                "The acoustic classification status was not recorded for this alert."}
            </p>
            {(alert.yamnet_class || alert.yamnet_score != null) && (
              <dl className="mt-3 grid gap-2 text-sm text-ink sm:grid-cols-2">
                {alert.yamnet_class && (
                  <div>
                    <dt className="font-medium">Stored class</dt>
                    <dd className="mt-1 break-words">{alert.yamnet_class}</dd>
                  </div>
                )}
                {alert.yamnet_score != null && (
                  <div>
                    <dt className="font-medium">Stored score</dt>
                    <dd className="mt-1">{alert.yamnet_score.toFixed(2)}</dd>
                  </div>
                )}
              </dl>
            )}
          </section>

          <details className="rounded-control border border-line bg-surface p-4">
            <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 text-sm font-semibold text-ink">
              <ChevronDown className="h-4 w-4" aria-hidden="true" />
              Sound measurements
            </summary>

            <div className="mt-4 space-y-5 border-t border-line pt-4">
              <div className="flex flex-wrap gap-2">
                {alert.confidence != null && <span className="inline-flex items-center gap-1.5 rounded-tag border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-link">
                  <BarChart2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Detection Confidence: {Math.round(alert.confidence * 100)}%
                </span>}
                {alert.duration != null && <span className="inline-flex items-center gap-1.5 rounded-tag border border-line-strong bg-bg px-3 py-1.5 text-xs font-semibold text-ink">
                  <Clock3 className="h-3.5 w-3.5" aria-hidden="true" />
                  Duration: {alert.duration.toFixed(1)}s
                </span>}
                {alert.required_duration != null && (
                  <span className="inline-flex items-center gap-1.5 rounded-tag border border-line-strong bg-bg px-3 py-1.5 text-xs font-semibold text-ink">
                    <Clock3 className="h-3.5 w-3.5" aria-hidden="true" />
                    Required duration: {alert.required_duration.toFixed(1)}s
                  </span>
                )}
                {alert.duration_gate && <DurationGateBadge gate={alert.duration_gate} size="md" />}
              </div>

              {(alert.emotion ||
                alert.yamnet_class ||
                alert.yamnet_score != null) && (
                <div className="flex flex-wrap gap-2">
                  {alert.emotion && (
                    <span className={`rounded-tag border px-3 py-1.5 text-xs font-semibold  ${emotionBadgeColor(alert.emotion)}`}>
                      Possible vocal tone: {alert.emotion}
                    </span>
                  )}
                  {(alert.yamnet_class || alert.yamnet_score != null) && (
                    <span className="inline-flex items-center gap-1.5 rounded-tag border border-line bg-surface px-3 py-1.5 text-xs font-medium text-ink">
                      <Waves className="h-3.5 w-3.5" aria-hidden="true" />
                      Stored acoustic model result:{" "}
                      {alert.yamnet_class ?? "Class unavailable"}
                      {alert.yamnet_score != null &&
                        ` · Score ${alert.yamnet_score.toFixed(2)}`}
                    </span>
                  )}
                </div>
              )}

              <div className="space-y-3">
                {alert.rms != null && (
                  <MetricBar label="Volume measurement (RMS)" value={(alert.rms / 3000) * 100} display={Math.round(alert.rms).toString()} barClass="bg-brand" icon={Volume2} />
                )}
                {alert.zero_crossing_rate != null && (
                  <MetricBar label="Zero-crossing rate" value={(alert.zero_crossing_rate / 0.3) * 100} display={alert.zero_crossing_rate.toFixed(3)} barClass="bg-chart" icon={Activity} />
                )}
                {alert.energy_variance != null && (
                  <MetricBar label="Energy variance" value={(alert.energy_variance / 15000) * 100} display={Math.round(alert.energy_variance).toString()} barClass="bg-chart" icon={Activity} />
                )}
              </div>

              {alert.peak_to_average != null && (
                <div className="flex justify-between gap-4 text-sm">
                  <span className="text-muted">Peak-to-average ratio</span>
                  <span className="font-mono text-ink">{alert.peak_to_average.toFixed(4)}</span>
                </div>
              )}

              {waveform.length > 0 && (
                <div>
                  <p className="mb-2 text-sm font-medium text-ink">Waveform snapshot</p>
                  <WaveformDisplay
                    snapshot={waveform}
                    emotion={alert.emotion ?? undefined}
                  />
                </div>
              )}

              <p className="flex gap-2 border-t border-line pt-4 text-xs leading-5 text-muted">
                <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                Technical measurements are supporting signals only. They do not confirm that an incident occurred.
              </p>
            </div>
          </details>
          </>)}
        </div>
      )}
    </div>
  );
}
