// Only a reviewed, dedicated Render hostname can receive a homologation request.
function isDedicatedOrigin(origin, approved) {
  return (
    typeof origin === "string" &&
    origin === approved &&
    /^https:\/\/[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.onrender\.com$/.test(origin) &&
    origin !== "https://api-fitsphere.onrender.com"
  );
}
function isTestService(payload) {
  return (
    payload?.status === "ok" &&
    payload?.environment === "homologation" &&
    payload?.service === "hypertrophy-app-backend"
  );
}
// The beta sends no files, except the meal photo for the estimate, which the person authorizes first.
function acceptsFile(path, method) {
  return method === "POST" && path === "/api/v1/nutrition/estimate";
}
module.exports = { acceptsFile, isDedicatedOrigin, isTestService };
