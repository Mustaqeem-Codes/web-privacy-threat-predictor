import { config } from "../config.js";
import { HttpError } from "../middleware/errors.js";

export async function predict(features) {
  let res;
  try {
    res = await fetch(`${config.mlServiceUrl}/predict`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ features }),
      signal: AbortSignal.timeout(15000),
    });
  } catch {
    throw new HttpError(502, "ML_UNAVAILABLE", "The analysis service is not reachable.");
  }

  const data = await res.json().catch(() => null);

  if (res.status === 422) {
    throw new HttpError(
      422,
      "VALIDATION_ERROR",
      data?.error?.message || "Features are not valid.",
      data?.error?.details || {}
    );
  }
  if (!res.ok || !data) {
    throw new HttpError(502, "ML_UNAVAILABLE", "The analysis service returned an error.");
  }
  return data;
}
