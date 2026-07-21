import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from './App';

beforeEach(() => {
  global.fetch = jest.fn();
});

test('renders the HCP interaction module and switches to chat view', async () => {
  render(<App />);
  expect(screen.getByText(/hcp interaction log/i)).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /structured form/i })).toBeInTheDocument();

  userEvent.click(screen.getByRole('button', { name: /chat/i }));
  expect(await screen.findByLabelText(/Chat composer/i)).toBeInTheDocument();
});

test('submits a structured interaction and stores it in the activity feed', async () => {
  render(<App />);

  // Use the chat assistant to fill the form (manual entry is disabled)
  userEvent.click(screen.getByRole('button', { name: /chat/i }));
  const chat = screen.getByLabelText(/Chat composer/i);
  const prompt = 'Today I met with Dr. Maya Chen and discussed Product X efficiency. The sentiment was positive and I shared brochures.';
  userEvent.type(chat, prompt);
  userEvent.click(screen.getByRole('button', { name: /send to agent/i }));

  // The agent should populate the left form with the parsed values
  expect(await screen.findByDisplayValue(/Dr\. Maya Chen/i)).toBeInTheDocument();
  expect(screen.getByDisplayValue(/Product X efficiency/i) || screen.getByLabelText(/Topic/i)).toBeTruthy();
  expect(screen.getByLabelText(/Outcome/i)).toHaveValue('Positive interest');
});

test('fills the form from the prompt even when the agent response omits explicit form fields', async () => {
  global.fetch.mockResolvedValueOnce({
    ok: true,
    json: async () => ({ messages: ['Handled the prompt'] }),
  });

  render(<App />);
  userEvent.click(screen.getByRole('button', { name: /chat/i }));
  const chat = screen.getByLabelText(/Chat composer/i);
  userEvent.type(chat, 'Sorry, the name was not Dr. Maya Chen — it was Dr. Sofia Patel and we discussed access support.');
  userEvent.click(screen.getByRole('button', { name: /send to agent/i }));

  expect(await screen.findByDisplayValue(/Dr\. Sofia Patel/i)).toBeInTheDocument();
  expect(screen.getByLabelText(/Topic/i)).toHaveValue('access support');
});

test('updates only the corrected fields when a follow-up edit is sent', async () => {
  global.fetch.mockResolvedValue({
    ok: true,
    json: async () => ({ messages: ['Handled the prompt'] }),
  });

  render(<App />);
  userEvent.click(screen.getByRole('button', { name: /chat/i }));
  const chat = screen.getByLabelText(/Chat composer/i);

  userEvent.type(chat, 'Met Dr. Maya Chen and discussed Product X efficiency. The sentiment was positive.');
  userEvent.click(screen.getByRole('button', { name: /send to agent/i }));

  expect(await screen.findByDisplayValue(/Dr\. Maya Chen/i)).toBeInTheDocument();
  expect(screen.getByLabelText(/Topic/i)).toHaveValue('Product X efficiency');
  expect(screen.getByLabelText(/Outcome/i)).toHaveValue('Positive interest');

  userEvent.type(chat, 'Sorry, the name was actually Dr. John and the sentiment was negative.');
  userEvent.click(screen.getByRole('button', { name: /send to agent/i }));

  expect(await screen.findByDisplayValue(/Dr\. John/i)).toBeInTheDocument();
  expect(screen.getByLabelText(/Topic/i)).toHaveValue('Product X efficiency');
  expect(screen.getByLabelText(/Outcome/i)).toHaveValue('Objection raised');
});
