Pod::Spec.new do |s|
  s.name           = 'PrayerVibration'
  s.version        = '1.0.0'
  s.summary        = 'درع المسلم: prayer-vibration on the iPhone'
  s.author         = 'sabil-elmomneen.org'
  s.homepage       = 'https://sabil-elmomneen.org'
  s.license        = 'UNLICENSED'
  s.platforms      = { :ios => '16.4' }
  s.swift_version  = '5.9'
  s.source         = { git: '' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.frameworks     = 'AVFoundation', 'AudioToolbox', 'CoreGraphics', 'ImageIO', 'UIKit'
  # AlarmKit came with iOS 26: older phones open the app without it.
  s.weak_frameworks = 'AlarmKit', 'ActivityKit'
  s.source_files   = '**/*.swift'
  s.pod_target_xcconfig = { 'DEFINES_MODULE' => 'YES' }
end
