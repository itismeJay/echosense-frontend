"use client";

import { Toaster } from "react-hot-toast";

export default function ToasterClient() {
  return (
    <Toaster
      position="bottom-right"
      // Top toasts (live notifications) sit below the 56px top bar, clear of the bell.
      containerStyle={{ top: 64 }}
      toastOptions={{
        style: {
          background: "var(--bg)",
          color: "var(--ink)",
          border: "1px solid var(--line)",
          borderRadius: "8px",
          boxShadow: "var(--shadow-pop)",
          fontSize: "14px",
        },
      }}
    />
  );
}
