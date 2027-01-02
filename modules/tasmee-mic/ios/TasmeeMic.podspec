Pod::Spec.new do |s|
  s.name           = 'TasmeeMic'
  s.version        = '1.0.0'
  s.summary        = 'درع المسلم: tasmee-mic on the iPhone'
  s.author         = 'sabil-elmomneen.org'
  s.homepage       = 'https://sabil-elmomneen.org'
  s.license        = 'UNLICENSED'
  s.platforms      = { :ios => '16.4' }
  s.swift_version  = '5.9'
  s.source         = { git: '' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.frameworks     = 'AVFoundation', 'UIKit'
  s.source_files   = '**/*.swift'
  s.pod_target_xcconfig = { 'DEFINES_MODULE' => 'YES' }
end
