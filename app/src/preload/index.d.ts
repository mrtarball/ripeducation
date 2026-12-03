import type { EduRipBridge } from './index'

declare global {
  interface Window {
    edurip: EduRipBridge
  }
}
