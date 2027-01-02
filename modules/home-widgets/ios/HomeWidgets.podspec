Pod::Spec.new do |s|
  s.name           = 'HomeWidgets'
  s.version        = '1.0.0'
  s.summary        = 'درع المسلم: the home-screen widgets on the iPhone'
  s.author         = 'sabil-elmomneen.org'
  s.homepage       = 'https://sabil-elmomneen.org'
  s.license        = 'UNLICENSED'
  s.platforms      = { :ios => '16.4' }
  s.swift_version  = '5.9'
  s.source         = { git: '' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.frameworks     = 'WidgetKit', 'SwiftUI', 'CoreText'
  # Extension/ belongs to the widgets' own target (plugins/withHomeWidgets.js); Shared/ is in both.
  s.source_files   = '*.swift', 'Shared/*.swift'
  s.pod_target_xcconfig = { 'DEFINES_MODULE' => 'YES' }
end
