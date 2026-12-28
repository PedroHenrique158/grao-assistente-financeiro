import { createFileRoute } from "@tanstack/react-router";

import {
  handleTransactionConfirmation,
  handleTransactionConfirmationStatus,
} from "@/lib/ai/chat.server";

export const Route = createFileRoute("/api/transactions/confirm")({
  server: {
    handlers: {
      GET: ({ request }) => handleTransactionConfirmationStatus(request),
      POST: ({ request }) => handleTransactionConfirmation(request),
    },
  },
});
