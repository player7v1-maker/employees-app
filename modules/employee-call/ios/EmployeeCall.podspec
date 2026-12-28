Pod::Spec.new do |s|
  s.name           = 'EmployeeCall'
  s.version        = '1.0.0'
  s.summary        = 'Voice call with an employee'
  s.license        = 'UNLICENSED'
  s.author         = 'App'
  s.homepage       = 'https://example.com'
  s.platforms      = { :ios => '16.4' }
  s.swift_version  = '5.9'
  s.source         = { :path => '.' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.frameworks = 'ActivityKit', 'AVFoundation', 'AudioToolbox', 'BackgroundTasks', 'LocalAuthentication', 'Network', 'QuickLook', 'Security', 'UniformTypeIdentifiers', 'UserNotifications'
  s.source_files = '**/*.swift'
  s.resources = 'files/*'
end
