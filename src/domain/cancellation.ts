export interface CancellationCheckResult {
  allowed: boolean;
  minutesRemaining: number;
  reason?: string;
}

/**
 * Checks if a client can cancel an appointment online given the configured minimum notice window (default 120 min).
 */
export function canClientCancelAppointment(
  startAt: Date,
  status: string,
  minCancelNoticeMin: number,
  now: Date = new Date()
): CancellationCheckResult {
  if (status !== "CONFIRMED") {
    return {
      allowed: false,
      minutesRemaining: 0,
      reason: "Apenas agendamentos confirmados podem ser cancelados online.",
    };
  }

  const diffMs = startAt.getTime() - now.getTime();
  const minutesRemaining = Math.floor(diffMs / 60000);

  if (diffMs < minCancelNoticeMin * 60 * 1000) {
    const hoursLabel =
      minCancelNoticeMin % 60 === 0
        ? `${minCancelNoticeMin / 60} hora${minCancelNoticeMin === 60 ? "" : "s"}`
        : `${minCancelNoticeMin} minutos`;
    return {
      allowed: false,
      minutesRemaining: Math.max(0, minutesRemaining),
      reason: `O cancelamento online só é permitido com pelo menos ${hoursLabel} de antecedência. Avise o barbeiro pelo WhatsApp.`,
    };
  }

  return {
    allowed: true,
    minutesRemaining,
  };
}
