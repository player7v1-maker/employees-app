const { withXcodeProject, IOSConfig } = require('expo/config-plugins');
const fs = require('fs'), path = require('path');

module.exports = (config) => withXcodeProject(config, (c) => {
  const { projectRoot, platformProjectRoot, projectName } = c.modRequest;
  fs.copyFileSync(path.join(projectRoot, 'plugins/Shortcuts.swift'), path.join(platformProjectRoot, projectName, 'Shortcuts.swift'));
  if (!c.modResults.hasFile(`${projectName}/Shortcuts.swift`))
    c.modResults = IOSConfig.XcodeUtils.addBuildSourceFileToGroup({ filepath: `${projectName}/Shortcuts.swift`, groupName: projectName, project: c.modResults });
  return c;
});
