"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import { Check, UserCheck, X } from "lucide-react";
import AccessibleDialog from "@/components/AccessibleDialog";
import {
  Button,
  EmptyState,
  ErrorState,
  Field,
  FormError,
  LoadingRows,
  Note,
  inputClass,
  selectClass,
  tableClass,
  tableWrapClass,
  tbodyClass,
  theadClass,
} from "@/components/ui";
import { ApiError, approveUser, getClassrooms, getPendingUsers, rejectUser } from "@/lib/api";
import {
  APPROVE_ROLE_OPTIONS,
  REJECT_REASON_MAX_LENGTH,
  buildApprovePayload,
  buildRejectPayload,
  displayName,
  reviewSignupErrorMessage,
  type ApproveRole,
} from "@/lib/signup";
import { formatDateTime } from "@/lib/format";
import type { Classroom, PendingSignup } from "@/lib/types";

function VerifiedTag({ verified }: { verified: boolean }) {
  return (
    <span
      className={`inline-flex items-center rounded-tag border px-1.5 py-0.5 text-small font-medium whitespace-nowrap ${
        verified ? "border-sev-low/40 bg-sev-low-bg text-sev-low" : "border-sev-medium/40 bg-sev-medium-bg text-sev-medium"
      }`}
    >
      {verified ? "Email verified" : "Email not verified"}
    </span>
  );
}

