const { withInfoPlist, withXcodeProject, IOSConfig } = require('expo/config-plugins');
const fs = require('fs'), path = require('path');

function add(c, NAME, folder, id, extra = [], settings = {}) {
  const { projectRoot, platformProjectRoot } = c.modRequest;
  const from = path.join(projectRoot, 'plugins', folder), to = path.join(platformProjectRoot, NAME);
  fs.mkdirSync(to, { recursive: true });
  for (const f of fs.readdirSync(from)) fs.copyFileSync(path.join(from, f), path.join(to, f));
  for (const f of extra) fs.copyFileSync(path.join(projectRoot, f), path.join(to, path.basename(f)));
  const info = path.join(to, 'Info.plist');
  fs.writeFileSync(info, fs.readFileSync(info, 'utf8').replace('VERSION', c.version || '1.0.0').replace('BUILD', c.ios.buildNumber || '1'));

  const x = c.modResults, all = x.hash.project.objects;
  if (x.pbxTargetByName(NAME)) return;
  all.PBXTargetDependency ??= {};
  all.PBXContainerItemProxy ??= {};
  const app = x.getFirstTarget();
  const target = x.addTarget(NAME, 'app_extension', NAME, `${c.ios.bundleIdentifier}.${id}`);
  const files = fs.readdirSync(to).sort(), kind = (end) => files.filter((f) => f.endsWith(end));
  const group = x.addPbxGroup(files, NAME, NAME);
  x.addToPbxGroup(group.uuid, x.getFirstProject().firstProject.mainGroup);
  x.addBuildPhase(kind('.swift'), 'PBXSourcesBuildPhase', 'Sources', target.uuid);
  x.addBuildPhase([], 'PBXFrameworksBuildPhase', 'Frameworks', target.uuid);
  x.addBuildPhase(kind('.jpg'), 'PBXResourcesBuildPhase', 'Resources', target.uuid);

  const list = all.XCConfigurationList[target.pbxNativeTarget.buildConfigurationList].buildConfigurations;
  for (const { value } of list) Object.assign(all.XCBuildConfiguration[value].buildSettings, {
    INFOPLIST_FILE: `${NAME}/Info.plist`,
    IPHONEOS_DEPLOYMENT_TARGET: '17.0',
    TARGETED_DEVICE_FAMILY: '"1"',
    SWIFT_VERSION: '5.0',
    GENERATE_INFOPLIST_FILE: 'NO',
    APPLICATION_EXTENSION_API_ONLY: 'YES',
    CODE_SIGN_STYLE: 'Automatic',
    SKIP_INSTALL: 'YES',
    LD_RUNPATH_SEARCH_PATHS: '"$(inherited) @executable_path/Frameworks @executable_path/../../Frameworks"',
    ...settings,
  });

  const phases = all.PBXNativeTarget[app.uuid].buildPhases, at = phases.findLastIndex((p) => p.comment === 'Copy Files');
  const [embed] = phases.splice(at, 1);
  phases.splice(phases.findIndex((p) => p.comment === 'Resources') + 1, 0, embed);
}

module.exports = (config) => {
  config = withInfoPlist(config, (c) => { c.modResults.NSSupportsLiveActivities = true; return c; });
  return withXcodeProject(config, (c) => {
    const { projectRoot, platformProjectRoot, projectName } = c.modRequest;
    fs.copyFileSync(path.join(projectRoot, 'plugins/card/CallButtons.swift'), path.join(platformProjectRoot, projectName, 'CallButtons.swift'));
    if (!c.modResults.hasFile(`${projectName}/CallButtons.swift`))
      c.modResults = IOSConfig.XcodeUtils.addBuildSourceFileToGroup({ filepath: `${projectName}/CallButtons.swift`, groupName: projectName, project: c.modResults });
    add(c, 'CallCard', 'card', 'card', ['modules/employee-call/ios/CallAttributes.swift']);
    add(c, 'Share', 'share', 'share', []);
    return c;
  });
};
