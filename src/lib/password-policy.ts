export interface PasswordStrengthResult {
  score: 0 | 1 | 2 | 3 | 4;
  label: "Very Weak" | "Weak" | "Medium" | "Strong";
  hasMinLength: boolean;
  hasUpper: boolean;
  hasLower: boolean;
  hasNumber: boolean;
  hasSpecial: boolean;
  isStrong: boolean;
}

export function evaluatePasswordStrength(password: string): PasswordStrengthResult {
  const pwd = String(password || "");
  const hasMinLength = pwd.length >= 8;
  const hasUpper = /[A-Z]/.test(pwd);
  const hasLower = /[a-z]/.test(pwd);
  const hasNumber = /[0-9]/.test(pwd);
  const hasSpecial = /[^A-Za-z0-9]/.test(pwd);

  const checksPassed = [hasMinLength, hasUpper, hasLower, hasNumber, hasSpecial].filter(Boolean).length;
  const isStrong = hasMinLength && hasUpper && hasLower && hasNumber && hasSpecial;

  let label: PasswordStrengthResult["label"] = "Very Weak";
  let score: PasswordStrengthResult["score"] = 0;

  if (!pwd) {
    label = "Very Weak";
    score = 0;
  } else if (isStrong) {
    label = "Strong";
    score = 4;
  } else if (checksPassed >= 4 && pwd.length >= 8) {
    label = "Medium";
    score = 3;
  } else if (checksPassed >= 2) {
    label = "Weak";
    score = 2;
  } else {
    label = "Weak";
    score = 1;
  }

  return {
    score,
    label,
    hasMinLength,
    hasUpper,
    hasLower,
    hasNumber,
    hasSpecial,
    isStrong,
  };
}

export function validateStrongPassword(password: string): string | null {
  const res = evaluatePasswordStrength(password);
  if (!res.hasMinLength) return "Password must be at least 8 characters long.";
  if (!res.hasUpper) return "Password must include at least one uppercase letter (A-Z).";
  if (!res.hasLower) return "Password must include at least one lowercase letter (a-z).";
  if (!res.hasNumber) return "Password must include at least one number (0-9).";
  if (!res.hasSpecial) return "Password must include at least one special character (e.g. @, #, $, !).";
  return null;
}
