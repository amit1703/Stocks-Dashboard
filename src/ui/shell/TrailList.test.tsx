import { fireEvent, render, screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import { TRAIL_ROW, TrailList } from './TrailList';

/** jsdom has no pointer events of its own, so the kind of pointer is put on a mouse event with the same name. */
function pointerOver(el: Element, pointerType: 'mouse' | 'touch'): void {
  const event = new MouseEvent('pointerover', { bubbles: true });
  Object.defineProperty(event, 'pointerType', { value: pointerType });
  fireEvent(el, event);
}

const list = () => render(
  <TrailList className="mt-3">
    <li><a href="/a" {...TRAIL_ROW}>First</a></li>
    <li><a href="/b" {...TRAIL_ROW}>Second</a><button type="button">Add</button></li>
  </TrailList>,
);

test('the surface comes on under a mouse, also over a button that stands on the row, and goes out when the mouse leaves', () => {
  list();
  const ul = screen.getByRole('list');
  expect(ul).toHaveClass('trail', 'mt-3');
  expect(ul).not.toHaveAttribute('data-trail');
  pointerOver(screen.getByText('First'), 'mouse');
  expect(ul).toHaveAttribute('data-trail');
  expect(ul.style.getPropertyValue('--trail-h')).toBe('0px');   // jsdom lays nothing out, so every size is 0
  fireEvent.pointerLeave(ul);
  expect(ul).not.toHaveAttribute('data-trail');
  pointerOver(screen.getByRole('button', { name: 'Add' }), 'mouse');
  expect(ul).toHaveAttribute('data-trail');
});

test('a finger does not turn the surface on', () => {
  list();
  pointerOver(screen.getByText('First'), 'touch');
  expect(screen.getByRole('list')).not.toHaveAttribute('data-trail');
});
