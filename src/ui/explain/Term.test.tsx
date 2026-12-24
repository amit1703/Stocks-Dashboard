import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import glossary from '@/content/glossary.json';
import { ExplanationPart } from './ExplanationPart';
import { Headline } from './Headline';
import { Term } from './Term';
import { withTerms } from './withTerms';

const yoy = () => glossary.find((g) => g.id === 'yoy')!.short;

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

test('a part of the explanation explains a term in its text', async () => {
  render(<ExplanationPart heading="What it is" body="How fast it grows, YoY." />);
  expect(screen.getByRole('heading', { name: 'What it is' })).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'YoY' }));
  expect(screen.getByText(yoy())).toBeVisible();
  expect(screen.getByRole('link', { name: 'Glossary' })).toHaveAttribute('href', '/glossary#yoy');
});

test('a bracket or a full stop stays on the line of its term', () => {
  const { container } = render(<p>{withTerms('For each share (EPS).')}</p>);
  expect(container).toHaveTextContent('For each share (EPS).');
  expect(screen.getByRole('button', { name: 'EPS' }).closest('.whitespace-nowrap')).toHaveTextContent('(EPS).');
});

describe('Headline', () => {
  test('colours a rise and a fall, and leaves the rest as it is', () => {
    const { container } = render(<p><Headline text="Revenue was $5B in Q3 FY27, up 12.5% from a year ago and down 0.2 points from last quarter." lang="en" /></p>);
    expect(container).toHaveTextContent('Revenue was $5B in Q3 FY27, up 12.5% from a year ago and down 0.2 points from last quarter.');
    expect(screen.getByText('up 12.5%')).toHaveClass('text-pos');
    expect(screen.getByText('down 0.2 points')).toHaveClass('text-neg');
  });

  test('does the same in Hebrew', () => {
    render(<p><Headline text="ההכנסות עמדו על $5B, עלייה של 12.5% לעומת אשתקד וירידה של 0.2 נקודות אחוז לעומת הרבעון הקודם." lang="he" /></p>);
    expect(screen.getByText('עלייה של 12.5%')).toHaveClass('text-pos');
    expect(screen.getByText('ירידה של 0.2 נקודות אחוז')).toHaveClass('text-neg');
  });
});
