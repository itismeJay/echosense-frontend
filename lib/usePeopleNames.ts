"use client";

import { useEffect, useState } from "react";
import { getUsers } from "./api";
import { nameByEmail } from "./signup";

type Lookup = (email: string | null | undefined) => string | null;
const NONE: Lookup = () => null;

/**
 * Full names for records that carry only an email (classroom teachers, the activity log).
 * Admin pages only; when the list can't be read, everyone shows as their email.
 */
export function usePeopleNames(): Lookup {
  const [lookup, setLookup] = useState<Lookup>(() => NONE);
  useEffect(() => {
    let active = true;
    getUsers()
      .then((people) => {
        if (active) setLookup(() => nameByEmail(people));
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);
  return lookup;
}
