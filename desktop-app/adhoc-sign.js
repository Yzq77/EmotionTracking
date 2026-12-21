// Without a valid signature, macOS reports downloaded Apple Silicon apps as "damaged".
// This ad-hoc signature is not a Developer ID, so Gatekeeper still warns on first launch.
const { execFileSync } = require('child_process');
const path = require('path');

exports.default = async function adhocSign({ appOutDir, packager, electronPlatformName }) {
  if (electronPlatformName !== 'darwin') return;
  const appPath = path.join(appOutDir, `${packager.appInfo.productFilename}.app`);
  execFileSync('codesign', ['--force', '--deep', '--sign', '-', appPath], { stdio: 'inherit' });
};
