import "server-only";
import { SeverityNumber, type AnyValueMap, type Logger } from "@opentelemetry/api-logs";
import { OTLPLogExporter } from "@opentelemetry/exporter-logs-otlp-http";
import { resourceFromAttributes } from "@opentelemetry/resources";
import { BatchLogRecordProcessor, LoggerProvider } from "@opentelemetry/sdk-logs";

/**
 * A dedicated PostHog Logs exporter. Only lines written through `postHogLog` below leave the app: the app's own
 * structured logger (server/logging/logger.ts) is deliberately NOT connected to it.
 *
 * To also send the existing logger's lines to PostHog, call `postHogLog(level, message, context)` from `write()` in
 * server/logging/logger.ts (one line).
 */
type Level = "debug" | "info" | "warn" | "error";

const SEVERITY: Record<Level, SeverityNumber> = {
  debug: SeverityNumber.DEBUG,
  info: SeverityNumber.INFO,
  warn: SeverityNumber.WARN,
  error: SeverityNumber.ERROR,
};

const SERVICE_NAME = "cefro-app";

let provider: LoggerProvider | null = null;
let logger: Logger | null = null;
let warned = false;

function getPostHogLogger(): Logger | null {
  if (logger) return logger;
  const token = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN?.trim();
  const host = process.env.NEXT_PUBLIC_POSTHOG_HOST?.trim().replace(/\/+$/, "");
  if (!token || !host) {
    if (!warned && process.env.NODE_ENV !== "production") {
      warned = true;
      const missing = !token ? "NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN" : "NEXT_PUBLIC_POSTHOG_HOST";
      console.warn(
        `${missing} variable required by PostHog is missing or un-configured, this causes events to be silently missed. This error stops appearing once ${missing} is configured`,
      );
    }
    return null;
  }
  // Built from the LoggerProvider itself (not the global `logs` API, which can stay a no-op when OpenTelemetry versions differ).
  provider = new LoggerProvider({
    resource: resourceFromAttributes({ "service.name": SERVICE_NAME }),
    processors: [
      new BatchLogRecordProcessor({
        exporter: new OTLPLogExporter({
          url: `${host}/i/v1/logs`,
          headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        }),
      }),
    ],
  });
  logger = provider.getLogger(SERVICE_NAME);
  return logger;
}

/** Queues one line for PostHog Logs and returns at once (the batch processor sends in the background). Never throws. */
export function postHogLog(level: Level, body: string, attributes: AnyValueMap = {}): void {
  try {
    getPostHogLogger()?.emit({ body, severityNumber: SEVERITY[level], severityText: level.toUpperCase(), attributes });
  } catch {
    // Log export must never affect the app.
  }
}

/** On SIGTERM, sends what is still queued (nothing waits on delivery while serving), then lets the shutdown finish. */
export function flushPostHogLogsOnShutdown(): void {
  process.once("SIGTERM", () => {
    void flushPostHogLogs().finally(() => {
      // Our listener replaced the default exit; if nothing else handles the signal, finish the shutdown.
      if (process.listenerCount("SIGTERM") === 0) process.kill(process.pid, "SIGTERM");
    });
  });
}

/** Bounded so a slow PostHog host cannot hold the exit up. */
async function flushPostHogLogs(timeoutMs = 2000): Promise<void> {
  if (!provider) return;
  try {
    await Promise.race([provider.forceFlush(), new Promise<void>((resolve) => setTimeout(resolve, timeoutMs).unref())]);
  } catch {
    // Dropped.
  }
}
