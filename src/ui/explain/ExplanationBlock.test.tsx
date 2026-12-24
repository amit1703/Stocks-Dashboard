import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import glossary from '@/content/glossary.json';
import type { Explanation } from '@/src/explain';
import { ExplanationBlock } from './ExplanationBlock';
import { Term } from './Term';
import { withTerms } from './withTerms';

const yoy = () => glossary.find((g) => g.id === 'yoy')!.short;
const explanation: Explanation = {
  what: 'How fast it grows, YoY.',
  thisPeriod: 'It was high.',
  periodHeading: 'This quarter',
  learnMore: [{ heading: 'What it is', body: 'The definition.' }, { heading: 'Why it matters', body: 'The reason.' }],
  typeNote: 'A note on chip makers.',
};

describe('ExplanationBlock', () => {
  test('hides the longer text until Learn more is pressed', async () => {
    render(<ExplanationBlock explanation={explanation} />);
    const button = screen.getByRole('button', { name: 'Learn more' });
    expect(button).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByText('The definition.')).not.toBeInTheDocument();

    await userEvent.click(button);
    expect(button).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText('The definition.')).toBeVisible();
    expect(screen.getByText('The reason.')).toBeVisible();
    expect(screen.getByText('For this kind of company')).toBeVisible();
    expect(screen.getByText('A note on chip makers.')).toBeVisible();
  });

  test('leaves out the company-type heading when there is no note', async () => {
    render(<ExplanationBlock explanation={{ ...explanation, typeNote: null }} />);
    await userEvent.click(screen.getByRole('button', { name: 'Learn more' }));
    expect(screen.queryByText('For this kind of company')).not.toBeInTheDocument();
  });

  test('shows the period sentence under the heading of the view', () => {
    const { rerender } = render(<ExplanationBlock explanation={explanation} />);
    expect(screen.getByText('This quarter')).toBeVisible();
    rerender(<ExplanationBlock explanation={{ ...explanation, periodHeading: 'This year' }} />);
    expect(screen.getByText('This year')).toBeVisible();
    rerender(<ExplanationBlock explanation={{ ...explanation, thisPeriod: null }} />);
    expect(screen.queryByText('This quarter')).not.toBeInTheDocument();
  });

  test('explains a term in its text', async () => {
    render(<ExplanationBlock explanation={explanation} />);
    await userEvent.click(screen.getByRole('button', { name: 'YoY' }));
    expect(screen.getByText(yoy())).toBeVisible();
    expect(screen.getByRole('link', { name: 'Glossary' })).toHaveAttribute('href', '/glossary#yoy');
  });
});

describe('Term', () => {
  test('opens on hover and closes when the pointer leaves', async () => {
    render(<Term id="yoy">YoY</Term>);
    const button = screen.getByRole('button', { name: 'YoY' });
    await userEvent.hover(button);
    expect(screen.getByText(yoy())).toBeVisible();
    await userEvent.unhover(button);
    expect(screen.queryByText(yoy())).not.toBeInTheDocument();
  });

  test('opens on focus, keeps its link reachable, and closes on Escape', async () => {
    render(<Term id="yoy">YoY</Term>);
    await userEvent.tab();
    expect(screen.getByText(yoy())).toBeVisible();
    await userEvent.tab();
    expect(screen.getByRole('link', { name: 'Glossary' })).toHaveFocus();
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByText(yoy())).not.toBeInTheDocument();
  });

  test('closes on a tap elsewhere', () => {
    render(<><Term id="yoy">YoY</Term><p>outside</p></>);
    fireEvent.click(screen.getByRole('button', { name: 'YoY' }));
    expect(screen.getByText(yoy())).toBeVisible();
    fireEvent.pointerDown(screen.getByText('outside'));
    expect(screen.queryByText(yoy())).not.toBeInTheDocument();
  });

  test('shows plain text for an id the glossary does not have', () => {
    render(<Term id="nope">word</Term>);
    expect(screen.getByText('word')).toBeVisible();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});

describe('withTerms', () => {
  const terms = (text: string) => {
    const { container, unmount } = render(<p>{withTerms(text)}</p>);
    expect(container).toHaveTextContent(text);
    const names = screen.queryAllByRole('button').map((b) => b.textContent);
    unmount();
    return names;
  };

  test('marks only the first occurrence, in any case and in the plural', () => {
    expect(terms('capex rose. Capex fell.')).toEqual(['capex']);
    expect(terms('Two gross margins.')).toEqual(['gross margins']);
  });

  test('prefers the longest term and does not match inside words', () => {
    expect(terms('Free cash flow and P/FCF.')).toEqual(['Free cash flow', 'P/FCF']);
    expect(terms('An indebted firm.')).toEqual([]);
  });
});
