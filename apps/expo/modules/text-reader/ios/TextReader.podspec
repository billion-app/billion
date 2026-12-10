Pod::Spec.new do |s|
  s.name           = 'TextReader'
  s.version        = '0.1.0'
  s.summary        = 'Reads the text in a screenshot on the device.'
  s.description    = 'Shrinks a picked screenshot to an upright JPEG and reads its lines with Apple Vision text recognition, without sending the image anywhere.'
  s.author         = 'Billion'
  s.homepage       = 'https://billion-news.app'
  s.platforms      = { :ios => '15.1' }
  s.source         = { git: '' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'
  s.frameworks = 'Vision'

  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
    'SWIFT_COMPILATION_MODE' => 'wholemodule'
  }

  s.source_files = "**/*.{h,m,mm,swift,hpp,cpp}"
end
