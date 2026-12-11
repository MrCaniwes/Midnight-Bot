export function notifyModuleStatus(module, enabled) {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('midnight:module-status', {
        detail: { module, enabled },
      })
    );
  }
}
