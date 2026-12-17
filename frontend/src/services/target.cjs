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
module.exports = { isDedicatedOrigin, isTestService };
