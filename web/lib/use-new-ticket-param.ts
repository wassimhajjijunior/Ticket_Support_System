"use client";

import { useEffect } from "react";

import { NEW_TICKET_PARAM } from "./routes";

/**
 * Opens the create-ticket form when the URL carries ?new=1 (the sidebar's
 * "New ticket" link), then drops the flag so a refresh doesn't reopen it.
 */
export function useNewTicketParam(open: () => void): void {
  useEffect(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.get(NEW_TICKET_PARAM) !== "1") return;
    url.searchParams.delete(NEW_TICKET_PARAM);
    window.history.replaceState(window.history.state, "", url);
    open();
  }, [open]);
}
