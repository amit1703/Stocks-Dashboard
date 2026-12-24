import '@testing-library/jest-dom/vitest';

// jsdom has the dialog element without the methods that open and close it.
if (typeof HTMLDialogElement !== 'undefined') {
  HTMLDialogElement.prototype.showModal = function showModal() { this.open = true; };
  HTMLDialogElement.prototype.close = function close() { this.open = false; };
}
