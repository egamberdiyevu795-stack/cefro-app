import type { AttemptFailure, AttemptView, FailureCode } from "@/domain/speaking/attempt";

/** Failures that are usually temporary on the provider side: processing is restarted once automatically. */
const AUTO_RESTART_FAILURES: FailureCode[] = [
  "provider_timeout",
  "processing_stalled",
  "transcription_failed",
  "evaluation_failed",
  "evaluation_invalid_output",
];

/** Whether a settled attempt should be restarted automatically (once) instead of showing the failure screen. */
export function shouldAutoRestart(attempt: Pick<AttemptView, "status" | "isStalled" | "failure">): boolean {
  if (attempt.isStalled) return true;
  return attempt.status === "failed" && Boolean(attempt.failure && AUTO_RESTART_FAILURES.includes(attempt.failure.code));
}

export interface FailureCopy {
  title: string;
  message: string;
  /** Whether re-running processing on the same recording can help. */
  canRetryProcessing: boolean;
  /** Whether the student should record again instead. */
  suggestReRecord: boolean;
}

/** Student-facing copy for each failure code. Technical details stay in server logs. */
export function describeFailure(failure: AttemptFailure | null): FailureCopy {
  switch (failure?.code) {
    case "transcription_empty":
      return {
        title: "Yetarli nutq eshitilmadi",
        message:
          "Yozuvingiz jim yoki juda qisqaga o’xshaydi. To’g’ri mikrofon tanlanganini tekshirib, qayta yozib oling.",
        canRetryProcessing: false,
        suggestReRecord: true,
      };
    case "audio_unavailable":
      return {
        title: "Yozuvingizni o’qib bo’lmadi",
        message: "Saqlangan audioda xato bor. Javobingizni qayta yozib oling.",
        canRetryProcessing: true,
        suggestReRecord: true,
      };
    case "provider_not_configured":
      return {
        title: "Fikr vaqtincha mavjud emas",
        message: "Yozuvingiz saqlangan. Fikr xizmatimiz hozir ishlamayapti — keyinroq qayta urinib ko’ring.",
        canRetryProcessing: true,
        suggestReRecord: false,
      };
    case "provider_rate_limited":
      return {
        title: "We're very busy right now",
        message: "Yozuvingiz saqlangan. Bir daqiqa kutib, qayta urinib ko’ring.",
        canRetryProcessing: true,
        suggestReRecord: false,
      };
    case "provider_timeout":
    case "processing_stalled":
      return {
        title: "Bu kutilganidan uzoqroq davom etyapti",
        message: "Yozuvingiz saqlangan. Qayta urinib ko’ring, to’xtagan joyimizdan davom etamiz.",
        canRetryProcessing: true,
        suggestReRecord: false,
      };
    case "transcription_failed":
      return {
        title: "Javobingizni matnga aylantirib bo’lmadi",
        message: "Yozuvingiz saqlangan. Qayta urinib ko’ring.",
        canRetryProcessing: true,
        suggestReRecord: false,
      };
    case "audio_unsupported":
      return {
        title: "Yozuvingizni o’qib bo’lmadi",
        message: "Audio fayl buzilgan yoki biz ishlata olmaydigan formatda. Javobingizni qayta yozib oling.",
        canRetryProcessing: false,
        suggestReRecord: true,
      };
    case "evaluation_refused":
      return {
        title: "Bu javobni baholab bo’lmadi",
        message: "Yozuvingiz va matni saqlangan. Qayta urinib ko’ring yoki topshiriq savoliga yangi javob yozib oling.",
        canRetryProcessing: true,
        suggestReRecord: true,
      };
    case "evaluation_failed":
    case "evaluation_invalid_output":
    case "evaluation_quality_rejected":
      return {
        title: "Fikringizni tayyorlab bo’lmadi",
        message: "Yozuvingiz va matni saqlangan. Qayta urinib ko’ring.",
        canRetryProcessing: true,
        suggestReRecord: false,
      };
    default:
      return {
        title: "Nimadir xato ketdi",
        message: "Yozuvingiz saqlangan. Qayta urinib ko’ring.",
        canRetryProcessing: true,
        suggestReRecord: false,
      };
  }
}
