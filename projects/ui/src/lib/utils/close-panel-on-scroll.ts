import { ScrollDispatcher } from '@angular/cdk/scrolling';
import { DestroyRef } from '@angular/core';
import { Subscription } from 'rxjs';

/** Listen to scroll events only while this control's overlay is open. */
export function closePanelOnScroll(
  scrollDispatcher: ScrollDispatcher,
  destroyRef: DestroyRef,
  closePanel: () => void,
): (open: boolean) => void {
  let subscription: Subscription | undefined;
  destroyRef.onDestroy(() => subscription?.unsubscribe());

  return (open) => {
    if (!open) {
      subscription?.unsubscribe();
      subscription = undefined;
    } else if (!destroyRef.destroyed && !subscription) {
      subscription = scrollDispatcher.scrolled().subscribe(closePanel);
    }
  };
}
