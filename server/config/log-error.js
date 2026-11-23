module.exports = function logError(operation, error) {
  if (error?.code === "SCHEMA_NOT_READY") {
    console.error("CareerQuest schema is not ready. Check DATABASE_URL and run npm run migrate explicitly.");
    return;
  }
  const code = error?.original?.code ?? error?.code;
  const suffix = typeof code === "string" && /^[0-9A-Z_]{2,24}$/.test(code) ? ` (${code})` : "";
  console.error(operation + " failed" + suffix);
};
