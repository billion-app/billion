Pod::Spec.new do |s|
  s.name           = 'PlaceMap'
  s.version        = '0.1.0'
  s.summary        = 'Shades an area on Apple Maps.'
  s.description    = 'A still Apple map with the area a bill applies to shaded on it.'
  s.author         = 'Billion'
  s.homepage       = 'https://billion-news.app'
  s.platforms      = { :ios => '15.1' }
  s.source         = { git: '' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'
  s.frameworks = 'MapKit'

  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
    'SWIFT_COMPILATION_MODE' => 'wholemodule'
  }

  s.source_files = "**/*.{h,m,mm,swift,hpp,cpp}"
end
