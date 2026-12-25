import wide from './Memoria-1080p-v3.mp4'
import tall from './Memoria-Vertical-v3.mp4'

export function setupShowreel() {
  const dialog = document.querySelector('#showreel')
  if (!dialog.showModal) return

  const open = document.querySelector('.showreel-open')
  const video = dialog.querySelector('video')
  const formats = dialog.querySelectorAll('[data-format]')
  const error = dialog.querySelector('[role="alert"]')

  function selectFormat(format, position, play) {
    dialog.dataset.format = format
    for (const button of formats) {
      button.setAttribute(
        'aria-pressed',
        String(button.dataset.format === format),
      )
    }
    error.hidden = true
    video.hidden = false
    video.src = format === 'tall' ? tall : wide
    if (position) video.currentTime = position
    if (play) {
      video.play().catch((reason) => {
        // Switching sources also interrupts play. Only focus for a blocked start.
        if (reason.name === 'NotAllowedError') video.focus()
      })
    }
  }

  open.hidden = false
  open.addEventListener('click', () => {
    const portrait = window.matchMedia('(orientation: portrait)').matches
    dialog.showModal()
    selectFormat(portrait ? 'tall' : 'wide', 0, true)
  })

  for (const button of formats) {
    button.addEventListener('click', () => {
      const { format } = button.dataset
      if (format === dialog.dataset.format) return
      selectFormat(format, video.currentTime, !video.paused || Boolean(video.error))
    })
  }

  video.addEventListener('error', () => {
    if (!dialog.open) return
    video.hidden = true
    error.querySelector('a').href = video.src
    error.hidden = false
  })
  dialog.querySelector('.showreel-close').addEventListener('click', () => {
    dialog.close()
  })
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close()
  })
  dialog.addEventListener('close', () => {
    video.pause()
    video.removeAttribute('src')
    video.load()
  })
}
