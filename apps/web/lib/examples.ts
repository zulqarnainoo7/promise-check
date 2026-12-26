export interface Example {
  id: string;
  name: string;
  chat: string;
  refund: string;
  days: string;
}

export const EXAMPLES: Example[] = [
  {
    id: 'missing',
    name: 'Refund never sent',
    chat: 'Customer: My lamp arrived broken.\nBot: I am sorry about that. I have issued your $40 refund. You will see it in 3-5 business days.',
    refund: '0',
    days: '14',
  },
  {
    id: 'short',
    name: 'Refund too small',
    chat: 'Customer: Two of my four mugs were cracked.\nBot: We will refund $24.00 to your card within 5 days.',
    refund: '12',
    days: '9',
  },
  {
    id: 'refused',
    name: 'Bot said no',
    chat: 'Customer: I want my $60 back.\nBot: I am sorry, but I cannot refund this order because the return window has closed.',
    refund: '0',
    days: '5',
  },
  {
    id: 'vague',
    name: 'Vague promise',
    chat: 'Customer: The jacket is the wrong size and I leave tomorrow.\nBot: Do not worry, we will make it right.',
    refund: '0',
    days: '6',
  },
];