function ApproveDialog({
  person,
  classrooms,
  onClose,
  onDone,
}: {
  person: PendingSignup;
  classrooms: Classroom[];
  onClose: () => void;
  onDone: (refresh: boolean) => void;
}) {
  const [role, setRole] = useState<ApproveRole>("teacher");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const inUse = classrooms.filter((room) => room.is_active);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setPending(true);
    setError("");
    try {
      await approveUser(person.id, buildApprovePayload(role, inUse.filter((room) => selected.has(room.id)).map((room) => room.id)));
      toast.success(`${displayName(person)} can sign in now. We emailed them.`);
      onDone(true);
    } catch (caught) {
      const status = caught instanceof ApiError ? caught.status : 0;
      const code = caught instanceof ApiError ? caught.code : null;
      const message = reviewSignupErrorMessage(status, code);
      if (status === 404 || code?.toUpperCase() === "NOT_PENDING") {
        toast.error(message);
        onDone(true);
        return;
      }
      setError(message);
      setPending(false);
    }
  };

  return (
    <AccessibleDialog
      title={`Approve ${displayName(person)}`}
      description={person.full_name ? person.email : undefined}
      onClose={onClose}
      closeDisabled={pending}
    >
      <form onSubmit={(event) => void submit(event)} noValidate className="grid gap-4">
        <Field id="approve-role" label="Role">
          <select
            id="approve-role"
            value={role}
            onChange={(event) => setRole(event.target.value as ApproveRole)}
            className={selectClass}
          >
            {APPROVE_ROLE_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </Field>
        {role === "teacher" && (
          <fieldset className="grid gap-2">
            <legend className="mb-1 text-body font-medium text-ink">Classrooms</legend>
            {inUse.length === 0 ? (
              <Note>No classrooms yet. Approve them now and give them rooms later in People.</Note>
            ) : (
              inUse.map((room) => {
                const on = selected.has(room.id);
                return (
                  <label
                    key={room.id}
                    className={`flex min-h-11 cursor-pointer items-center gap-3 rounded-control border px-3 text-body ${
                      on ? "border-ink text-ink" : "border-line-strong text-muted"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={on}
                      onChange={(event) =>
                        setSelected((current) => {
                          const next = new Set(current);
                          if (event.target.checked) next.add(room.id);
                          else next.delete(room.id);
                          return next;
                        })
                      }
                      className="h-4 w-4"
                    />
                    {room.name}
                  </label>
                );
              })
            )}
            {inUse.length > 0 && selected.size === 0 && (
              <Note>With no room, this teacher sees no alerts until you give them one.</Note>
            )}
          </fieldset>
        )}
        {error && <FormError>{error}</FormError>}
        <div className="mt-1 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button onClick={onClose} disabled={pending}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" icon={Check} pending={pending}>
            Approve
          </Button>
        </div>
      </form>
    </AccessibleDialog>
  );
}

function RejectDialog({
  person,
  onClose,
  onDone,
}: {
  person: PendingSignup;
  onClose: () => void;
  onDone: () => void;
}) {
  const [reason, setReason] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setPending(true);
    setError("");
    try {
      await rejectUser(person.id, buildRejectPayload(reason));
      toast.success(`Sign-up from ${displayName(person)} turned down. We emailed them.`);
      onDone();
    } catch (caught) {
      const status = caught instanceof ApiError ? caught.status : 0;
      const code = caught instanceof ApiError ? caught.code : null;
      if (status === 404 || code?.toUpperCase() === "NOT_PENDING") {
        toast.error(reviewSignupErrorMessage(status, code));
        onDone();
        return;
      }
      setError(reviewSignupErrorMessage(status, code));
      setPending(false);
    }
  };

  return (
    <AccessibleDialog
      title={`Turn down ${displayName(person)}?`}
      description="They can't sign in, and this email can't sign up again. Remove the account later if they should try again."
      onClose={onClose}
      closeDisabled={pending}
    >
      <form onSubmit={(event) => void submit(event)} noValidate className="grid gap-4">
        <Field id="reject-reason" label="Reason (optional)" hint="Included in the email we send them.">
          <textarea
            id="reject-reason"
            rows={3}
            maxLength={REJECT_REASON_MAX_LENGTH}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            className={`${inputClass} min-h-24 py-2`}
          />
        </Field>
        {error && <FormError>{error}</FormError>}
        <div className="mt-1 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button onClick={onClose} disabled={pending}>
            Cancel
          </Button>
          <Button type="submit" variant="danger" icon={X} pending={pending}>
            Turn down
          </Button>
        </div>
      </form>
    </AccessibleDialog>
  );
}

/** Self-signups waiting for an administrator: approve with a role (and rooms), or turn down. */
export default function PendingSignups({ onCount }: { onCount?: (count: number) => void }) {
  const [people, setPeople] = useState<PendingSignup[] | null>(null);
  const [classrooms, setClassrooms] = useState<Classroom[]>([]);
  const [error, setError] = useState(false);
  const [approveTarget, setApproveTarget] = useState<PendingSignup | null>(null);
  const [rejectTarget, setRejectTarget] = useState<PendingSignup | null>(null);

  const load = useCallback(async () => {
    setError(false);
    const [pending, rooms] = await Promise.allSettled([getPendingUsers(), getClassrooms()]);
    if (pending.status === "fulfilled") {
      setPeople(pending.value);
      onCount?.(pending.value.length);
    } else setError(true);
    setClassrooms(rooms.status === "fulfilled" ? rooms.value : []);
  }, [onCount]);

  useEffect(() => {
    const timer = setTimeout(() => void load(), 0);
    return () => clearTimeout(timer);
  }, [load]);

  if (error) {
    return (
      <ErrorState title="Sign-ups couldn't be loaded" onRetry={() => void load()}>
        Check the internet connection, then try again.
      </ErrorState>
    );
  }
  if (people === null) {
    return (
      <div className="rounded-panel border border-line">
        <LoadingRows rows={2} label="Loading sign-ups" />
      </div>
    );
  }
  if (people.length === 0) {
    return (
      <div className="rounded-panel border border-line">
        <EmptyState title="No one is waiting for approval" icon={UserCheck}>
          Share your school code from Settings so teachers and counselors can sign up. New sign-ups appear here.
        </EmptyState>
      </div>
    );
  }

  return (
    <>
      <div className={tableWrapClass}>
        <table className={tableClass}>
          <thead className={theadClass}>
            <tr>
              <th scope="col">Name</th>
              <th scope="col" className="hidden sm:table-cell">Status</th>
              <th scope="col" className="hidden md:table-cell">Signed up</th>
              <th scope="col"><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody className={tbodyClass}>
            {people.map((person) => {
              const verified = person.email_verified !== false;
              return (
                <tr key={person.id}>
                  <td className="max-w-[18rem] px-4 py-3">
                    <span className="block truncate text-ink">{displayName(person)}</span>
                    {person.full_name && <span className="block truncate text-small text-muted">{person.email}</span>}
                    <span className="mt-1 block sm:hidden">
                      <VerifiedTag verified={verified} />
                    </span>
                  </td>
                  <td className="hidden px-4 py-3 sm:table-cell">
                    <VerifiedTag verified={verified} />
                  </td>
                  <td className="num hidden whitespace-nowrap px-4 py-3 text-muted md:table-cell">
                    {person.created_at ? formatDateTime(person.created_at) : ""}
                  </td>
                  <td className="px-2 py-1.5">
                    <div className="flex justify-end gap-2">
                      <Button
                        size="sm"
                        variant="primary"
                        disabled={!verified}
                        title={verified ? undefined : "They need to verify their email first"}
                        onClick={() => setApproveTarget(person)}
                      >
                        Approve
                      </Button>
                      <Button size="sm" onClick={() => setRejectTarget(person)}>
                        Turn down
                      </Button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {people.some((person) => person.email_verified === false) && (
        <div className="mt-4">
          <Note>You can approve someone once they open the verification link we emailed them.</Note>
        </div>
      )}

      {approveTarget && (
        <ApproveDialog
          person={approveTarget}
          classrooms={classrooms}
          onClose={() => setApproveTarget(null)}
          onDone={() => {
            setApproveTarget(null);
            void load();
          }}
        />
      )}
      {rejectTarget && (
        <RejectDialog
          person={rejectTarget}
          onClose={() => setRejectTarget(null)}
          onDone={() => {
            setRejectTarget(null);
            void load();
          }}
        />
      )}
    </>
  );
}
