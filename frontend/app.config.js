const { isDedicatedOrigin } = require("./src/services/target.cjs");
const { approvedOrigin } = require("./homologation.json");

module.exports = ({ config }) => {
  const profile = process.env.EAS_BUILD_PROFILE,
    stage = process.env.EXPO_PUBLIC_STAGE;
  if (profile === "homologation" || stage === "homologation") {
    if (
      stage !== "homologation" ||
      (profile && profile !== "homologation") ||
      !isDedicatedOrigin(process.env.EXPO_PUBLIC_API_URL, approvedOrigin)
    )
      throw Error("Homologação bloqueada. Confira perfil, origem aprovada e API isolada.");
    return {
      ...config,
      name: "Fit Sphere Beta",
      scheme: "fitsphere-beta",
      android: {
        ...config.android,
        blockedPermissions: [
          ...(config.android.blockedPermissions ?? []),
          "android.permission.SYSTEM_ALERT_WINDOW",
        ],
        package: "com.gabriel.fitsphereapp.beta",
      },
    };
  }
  return config;
};
