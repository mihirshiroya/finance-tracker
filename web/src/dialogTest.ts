import { afterEach, beforeEach } from 'vitest'

// jsdom lacks the modal dialog methods. Keep the DOM visibility state for tests.
if (!HTMLDialogElement.prototype.showModal) {
  beforeEach(() => {
    HTMLDialogElement.prototype.showModal = function () { this.open = true }
    HTMLDialogElement.prototype.close = function () { this.open = false }
  })
  afterEach(() => {
    Reflect.deleteProperty(HTMLDialogElement.prototype, 'showModal')
    Reflect.deleteProperty(HTMLDialogElement.prototype, 'close')
  })
}
