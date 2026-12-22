/** The test browser (jsdom) may not support modal dialogs, so give it the two methods we use. */
export function stubDialog() {
  HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
    this.dispatchEvent(new Event('close'));
  };
}
