import { render, screen } from '@testing-library/react';
import { GlossaryList } from './GlossaryList';

test('says the glossary is being written when it is empty', () => {
  render(<GlossaryList entries={[]} />);
  expect(screen.getByText('The glossary is being written.')).toBeInTheDocument();
});

test('each entry shows its long text and can be linked to by id', () => {
  render(<GlossaryList entries={[{ id: 'yoy', term: 'YoY', short: 'Short text.', long: 'Long text.' }]} />);
  expect(screen.getByRole('heading', { name: 'YoY' }).closest('#yoy')).toHaveTextContent('Long text.');
});
