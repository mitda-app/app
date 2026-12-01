Pod::Spec.new do |s|
  s.name           = 'ScrollEdge'
  s.version        = '1.0.0'
  s.summary        = 'mitda: the system scroll edge effect under React Native overlays'
  s.description    = 'mitda: the system scroll edge effect under React Native overlays'
  s.author         = 'mitda'
  s.homepage       = 'https://mitda.de'
  s.license        = 'UNLICENSED'
  s.platforms      = { :ios => '16.4' }
  s.source         = { git: '' }
  s.static_framework = true
  s.swift_version  = '5.9'

  s.dependency 'ExpoModulesCore'

  s.source_files = "**/*.{h,m,swift}"
  s.pod_target_xcconfig = { 'DEFINES_MODULE' => 'YES' }
end
