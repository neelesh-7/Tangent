/** Fullscreen + picture-in-picture helpers that also cover the WebKit-prefixed APIs. */

interface WebkitDocument extends Document {
  webkitFullscreenElement?: Element | null
  webkitFullscreenEnabled?: boolean
  webkitExitFullscreen?: () => Promise<void> | void
}

interface WebkitElement extends HTMLElement {
  webkitRequestFullscreen?: () => Promise<void> | void
}

export interface WebkitVideoElement extends HTMLVideoElement {
  webkitEnterFullscreen?: () => void
  webkitExitFullscreen?: () => void
  webkitSupportsFullscreen?: boolean
  webkitDisplayingFullscreen?: boolean
}

const doc = () => document as WebkitDocument

export function fullscreenElement(): Element | null {
  return document.fullscreenElement ?? doc().webkitFullscreenElement ?? null
}

/** Element fullscreen works (desktop, Android, iPad). iPhone only supports video-element fullscreen. */
export function canFullscreenElement(): boolean {
  return Boolean(document.fullscreenEnabled || doc().webkitFullscreenEnabled)
}

export function canFullscreenVideo(video: HTMLVideoElement | null): boolean {
  return canFullscreenElement() || Boolean((video as WebkitVideoElement | null)?.webkitSupportsFullscreen)
}

export async function toggleFullscreen(container: HTMLElement, video: HTMLVideoElement): Promise<void> {
  try {
    if (fullscreenElement()) {
      if (document.exitFullscreen) await document.exitFullscreen()
      else await doc().webkitExitFullscreen?.()
      return
    }
    if (canFullscreenElement()) {
      const el = container as WebkitElement
      if (el.requestFullscreen) await el.requestFullscreen({ navigationUI: 'hide' })
      else await el.webkitRequestFullscreen?.()
      return
    }
    // iPhone: only the video element itself can go fullscreen (native player UI)
    const webkitVideo: WebkitVideoElement = video
    webkitVideo.webkitEnterFullscreen?.()
  } catch {
    // the browser refused (e.g. not triggered by a user gesture); nothing to do
  }
}

export function onFullscreenChange(handler: () => void): () => void {
  document.addEventListener('fullscreenchange', handler)
  document.addEventListener('webkitfullscreenchange', handler)
  return () => {
    document.removeEventListener('fullscreenchange', handler)
    document.removeEventListener('webkitfullscreenchange', handler)
  }
}

export function canPictureInPicture(video: HTMLVideoElement | null): boolean {
  return Boolean(typeof document !== 'undefined' && document.pictureInPictureEnabled && video && !video.disablePictureInPicture)
}

export async function togglePictureInPicture(video: HTMLVideoElement): Promise<void> {
  try {
    if (document.pictureInPictureElement) await document.exitPictureInPicture()
    else await video.requestPictureInPicture()
  } catch {
    // not allowed right now (e.g. metadata not loaded yet); ignore
  }
}
