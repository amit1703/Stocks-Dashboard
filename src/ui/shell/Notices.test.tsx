import { render, screen } from '@testing-library/react';
import { loadSamplePage } from '@/fixtures';
import { Notices } from './Notices';

test('shows the Nebius history notice', () => {
  render(<Notices notices={loadSamplePage('NBIS')!.notices} />);
  expect(screen.getByText('Figures before the mid-2024 separation from Yandex describe a different business and are hidden.')).toBeInTheDocument();
});

test('shows one banner per notice, with warnings in the warning colour', () => {
  render(<Notices notices={[{ level: 'info', text: 'For information' }, { level: 'warn', text: 'Careful' }]} />);
  expect(screen.getAllByRole('listitem')).toHaveLength(2);
  expect(screen.getByText('Careful')).toHaveClass('text-warn');
  expect(screen.getByText('For information')).not.toHaveClass('text-warn');
});

test('shows nothing when there are no notices', () => {
  const { container } = render(<Notices notices={[]} />);
  expect(container).toBeEmptyDOMElement();
});
