import FingerprintJS from '@fingerprintjs/fingerprintjs'

let fingerprintPromise = null

export async function getDeviceFingerprint() {
  if (!fingerprintPromise) {
    fingerprintPromise = FingerprintJS.load()
      .then(agent => agent.get())
      .then(result => result.visitorId)
  }
  return fingerprintPromise
}
