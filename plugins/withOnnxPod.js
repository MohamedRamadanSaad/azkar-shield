/** ONNX Runtime's pod from the folder scripts/ios/onnxruntime.sh makes: the address in CocoaPods' own entry is broken. */
const { withPodfile } = require('expo/config-plugins');

const LINE = "  pod 'onnxruntime-c', :path => '../.ios-pods/onnxruntime-c'";

function addOnnxPod(podfile) {
  if (podfile.includes(LINE)) return podfile;
  if (!/^target .+ do$/m.test(podfile)) throw new Error('withOnnxPod: no target in the Podfile');
  return podfile.replace(/^target .+ do$/m, (m) => `${m}\n${LINE}`);
}

module.exports = (config) =>
  withPodfile(config, (c) => {
    c.modResults.contents = addOnnxPod(c.modResults.contents);
    return c;
  });
module.exports.addOnnxPod = addOnnxPod;
